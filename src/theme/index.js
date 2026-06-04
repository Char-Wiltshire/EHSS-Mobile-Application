// ============================================================
// src/theme/index.js
// Design tokens — colors, type scale, spacing, radii. Import as:
//   import { theme } from '<n levels up>/src/theme';
// ============================================================

export const theme = {
  colors: {
    // Brand
    primary:    '#003087',
    accentBlue: '#0053A0',

    // Semantic
    red:        '#E4002B',
    green:      '#1A8C4E',
    pending:    '#E4A000', // submission "pending", visit "pending review"
    offline:    '#FF6B35', // offline banner / connectivity warnings

    // Surfaces
    white:      '#FFFFFF',
    background: '#F4F6F9',
    card:       '#FFFFFF',
    lightBlue:  '#E8F0FB',
    border:     '#E0E0E0',

    // Text
    textDark:   '#1A1A2E',
    textMuted:  '#555770',
    headerSub:  '#B5D4F4', // light-blue subtitle on the dark-blue header
  },

  fontSize: {
    small:    12,
    body:     14,
    subtitle: 16,
    title:    20,
    heading:  24,
    large:    32,
  },

  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
  },

  spacing: {
    xs:  4,
    sm:  8,
    md: 16,
    lg: 24,
    xl: 32,
  },
};
