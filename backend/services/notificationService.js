/**
 * Unified Notification Dispatcher (In-App + Push + Email)
 */
const Notification = require('../models/Notification');
const User = require('../models/User');
const emailService = require('./emailService');
const pushService = require('./pushService');
const logger = require('../utils/logger');

async function dispatchToUser({
  userId,
  complaintId = null,
  type,
  title,
  message,
  emailSubject = null,
  emailText = null,
  data = {},
}) {
  try {
    const user = await User.findById(userId);
    if (!user) return null;

    let sentEmail = false;
    let sentPush = false;

    if (user.notify_email && emailSubject && emailText) {
      const emailRes = await emailService.sendEmail({
        to: user.email,
        subject: emailSubject,
        text: emailText,
      });
      sentEmail = Boolean(emailRes.sent);
    }

    if (user.notify_push && user.push_token) {
      const pushRes = await pushService.sendExpoPush({
        toToken: user.push_token,
        title,
        body: message,
        data: { complaintId, type, ...data },
      });
      sentPush = Boolean(pushRes.sent);
    }

    const channel = sentEmail && sentPush ? 'all' : sentEmail ? 'email' : sentPush ? 'push' : 'in_app';

    return Notification.create({
      userId,
      complaintId,
      type,
      title,
      message,
      channel,
      sentEmail,
      sentPush,
    });
  } catch (err) {
    logger.error('Notification dispatch failed', { userId, type, error: err.message });
    return null;
  }
}

async function notifyOnComplaintCreated(complaint, student) {
  // 1. Confirm to student
  await dispatchToUser({
    userId: student.id,
    complaintId: complaint.id,
    type: 'COMPLAINT_SUBMITTED',
    title: `Ticket ${complaint.ticketNumber} Submitted`,
    message: `Your complaint "${complaint.title}" has been logged successfully.`,
    emailSubject: `InstiSolve — Complaint Received (${complaint.ticketNumber})`,
    emailText: `Hello ${student.name},\n\nYour complaint "${complaint.title}" has been submitted under ticket ${complaint.ticketNumber}.\nStatus: ${complaint.status}\nPriority: ${complaint.priority}`,
  });

  // 2. Notify admins (and assigned department head if pre-selected)
  const staff = await User.findAdminsAndDeptHeads(complaint.departmentId);
  await Promise.all(
    staff.map((member) =>
      dispatchToUser({
        userId: member.id,
        complaintId: complaint.id,
        type: 'NEW_COMPLAINT',
        title: `New ${complaint.priority} Ticket ${complaint.ticketNumber}`,
        message: `"${complaint.title}" (${complaint.categoryName}) awaits review.`,
      })
    )
  );
}

async function notifyOnStatusChanged(complaint, newStatus, remarks) {
  const type = newStatus === 'Resolved' ? 'COMPLAINT_RESOLVED' : 'STATUS_UPDATED';
  await dispatchToUser({
    userId: complaint.rawStudentId || complaint.studentId,
    complaintId: complaint.id,
    type,
    title: `${complaint.ticketNumber}: ${newStatus}`,
    message: remarks
      ? `Status changed to ${newStatus}. Note: ${remarks}`
      : `Your complaint "${complaint.title}" is now ${newStatus}.`,
    emailSubject: `InstiSolve — Ticket ${complaint.ticketNumber} Updated: ${newStatus}`,
    emailText: `Hello ${complaint.studentName},\n\nYour complaint "${complaint.title}" (${complaint.ticketNumber}) status is now: ${newStatus}.\n${remarks ? `Remarks: ${remarks}\n` : ''}\nOpen InstiSolve for full details.`,
  });
}

async function notifyOnDepartmentForwarded(complaint, department, remarks) {
  // Email department official mailbox
  if (department.contact_email) {
    await emailService.sendDepartmentForwardedEmail({
      to: department.contact_email,
      departmentName: department.name,
      ticketNumber: complaint.ticketNumber,
      title: complaint.title,
      categoryName: complaint.categoryName,
      priority: complaint.priority,
      remarks,
    });
  }

  // Notify department head account(s) in-app & push
  if (department.head_user_id) {
    await dispatchToUser({
      userId: department.head_user_id,
      complaintId: complaint.id,
      type: 'DEPARTMENT_ASSIGNED',
      title: `Forwarded Ticket ${complaint.ticketNumber}`,
      message: `"${complaint.title}" was forwarded to ${department.name}.`,
    });
  }

  // Notify student
  await dispatchToUser({
    userId: complaint.rawStudentId || complaint.studentId,
    complaintId: complaint.id,
    type: 'DEPARTMENT_FORWARDED',
    title: `${complaint.ticketNumber} Forwarded`,
    message: `Your complaint was forwarded to ${department.name}.${remarks ? ` Note: ${remarks}` : ''}`,
    emailSubject: `InstiSolve — Ticket ${complaint.ticketNumber} Forwarded to ${department.name}`,
    emailText: `Hello ${complaint.studentName},\n\nYour complaint "${complaint.title}" (${complaint.ticketNumber}) has been forwarded to ${department.name}.\n${remarks ? `Remarks: ${remarks}\n` : ''}`,
  });
}

module.exports = {
  dispatchToUser,
  notifyOnComplaintCreated,
  notifyOnStatusChanged,
  notifyOnDepartmentForwarded,
};
