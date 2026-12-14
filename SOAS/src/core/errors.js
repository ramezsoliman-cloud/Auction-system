// Domain error carrying an HTTP status so controllers can map failures to responses.
export class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export const fail = (message, status = 400) => { throw new AppError(message, status); };

export const cents = raw => {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(String(raw ?? '').trim())) return 0;
  return Math.round(Number(raw) * 100);
};
export const clean = (value, max) => String(value ?? '').trim().slice(0, max);
