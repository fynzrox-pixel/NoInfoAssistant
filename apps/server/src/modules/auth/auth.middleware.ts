import type { FastifyRequest, FastifyReply } from 'fastify';
import type { SafeUser } from './auth.service';
import { getUserFromSession, requireRole } from './auth.service';
import { unauthorized } from '../../lib/errors';

declare module 'fastify' {
  interface FastifyRequest {
    user?: SafeUser;
    sessionToken?: string;
  }
}

function extractToken(req: FastifyRequest): string {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookie = (req as unknown as { cookies?: Record<string, string> }).cookies;
  return cookie?.noinfo_session ?? '';
}

export async function authMiddleware(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const token = extractToken(req);
  const user = await getUserFromSession(token);
  if (user) {
    req.user = user;
    req.sessionToken = token;
  }
}

export async function requireAuth(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!req.user) throw unauthorized();
}

export async function requireAdmin(req: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!req.user) throw unauthorized();
  requireRole(req.user, 'ADMIN');
}
