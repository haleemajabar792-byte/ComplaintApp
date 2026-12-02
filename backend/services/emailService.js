/**
 * Email Service (Nodemailer)
 * Gracefully degrades when SMTP credentials are not configured (dev/test).
 */
const nodemailer = require('nodemailer');
const config = require('../config/env');
const logger = require('../utils/logger');

let transporter = null;

function isSmtpConfigured() {
  return Boolean(
    config.smtp.host &&
      config.smtp.host !== 'smtp.example.com' &&
      config.smtp.user &&
      config.smtp.pass
  );
}

function getTransporter() {
  if (transporter) return transporter;
  if (!isSmtpConfigured()) return null;

  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  });
  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  if (!to) return { sent: false, reason: 'missing_recipient' };

  const mailer = getTransporter();
  if (!mailer) {
    logger.info('SMTP not configured; email queued in log-only mode', { to, subject });
    return { sent: false, reason: 'smtp_unconfigured' };
  }

  try {
    const info = await mailer.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text,
      html: html || `<div style="font-family:sans-serif;line-height:1.5">${text.replace(/\n/g, '<br/>')}</div>`,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    logger.error('Failed to send email', { to, subject, error: err.message });
    return { sent: false, reason: err.message };
  }
}

async function sendVerificationOtpEmail({ to, name, otp }) {
  return sendEmail({
    to,
    subject: 'InstiSolve — Verify Your Email Address',
    text: `Hello ${name},\n\nYour InstiSolve verification code is: ${otp}\nThis code expires in ${config.security.otpExpiresMinutes} minutes.\n\nIf you did not create this account, please ignore this email.`,
  });
}

async function sendPasswordResetOtpEmail({ to, name, otp }) {
  return sendEmail({
    to,
    subject: 'InstiSolve — Password Reset Code',
    text: `Hello ${name},\n\nYour password reset code is: ${otp}\nThis code expires in ${config.security.otpExpiresMinutes} minutes.\n\nIf you did not request a password reset, please secure your account.`,
  });
}

async function sendComplaintSubmittedEmail({ to, name, ticketNumber, title }) {
  return sendEmail({
    to,
    subject: `InstiSolve — Complaint Received (${ticketNumber})`,
    text: `Hello ${name},\n\nYour complaint "${title}" has been submitted under ticket ${ticketNumber}.\nYou can track live updates in the InstiSolve app.`,
  });
}

async function sendStatusUpdatedEmail({ to, name, ticketNumber, title, newStatus, remarks }) {
  return sendEmail({
    to,
    subject: `InstiSolve — Ticket ${ticketNumber} Updated: ${newStatus}`,
    text: `Hello ${name},\n\nYour complaint "${title}" (${ticketNumber}) status is now: ${newStatus}.\n${remarks ? `Remarks: ${remarks}\n` : ''}\nOpen InstiSolve to view the full timeline.`,
  });
}

async function sendDepartmentForwardedEmail({ to, departmentName, ticketNumber, title, categoryName, priority, remarks }) {
  return sendEmail({
    to,
    subject: `InstiSolve — Forwarded Complaint ${ticketNumber} [${priority}]`,
    text: `Hello ${departmentName} Team,\n\nA complaint has been forwarded to your department:\nTicket: ${ticketNumber}\nTitle: ${title}\nCategory: ${categoryName}\nPriority: ${priority}\n${remarks ? `Admin Remarks: ${remarks}\n` : ''}\nPlease review and update the ticket in the InstiSolve Portal.`,
  });
}

module.exports = {
  isSmtpConfigured,
  sendEmail,
  sendVerificationOtpEmail,
  sendPasswordResetOtpEmail,
  sendComplaintSubmittedEmail,
  sendStatusUpdatedEmail,
  sendDepartmentForwardedEmail,
};
