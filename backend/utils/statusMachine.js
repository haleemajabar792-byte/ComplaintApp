/**
 * Complaint status lifecycle.
 * Staff and students have separate allowed transitions.
 */

const COMPLAINT_STATUSES = [
  'Pending',
  'In Progress',
  'Forwarded',
  'Resolved',
  'Closed',
  'Rejected',
  'Reopened',
];

const COMPLAINT_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

const ADMIN_TRANSITIONS = {
  Pending: ['In Progress', 'Forwarded', 'Rejected'],
  'In Progress': ['Forwarded', 'Resolved', 'Rejected'],
  Forwarded: ['In Progress', 'Resolved'],
  Reopened: ['In Progress'],
};

const STUDENT_TRANSITIONS = {
  Resolved: ['Closed', 'Reopened'],
};

const EDITABLE_BY_STUDENT_STATUSES = ['Pending'];
const REOPENABLE_STATUSES = ['Resolved'];

function isStaffRole(role) {
  return role === 'admin' || role === 'super_admin' || role === 'department_head';
}

function isValidTransition(fromStatus, toStatus, role = 'admin') {
  if (!fromStatus || !toStatus) return false;
  if (fromStatus === toStatus) return false;
  const table = role === 'student' ? STUDENT_TRANSITIONS : isStaffRole(role) ? ADMIN_TRANSITIONS : {};
  const allowed = table[fromStatus] || [];
  return allowed.includes(toStatus);
}

module.exports = {
  COMPLAINT_STATUSES,
  COMPLAINT_PRIORITIES,
  ADMIN_TRANSITIONS,
  STUDENT_TRANSITIONS,
  EDITABLE_BY_STUDENT_STATUSES,
  REOPENABLE_STATUSES,
  isValidTransition,
  isStaffRole,
};
