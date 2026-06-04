// ============================================================
// src/utils/status.js
// Color / icon / label maps for the domain enums that screens
// render badges and indicators for. Each function returns an
// object so call sites can destructure just what they need:
//
//   const { color, icon, text } = submissionStatus(sub.status);
// ============================================================

import { theme } from '../theme';

const FALLBACK = {
  color: theme.colors.textMuted,
  icon:  'help-circle',
  text:  'Unknown',
};

/**
 * `submissions.status` — 'approved' | 'pending' | 'rejected' | 'not_started'
 */
export const submissionStatus = (status) => ({
  approved: { color: theme.colors.green,     icon: 'checkmark-circle',     text: 'Completed' },
  pending:  { color: theme.colors.pending,   icon: 'time',                 text: 'Pending Review' },
  rejected: { color: theme.colors.red,       icon: 'close-circle',         text: 'Needs Revision' },
  not_started: {
    color: theme.colors.textMuted,
    icon:  'play-circle-outline',
    text:  'Not Started',
  },
}[status] ?? { ...FALLBACK, text: 'Not Started', icon: 'play-circle-outline' });

/**
 * `entry_logs.result` — 'authorized' | 'denied'
 */
export const entryResult = (result) => ({
  authorized: { color: theme.colors.green, icon: 'checkmark-circle' },
  denied:     { color: theme.colors.red,   icon: 'close-circle' },
}[result] ?? { color: theme.colors.textMuted, icon: 'help-circle' });

/**
 * `people.type` — 'employee' | 'contractor' | 'visitor'
 * Returns just the badge color (no icon/text — type already labels itself).
 */
export const personTypeColor = (type) => ({
  employee:   theme.colors.primary,
  contractor: theme.colors.pending,
  visitor:    theme.colors.green,
}[type] ?? theme.colors.textMuted);

/**
 * `visit_requests.status` — 'pending' | 'confirmed' | 'cancelled'
 */
export const visitStatus = (status) => ({
  pending:   { color: theme.colors.pending, icon: 'time-outline',     label: 'Pending Review' },
  confirmed: { color: theme.colors.green,   icon: 'checkmark-circle', label: 'Confirmed' },
  cancelled: { color: theme.colors.red,     icon: 'close-circle',     label: 'Cancelled' },
}[status] ?? { color: theme.colors.textMuted, icon: 'calendar', label: 'Visit' });
