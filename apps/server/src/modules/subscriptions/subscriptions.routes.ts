import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env, LIMITS } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';

const PLANS = [
  { id: 'FREE', name: 'Free', price: 0, features: ['50 запитів/міс', '100K токенів', '5 файлів', 'Базові моделі', '25 записів пам\'яті'] },
  { id: 'PRO', name: 'Pro', price: 19, features: ['500 запитів/міс', '1M токенів', '50 файлів', 'Усі моделі', '250 записів пам\'яті', 'Пріоритетна обробка'] },
  { id: 'ULTIMATE', name: 'Ultimate', price: 49, features: ['5000 запитів/міс', '10M токенів', '500 файлів', 'Усі моделі та інструменти', '2500 записів пам\'яті', 'Максимальний пріоритет'] },
];

export async function registerSubscriptionRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/subscriptions/plans`, { preHandler: requireAuth }, async () => ({ plans: PLANS, paymentsConfigured: false }));

  app.get(`${p}/subscriptions/current`, { preHandler: requireAuth }, async (req) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, include: { subscriptions: true } });
    return { plan: user?.plan ?? 'FREE', limits: LIMITS[user?.plan ?? 'FREE'], subscriptions: user?.subscriptions ?? [] };
  });

  app.get(`${p}/subscriptions/usage`, { preHandler: requireAuth }, async (req) => {
    const start = new Date();
    start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
    const [records, aggregate] = await Promise.all([
      prisma.usageRecord.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 100 }),
      prisma.usageRecord.aggregate({
        where: { userId: req.user!.id, createdAt: { gte: start } },
        _count: { _all: true }, _sum: { tokensIn: true, tokensOut: true },
      }),
    ]);
    return {
      periodStart: start,
      requests: aggregate._count._all,
      tokensIn: aggregate._sum.tokensIn ?? 0,
      tokensOut: aggregate._sum.tokensOut ?? 0,
      records,
    };
  });

  /** Honest placeholder: no real payments without keys/config. */
  app.post(`${p}/subscriptions/checkout`, { preHandler: requireAuth }, async (_req, reply) => {
    return reply.code(501).send({
      error: 'Платежі не підключено. Додайте ключі платіжного провайдера (наприклад Stripe) та увімкніть checkout на сервері.',
      code: 'PAYMENTS_NOT_CONFIGURED',
    });
  });
}
