/**
 * Unified Design System & Status/Priority Metadata
 */

export const COLORS = {
  bg: '#0b0f19',
  surface: '#131929',
  surfaceElevated: '#1a2236',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',

  primary: '#6366f1',
  primarySoft: 'rgba(99,102,241,0.14)',
  adminAccent: '#f59e0b',
  adminSoft: 'rgba(245,158,11,0.14)',

  success: '#10b981',
  successSoft: 'rgba(16,185,129,0.14)',
  warning: '#f59e0b',
  warningSoft: 'rgba(245,158,11,0.14)',
  info: '#3b82f6',
  infoSoft: 'rgba(59,130,246,0.14)',
  danger: '#ef4444',
  dangerSoft: 'rgba(239,68,68,0.12)',
  purple: '#a855f7',
  purpleSoft: 'rgba(168,85,247,0.14)',
  muted: '#6b7280',
  mutedSoft: 'rgba(107,114,128,0.14)',

  textPrimary: '#ffffff',
  textSecondary: '#9ca3af',
  textMuted: '#6b7280',
  placeholder: '#4b5563',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
};

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
};

export const INSTITUTES = [
  'Institute of Technology (IoT)',
  'Business School (IBS)',
  'Medical College (IMC)',
  'Science Academy (ISA)',
  'Arts & Design Center (IADC)',
];

export const STATUS_CONFIG = {
  Submitted: { color: '#8b5cf6', bg: 'rgba(139,92,246,0.14)', label: 'Submitted', icon: 'paper-plane-outline' },
  Pending: { color: '#f59e0b', bg: 'rgba(245,158,11,0.14)', label: 'Pending', icon: 'time-outline' },
  'In Progress': { color: '#3b82f6', bg: 'rgba(59,130,246,0.14)', label: 'In Progress', icon: 'hourglass-outline' },
  'Forwarded to Department': { color: '#06b6d4', bg: 'rgba(6,182,212,0.14)', label: 'Forwarded', icon: 'git-branch-outline' },
  Resolved: { color: '#10b981', bg: 'rgba(16,185,129,0.14)', label: 'Resolved', icon: 'checkmark-circle-outline' },
  Closed: { color: '#6b7280', bg: 'rgba(107,114,128,0.16)', label: 'Closed', icon: 'lock-closed-outline' },
  Rejected: { color: '#ef4444', bg: 'rgba(239,68,68,0.14)', label: 'Rejected', icon: 'close-circle-outline' },
  Reopened: { color: '#f97316', bg: 'rgba(249,115,22,0.14)', label: 'Reopened', icon: 'refresh-circle-outline' },
};

export const PRIORITY_CONFIG = {
  Low: { color: '#10b981', bg: 'rgba(16,185,129,0.14)', label: 'Low' },
  Medium: { color: '#3b82f6', bg: 'rgba(59,130,246,0.14)', label: 'Medium' },
  High: { color: '#f59e0b', bg: 'rgba(245,158,11,0.14)', label: 'High' },
  Urgent: { color: '#ef4444', bg: 'rgba(239,68,68,0.14)', label: 'Urgent' },
};

export const ALLOWED_TRANSITIONS = {
  Submitted: ['Pending', 'In Progress', 'Forwarded to Department', 'Rejected'],
  Pending: ['In Progress', 'Forwarded to Department', 'Resolved', 'Rejected'],
  'In Progress': ['Forwarded to Department', 'Resolved', 'Rejected', 'Pending'],
  'Forwarded to Department': ['In Progress', 'Resolved', 'Rejected'],
  Resolved: ['Closed', 'Reopened'],
  Closed: ['Reopened'],
  Rejected: ['Reopened'],
  Reopened: ['Pending', 'In Progress', 'Forwarded to Department', 'Resolved', 'Closed', 'Rejected'],
};

export function getStatusMeta(status) {
  if (!status) return STATUS_CONFIG.Pending;
  if (STATUS_CONFIG[status]) return STATUS_CONFIG[status];
  const lower = String(status).toLowerCase();
  const match = Object.entries(STATUS_CONFIG).find(([k]) => k.toLowerCase() === lower);
  return match ? match[1] : STATUS_CONFIG.Pending;
}

export function getPriorityMeta(priority) {
  if (!priority) return PRIORITY_CONFIG.Medium;
  if (PRIORITY_CONFIG[priority]) return PRIORITY_CONFIG[priority];
  const lower = String(priority).toLowerCase();
  const match = Object.entries(PRIORITY_CONFIG).find(([k]) => k.toLowerCase() === lower);
  return match ? match[1] : PRIORITY_CONFIG.Medium;
}
