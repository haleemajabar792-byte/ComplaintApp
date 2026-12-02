/**
 * Complaint Status Lifecycle & Priority Rules
 */

const COMPLAINT_STATUSES = [
  'Submitted',
  'Pending',
  'In Progress',
  'Forwarded to Department',
  'Resolved',
  'Closed',
  'Rejected',
  'Reopened',
];

const COMPLAINT_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

/**
 * Strict allowed status transitions.
 * Note: Closed complaints CANNOT move back to Pending/In Progress directly —
 * they must first transition through `Reopened`.
 */
const ALLOWED_TRANSITIONS = {
  Submitted: ['Pending', 'In Progress', 'Forwarded to Department', 'Rejected'],
  Pending: ['In Progress', 'Forwarded to Department', 'Resolved', 'Rejected'],
  'In Progress': ['Forwarded to Department', 'Resolved', 'Rejected', 'Pending'],
  'Forwarded to Department': ['In Progress', 'Resolved', 'Rejected'],
  Resolved: ['Closed', 'Reopened'],
  Closed: ['Reopened'],
  Rejected: ['Reopened'],
  Reopened: ['Pending', 'In Progress', 'Forwarded to Department', 'Resolved', 'Closed', 'Rejected'],
};

const EDITABLE_BY_STUDENT_STATUSES = ['Submitted', 'Pending'];
const REOPENABLE_STATUSES = ['Resolved', 'Closed'];
const FEEDBACK_ALLOWED_STATUSES = ['Resolved', 'Closed'];

function isValidTransition(fromStatus, toStatus) {
  if (!fromStatus || !toStatus) return false;
  if (fromStatus === toStatus) return false;
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

module.exports = {
  COMPLAINT_STATUSES,
  COMPLAINT_PRIORITIES,
  ALLOWED_TRANSITIONS,
  EDITABLE_BY_STUDENT_STATUSES,
  REOPENABLE_STATUSES,
  FEEDBACK_ALLOWED_STATUSES,
  isValidTransition,
};
