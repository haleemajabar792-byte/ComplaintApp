/**
 * Complaint Workflow Business Service
 */
const AppError = require('../utils/AppError');
const {
  isValidTransition,
  EDITABLE_BY_STUDENT_STATUSES,
  REOPENABLE_STATUSES,
} = require('../utils/statusMachine');
const Complaint = require('../models/Complaint');
const Category = require('../models/Category');
const Department = require('../models/Department');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const notificationService = require('./notificationService');

async function createComplaint({ studentId, payload, files = [], meta = {} }) {
  const category = await Category.findById(payload.categoryId);
  if (!category || !category.is_active) {
    throw new AppError('Selected category does not exist.', 404);
  }

  let departmentId = payload.departmentId || category.default_department_id || null;
  if (departmentId) {
    const dept = await Department.findById(departmentId);
    if (!dept || !dept.is_active) {
      throw new AppError('Selected department does not exist.', 404);
    }
    departmentId = dept.id;
  }

  const student = await User.findById(studentId);
  const complaint = await Complaint.create({
    studentId,
    categoryId: category.id,
    departmentId,
    title: payload.title,
    description: payload.description,
    institute: payload.institute || student?.institute || null,
    priority: payload.priority || 'Medium',
    isAnonymous: Boolean(payload.isAnonymous),
    attachments: files,
  });

  await notificationService.notifyOnComplaintCreated(complaint, student);

  await AuditLog.record({
    actorId: studentId,
    actorRole: 'student',
    action: 'COMPLAINT_CREATED',
    entityType: 'complaint',
    entityId: complaint.id,
    metadata: { ticketNumber: complaint.ticketNumber, priority: complaint.priority },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return complaint;
}

async function getComplaintForUser(complaintId, user) {
  const isStaff = ['admin', 'super_admin', 'department_head'].includes(user.role);
  const complaint = await Complaint.findById(complaintId, {
    includeInternalResponses: isStaff,
    maskAnonymous: isStaff,
  });

  if (!complaint) {
    throw new AppError('Complaint not found.', 404);
  }

  if (user.role === 'student' && complaint.rawStudentId !== user.id) {
    throw new AppError('You are not authorized to view this complaint.', 403);
  }
  if (user.role === 'department_head' && complaint.departmentId !== user.departmentId) {
    throw new AppError('This complaint is not assigned to your department.', 403);
  }

  return complaint;
}

async function editByStudent(complaintId, studentId, payload) {
  const existing = await Complaint.findById(complaintId);
  if (!existing) throw new AppError('Complaint not found.', 404);
  if (existing.rawStudentId !== studentId) {
    throw new AppError('You are not authorized to edit this complaint.', 403);
  }
  if (!EDITABLE_BY_STUDENT_STATUSES.includes(existing.status)) {
    throw new AppError(`Complaint cannot be edited once it is ${existing.status}.`, 400);
  }

  if (payload.categoryId) {
    const cat = await Category.findById(payload.categoryId);
    if (!cat) throw new AppError('Selected category not found.', 404);
  }

  let deptId = existing.departmentId;
  if (payload.departmentId !== undefined) {
    if (payload.departmentId) {
      const dept = await Department.findById(payload.departmentId);
      if (!dept) throw new AppError('Selected department not found.', 404);
      deptId = dept.id;
    } else {
      deptId = null;
    }
  }

  return Complaint.updateByStudent(complaintId, {
    title: payload.title,
    description: payload.description,
    categoryId: payload.categoryId,
    departmentId: deptId,
    priority: payload.priority,
    actorId: studentId,
  });
}

async function withdrawByStudent(complaintId, user) {
  const existing = await Complaint.findById(complaintId);
  if (!existing) throw new AppError('Complaint not found.', 404);

  const isAdmin = ['admin', 'super_admin'].includes(user.role);
  if (!isAdmin && existing.rawStudentId !== user.id) {
    throw new AppError('You are not authorized to withdraw this complaint.', 403);
  }
  if (!isAdmin && !EDITABLE_BY_STUDENT_STATUSES.includes(existing.status)) {
    throw new AppError(
      `Only complaints in Submitted or Pending state can be withdrawn (current: ${existing.status}).`,
      400
    );
  }

  const ok = await Complaint.softDelete(complaintId, {
    actorId: user.id,
    actorRole: user.role,
    reason: isAdmin ? 'Removed by administrator' : 'Withdrawn by student',
  });
  if (!ok) throw new AppError('Complaint not found.', 404);
}

async function reopenByStudent(complaintId, studentId, reason) {
  const existing = await Complaint.findById(complaintId);
  if (!existing) throw new AppError('Complaint not found.', 404);
  if (existing.rawStudentId !== studentId) {
    throw new AppError('You are not authorized to reopen this complaint.', 403);
  }
  if (!REOPENABLE_STATUSES.includes(existing.status)) {
    throw new AppError('Only Resolved or Closed complaints can be reopened.', 400);
  }

  const updated = await Complaint.updateStatus({
    complaintId,
    fromStatus: existing.status,
    toStatus: 'Reopened',
    actorId: studentId,
    actorRole: 'student',
    remarks: reason || 'Student requested reopening due to unresolved issue.',
  });

  // Notify staff
  const staff = await User.findAdminsAndDeptHeads(updated.departmentId);
  await Promise.all(
    staff.map((m) =>
      notificationService.dispatchToUser({
        userId: m.id,
        complaintId: updated.id,
        type: 'COMPLAINT_REOPENED',
        title: `Ticket ${updated.ticketNumber} Reopened`,
        message: `Student reopened "${updated.title}": ${reason || 'No reason provided'}`,
      })
    )
  );

  return updated;
}

async function changeStatus(complaintId, actor, { status, remarks, reason, deadlineAt, assignedTo }, meta = {}) {
  const existing = await Complaint.findById(complaintId, { includeInternalResponses: true });
  if (!existing) throw new AppError('Complaint not found.', 404);

  if (actor.role === 'department_head' && existing.departmentId !== actor.departmentId) {
    throw new AppError('You can only update complaints assigned to your department.', 403);
  }

  if (!isValidTransition(existing.status, status)) {
    throw new AppError(
      `Invalid status transition from "${existing.status}" to "${status}".`,
      400
    );
  }

  if (['Rejected', 'Closed'].includes(status) && !(reason || remarks)) {
    throw new AppError(`A reason or remark is required when marking a complaint as ${status}.`, 400);
  }

  const updated = await Complaint.updateStatus({
    complaintId,
    fromStatus: existing.status,
    toStatus: status,
    actorId: actor.id,
    actorRole: actor.role,
    remarks,
    reason,
    deadlineAt,
    assignedTo,
  });

  await notificationService.notifyOnStatusChanged(updated, status, remarks || reason);

  await AuditLog.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: 'COMPLAINT_STATUS_UPDATED',
    entityType: 'complaint',
    entityId: complaintId,
    metadata: { from: existing.status, to: status, remarks: remarks || reason || null },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return updated;
}

async function forwardComplaint(complaintId, actor, { departmentId, department, remarks, deadlineAt, setStatusForwarded = true }, meta = {}) {
  const existing = await Complaint.findById(complaintId, { includeInternalResponses: true });
  if (!existing) throw new AppError('Complaint not found.', 404);

  const dept = await Department.findByNameOrId(departmentId || department);
  if (!dept) {
    throw new AppError('Target department not found.', 404);
  }

  const updated = await Complaint.forwardToDepartment({
    complaintId,
    fromStatus: existing.status,
    departmentId: dept.id,
    departmentName: dept.name,
    assignedTo: dept.head_user_id || existing.assignedTo,
    deadlineAt: deadlineAt || null,
    remarks,
    actorId: actor.id,
    actorRole: actor.role,
    setStatusForwarded,
  });

  await notificationService.notifyOnDepartmentForwarded(updated, dept, remarks);

  await AuditLog.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: 'COMPLAINT_FORWARDED',
    entityType: 'complaint',
    entityId: complaintId,
    metadata: { departmentId: dept.id, departmentName: dept.name },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return updated;
}

async function addResponse(complaintId, user, { message, isInternal = false, files = [] }) {
  const existing = await Complaint.findById(complaintId, { includeInternalResponses: true });
  if (!existing) throw new AppError('Complaint not found.', 404);

  if (user.role === 'student') {
    if (existing.rawStudentId !== user.id) {
      throw new AppError('You are not authorized to reply to this complaint.', 403);
    }
    if (isInternal) {
      throw new AppError('Students cannot post internal notes.', 403);
    }
  } else if (user.role === 'department_head' && existing.departmentId !== user.departmentId) {
    throw new AppError('You can only respond to complaints assigned to your department.', 403);
  }

  const response = await Complaint.addResponse({
    complaintId,
    userId: user.id,
    responderRole: user.role,
    message,
    isInternal,
    attachments: files,
  });

  // Notify relevant party when public reply is added
  if (!isInternal) {
    if (user.role === 'student') {
      const staff = await User.findAdminsAndDeptHeads(existing.departmentId);
      await Promise.all(
        staff.map((m) =>
          notificationService.dispatchToUser({
            userId: m.id,
            complaintId,
            type: 'STUDENT_REPLY',
            title: `Reply on ${existing.ticketNumber}`,
            message: `Student replied: ${message.slice(0, 100)}`,
          })
        )
      );
    } else {
      await notificationService.dispatchToUser({
        userId: existing.rawStudentId,
        complaintId,
        type: 'ADMIN_RESPONSE',
        title: `New Response on ${existing.ticketNumber}`,
        message: `${user.name}: ${message.slice(0, 120)}`,
        emailSubject: `InstiSolve — New Update on Ticket ${existing.ticketNumber}`,
        emailText: `Hello ${existing.studentName},\n\n${user.name} (${user.role}) posted an update on your complaint "${existing.title}":\n\n"${message}"`,
      });
    }
  }

  return response;
}

module.exports = {
  createComplaint,
  getComplaintForUser,
  editByStudent,
  withdrawByStudent,
  reopenByStudent,
  changeStatus,
  forwardComplaint,
  addResponse,
};
