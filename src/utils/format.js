// ============================================================
// src/utils/format.js
// Display formatters reused across screens.
// ============================================================

/**
 * Two-letter initials from a person name. Falls back to '?'.
 *   "Juan dela Cruz" → "JD"
 *   "Madonna"        → "M"
 *   undefined        → "?"
 */
export const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

/** Short date, locale-aware: "6/4/2026" */
export const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString() : '';

/** Long date, US format: "June 4, 2026" */
export const formatDateLong = (date) =>
  date
    ? new Date(date).toLocaleDateString('en-US', {
        year:  'numeric',
        month: 'long',
        day:   'numeric',
      })
    : '';

/** Date + time: "6/4/2026, 9:30:00 AM" */
export const formatDateTime = (date) =>
  date ? new Date(date).toLocaleString() : '';
