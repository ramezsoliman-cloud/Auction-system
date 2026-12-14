export const money = cents => (Number(cents ?? 0) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const when = ms => ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '';
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const DEFAULTS = {
  minDurationMs: 60_000,          // earliest allowed deadline from now
  maxDurationMs: 30 * 86_400_000, // latest allowed deadline from now
  antiSnipeMs: 120_000,           // a bid in the final window extends the auction by this much
  maxExtensions: 10,
  feeRate: 0.05,                  // platform commission on paid orders
  payWindowMs: 72 * 3_600_000,    // winner must pay within this window
  lockAfterFailures: 5,
  lockMs: 15 * 60_000,
  maxTopUp: 500_000               // cents per top-up ($5,000)
};
