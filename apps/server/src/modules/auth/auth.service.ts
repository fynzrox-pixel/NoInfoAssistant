import { hash, verify } from '@node-rs/argon2';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { AppError, badRequest, conflict, unauthorized, forbidden } from '../../lib/errors';
import { hashToken, randomToken } from '../../lib/crypto';
import type { User } from '@prisma/client';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type SafeUser = Omit<User, 'passwordHash'>;

export function toSafeUser(user: User): SafeUser {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

export async function registerUser(input: { email: string; password: string; name: string }): Promise<SafeUser> {
  const email = input.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict('Користувач з таким email вже існує');
  const passwordHash = await hash(input.password, {
    memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32,
  });
  const user = await prisma.user.create({
    data: {
      email,
      name: input.name.trim(),
      passwordHash,
      emailVerified: false,
      settings: undefined,
    },
  });
  await prisma.userSetting.create({ data: { userId: user.id, settings: '{}' } });
  await createNotification(user.id, 'system', 'Вітаємо в NoInfoAssistant!', 'Ваш акаунт створено. Налаштуйте AI-провайдера у розділі «Моделі».');
  return toSafeUser(user);
}

export async function loginUser(input: { email: string; password: string }, agent?: string, ip?: string): Promise<{ user: SafeUser; sessionToken: string; refreshToken: string }> {
  const email = input.email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) throw unauthorized('Невірний email або пароль');
  if (user.isBanned) throw forbidden('Акаунт заблоковано');
  const ok = await verify(user.passwordHash, input.password);
  if (!ok) throw unauthorized('Невірний email або пароль');
  const sessionToken = randomToken(32);
  const refreshToken = randomToken(32);
  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(sessionToken),
      userAgent: agent?.slice(0, 500),
      ip: ip?.slice(0, 100),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
  });
  return { user: toSafeUser(user), sessionToken, refreshToken };
}

export async function refreshSession(refreshToken: string): Promise<{ sessionToken: string; refreshToken: string }> {
  const record = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
  if (!record || record.expiresAt < new Date()) throw unauthorized('Термін дії refresh-токена закінчився');
  const user = await prisma.user.findUnique({ where: { id: record.userId } });
  if (!user || user.isBanned) throw unauthorized('Немає доступу');
  await prisma.refreshToken.delete({ where: { id: record.id } });
  const newSession = randomToken(32);
  const newRefresh = randomToken(32);
  await prisma.session.create({
    data: { userId: user.id, tokenHash: hashToken(newSession), expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
  });
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(newRefresh), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
  });
  return { sessionToken: newSession, refreshToken: newRefresh };
}

export async function getUserFromSession(token: string): Promise<SafeUser | null> {
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!session || session.expiresAt < new Date()) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.isBanned) return null;
  return toSafeUser(user);
}

export async function logoutSession(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function logoutAllSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
  await prisma.refreshToken.deleteMany({ where: { userId } });
}

export async function createAuthToken(userId: string, type: 'VERIFY_EMAIL' | 'RESET_PASSWORD'): Promise<string> {
  const token = randomToken(24);
  await prisma.authToken.create({
    data: { userId, tokenHash: hashToken(token), type, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
  });
  return token;
}

export async function consumeAuthToken(token: string, type: 'VERIFY_EMAIL' | 'RESET_PASSWORD'): Promise<string> {
  const record = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.type !== type || record.usedAt || record.expiresAt < new Date()) {
    throw badRequest('Недійсний або застарілий токен');
  }
  await prisma.authToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
  if (type === 'VERIFY_EMAIL') {
    await prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } });
  }
  return record.userId;
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const userId = await consumeAuthToken(token, 'RESET_PASSWORD');
  const passwordHash = await hash(newPassword, { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 });
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  await logoutAllSessions(userId);
}

export async function createNotification(userId: string, type: string, title: string, body: string): Promise<void> {
  await prisma.notification.create({ data: { userId, type, title, body } });
}

export function requireRole(user: SafeUser, role: 'ADMIN'): void {
  if (user.role !== role) throw forbidden('Потрібні права адміністратора');
}

/** Build Google OAuth authorize URL (real integration; needs credentials). */
export function googleAuthUrl(state: string): string {
  if (!env.google.clientId) throw new AppError(503, 'Google Sign-In не налаштовано: вкажіть GOOGLE_CLIENT_ID', 'GOOGLE_NOT_CONFIGURED');
  const params = new URLSearchParams({
    client_id: env.google.clientId,
    redirect_uri: env.google.callbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'offline',
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function googleExchangeCode(code: string): Promise<{ email: string; name: string; sub: string }> {
  if (!env.google.clientId || !env.google.clientSecret) throw new AppError(503, 'Google Sign-In не налаштовано', 'GOOGLE_NOT_CONFIGURED');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: env.google.clientId, client_secret: env.google.clientSecret,
      redirect_uri: env.google.callbackUrl, grant_type: 'authorization_code',
    }).toString(),
  });
  if (!res.ok) throw badRequest('Не вдалося обміняти код Google');
  const tokens = await res.json() as { access_token: string };
  const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!info.ok) throw badRequest('Не вдалося отримати дані профілю Google');
  const profile = await info.json() as { email: string; name: string; sub: string };
  if (!profile.email) throw badRequest('Google не надав email користувача');
  return profile;
}

export async function findOrCreateGoogleUser(profile: { email: string; name: string }): Promise<SafeUser> {
  const email = profile.email.toLowerCase();
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({
      data: { email, name: profile.name || email.split('@')[0], emailVerified: true, settings: undefined },
    });
    await prisma.userSetting.create({ data: { userId: user.id, settings: '{}' } });
  }
  return toSafeUser(user);
}
