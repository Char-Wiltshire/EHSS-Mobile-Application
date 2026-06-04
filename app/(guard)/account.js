// ============================================================
// app/(guard)/account.js
// Re-export so the file-based router treats /(guard)/account
// as a route. The shared body lives in src/components/AccountTab.
// ============================================================

export { default } from '../../src/components/AccountTab';
