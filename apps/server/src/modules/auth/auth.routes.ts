import type { FastifyInstance, FastifyReply } from 'fastify';
import { parseBody, schemas } from '../../lib/validate';
import { unauthorized, badRequest } from '../../lib/errors';
import { env } from '../../config/env';
import { prisma } from '../../db/prisma';
import {
  registerUser, loginUser, refreshSession, logoutSession, getUserFromSession,
  createAuthToken, consumeAuthToken, resetPassword, googleAuthUrl, googleExchangeCode,
  findOrCreateGoogleUser, toSafeUser,
} from './auth.service';
import { requireAuth } from './auth.middleware';

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.post(`${p}/auth/register`, async (req, reply) => {
    const body = parseBody(schemas.register, req.body);
    const user = await registerUser(body);
    const { sessionToken, refreshToken } = await loginUser(body, req.headers['user-agent'], req.ip);
    setAuthCookies(reply, sessionToken, refreshToken);
    return reply.code(201).send({ user, sessionToken, refreshToken });
  });

  app.post(`${p}/auth/login`, async (req, reply) => {
    const body = parseBody(schemas.login, req.body);
    const result = await loginUser(body, req.headers['user-agent'], req.ip);
    setAuthCookies(reply, result.sessionToken, result.refreshToken);
    return reply.send({ user: result.user, sessionToken: result.sessionToken, refreshToken: result.refreshToken });
  });

  app.post(`${p}/auth/refresh`, async (req, reply) => {
    const body = req.body as { refreshToken?: string };
    const cookieToken = (req as unknown as { cookies?: Record<string, string> }).cookies?.noinfo_refresh;
    const token = body?.refreshToken || cookieToken;
    if (!token) throw unauthorized('Немає refresh-токена');
    const tokens = await refreshSession(token);
    setAuthCookies(reply, tokens.sessionToken, tokens.refreshToken);
    return reply.send(tokens);
  });

  app.post(`${p}/auth/logout`, { preHandler: requireAuth }, async (req, reply) => {
    await logoutSession(req.sessionToken!);
    reply.clearCookie('noinfo_session', cookieOpts());
    reply.clearCookie('noinfo_refresh', cookieOpts());
    return reply.send({ ok: true });
  });

  app.get(`${p}/auth/me`, { preHandler: requireAuth }, async (req) => ({ user: req.user }));

  app.post(`${p}/auth/verify-email/request`, { preHandler: requireAuth }, async (req) => {
    const token = await createAuthToken(req.user!.id, 'VERIFY_EMAIL');
    // In production send via SMTP; return token in dev for testing.
    const link = `${env.corsOrigins[0]}/verify-email?token=${token}`;
    return { ok: true, devToken: env.isProd ? undefined : token, devLink: env.isProd ? undefined : link };
  });

  app.post(`${p}/auth/verify-email`, async (req) => {
    const body = req.body as { token?: string };
    if (!body?.token) throw badRequest('Вкажіть токен');
    await consumeAuthToken(body.token, 'VERIFY_EMAIL');
    return { ok: true };
  });

  app.post(`${p}/auth/forgot-password`, async (req) => {
    const body = req.body as { email?: string };
    if (!body?.email) throw badRequest('Вкажіть email');
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase().trim() } });
    if (!user) return { ok: true }; // do not disclose account existence
    const token = await createAuthToken(user.id, 'RESET_PASSWORD');
    return { ok: true, devToken: env.isProd ? undefined : token };
  });

  app.post(`${p}/auth/reset-password`, async (req) => {
    const body = req.body as { token?: string; password?: string };
    if (!body?.token || !body?.password || body.password.length < 8) throw badRequest('Недійсні дані');
    await resetPassword(body.token, body.password);
    return { ok: true };
  });

  app.get(`${p}/auth/google/url`, (req, reply) => {
    try {
      const state = Math.random().toString(36).slice(2);
      return { url: googleAuthUrl(state), state };
    } catch (e) {
      return reply.code(503).send({ error: (e as Error).message });
    }
  });

  app.get(`${p}/auth/google/callback`, async (req, reply) => {
    const query = req.query as { code?: string; error?: string };
    if (query.error || !query.code) throw badRequest('Google авторизацію скасовано');
    const profile = await googleExchangeCode(query.code);
    const user = await findOrCreateGoogleUser(profile);
    const { loginUser } = await import('./auth.service');
    const { sessionToken, refreshToken } = await loginUser({ email: user.email, password: '' }, req.headers['user-agent'], req.ip).catch(async () => {
      // Google users have no password; create session directly.
      const { randomToken, hashToken } = await import('../../lib/crypto');
      const s = randomToken(32); const r = randomToken(32);
      await prisma.session.create({ data: { userId: user.id, tokenHash: hashToken(s), expiresAt: new Date(Date.now() + 7 * 864e5) } });
      await prisma.refreshToken.create({ data: { userId: user.id, tokenHash: hashToken(r), expiresAt: new Date(Date.now() + 30 * 864e5) } });
      return { sessionToken: s, refreshToken: r };
    });
    setAuthCookies(reply, sessionToken, refreshToken);
    return reply.redirect(`${env.corsOrigins[0]}/auth/callback?token=${sessionToken}&refresh=${refreshToken}`);
  });

  app.get(`${p}/auth/session`, async (req) => {
    const token = (req as unknown as { cookies?: Record<string, string> }).cookies?.noinfo_session;
    const user = token ? await getUserFromSession(token) : null;
    return { user };
  });
}

function cookieOpts() {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  };
}

function setAuthCookies(reply: FastifyReply, session: string, refresh: string): void {
  reply.setCookie('noinfo_session', session, cookieOpts());
  reply.setCookie('noinfo_refresh', refresh, { ...cookieOpts(), maxAge: 30 * 24 * 60 * 60 });
}
