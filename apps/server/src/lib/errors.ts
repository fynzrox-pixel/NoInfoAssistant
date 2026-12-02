export class AppError extends Error {
  constructor(public statusCode: number, message: string, public code = 'APP_ERROR') {
    super(message);
    this.name = 'AppError';
  }
}
export const badRequest = (m: string) => new AppError(400, m, 'BAD_REQUEST');
export const unauthorized = (m = 'Необхідна авторизація') => new AppError(401, m, 'UNAUTHORIZED');
export const forbidden = (m = 'Недостатньо прав') => new AppError(403, m, 'FORBIDDEN');
export const notFound = (m = 'Не знайдено') => new AppError(404, m, 'NOT_FOUND');
export const conflict = (m: string) => new AppError(409, m, 'CONFLICT');
export const tooMany = (m: string) => new AppError(429, m, 'RATE_LIMITED');

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}
