import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env';
import { AppError } from './lib/errors';
import { authMiddleware } from './modules/auth/auth.middleware';
import { registerAuthRoutes } from './modules/auth/auth.routes';
import { registerUserRoutes } from './modules/users/users.routes';
import { registerAiRoutes } from './modules/ai/ai.routes';
import { registerModeRoutes } from './modules/ai/modes.routes';
import { registerProviderRoutes } from './modules/providers/providers.routes';
import { registerConversationRoutes } from './modules/conversations/conversations.routes';
import { registerMemoryRoutes } from './modules/memory/memory.routes';
import { registerFileRoutes } from './modules/files/files.routes';
import { registerProjectRoutes } from './modules/projects/projects.routes';
import { registerAgentRoutes } from './modules/agents/agents.routes';
import { registerToolRoutes } from './modules/tools/tools.routes';
import { registerSearchRoutes } from './modules/search/search.routes';
import { registerImageRoutes } from './modules/images/images.routes';
import { registerVoiceRoutes } from './modules/voice/voice.routes';
import { registerSubscriptionRoutes } from './modules/subscriptions/subscriptions.routes';
import { registerNotificationRoutes } from './modules/notifications/notifications.routes';
import { registerSettingsRoutes } from './modules/settings/settings.routes';
import { registerAdminRoutes } from './modules/admin/admin.routes';

export async function buildApp(opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 30 * 1024 * 1024 });

  await app.register(cors, { origin: env.corsOrigins, credentials: true });
  await app.register(cookie, { secret: env.jwtSecret.toString('hex'), parseOptions: {} });
  await app.register(multipart, { limits: { fileSize: env.maxFileSizeMb * 1024 * 1024, files: 1 } });
  await app.register(rateLimit, {
    max: env.rateLimitMax,
    timeWindow: env.rateLimitWindowMs,
    errorResponseBuilder: (_req, context) => ({
      error: 'Занадто багато запитів. Спробуйте пізніше.', code: 'RATE_LIMITED', retryAfter: context.ttl,
    }),
  });

  app.addHook('onRequest', authMiddleware);

  app.setErrorHandler((error, req, reply) => {
    reply.header('Content-Type', 'application/json; charset=utf-8');
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({ error: error.message, code: error.code });
    }
    if ((error as { validation?: unknown }).validation) {
      return reply.code(400).send({ error: (error as Error).message, code: 'VALIDATION_ERROR' });
    }
    req.log.error(error);
    return reply.code(500).send({ error: env.isProd ? 'Внутрішня помилка сервера' : (error as Error).message, code: 'INTERNAL_ERROR' });
  });

  app.get('/health', async () => ({ status: 'ok', product: 'NoInfoAssistant', version: '1.0.0', time: new Date().toISOString() }));
  app.get(`${env.apiPrefix}/health`, async () => ({ status: 'ok' }));

  const modules = [
    registerAuthRoutes, registerUserRoutes, registerAiRoutes, registerModeRoutes,
    registerProviderRoutes, registerConversationRoutes, registerMemoryRoutes, registerFileRoutes,
    registerProjectRoutes, registerAgentRoutes, registerToolRoutes, registerSearchRoutes,
    registerImageRoutes, registerVoiceRoutes, registerSubscriptionRoutes, registerNotificationRoutes,
    registerSettingsRoutes, registerAdminRoutes,
  ];
  for (const register of modules) await register(app);

  if (env.serveWeb && env.webDist) {
    const webDistPath = path.isAbsolute(env.webDist) ? env.webDist : path.resolve(process.cwd(), env.webDist);
    await app.register(fastifyStatic, { root: webDistPath, prefix: '/' });
    app.setNotFoundHandler(async (req, reply) => {
      if (req.method === 'GET') {
        const indexPath = path.join(webDistPath, 'index.html');
        if (fs.existsSync(indexPath)) {
          return reply.type('text/html; charset=utf-8').send(fs.readFileSync(indexPath, 'utf8'));
        }
      }
      return reply.code(404).send({ error: 'Not found', code: 'NOT_FOUND' });
    });
  }

  await app.ready();
  return app;
}
