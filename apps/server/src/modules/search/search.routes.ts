import type { FastifyInstance } from 'fastify';
import { prisma } from '../../db/prisma';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { badRequest, AppError } from '../../lib/errors';
import { executeChat } from '../ai/ai.service';

interface SearchResult { title: string; url: string; snippet: string; published?: string; source: string }

/** Real search via configured provider. No fabricated results — reports 503 when unavailable. */
async function performSearch(query: string): Promise<SearchResult[]> {
  const provider = env.search.provider;
  const key = env.search.apiKey;
  if (provider === 'none' || !key) {
    throw new AppError(503, 'Пошук не налаштовано. Вкажіть SEARCH_PROVIDER (brave/tavily/serper) та SEARCH_API_KEY у .env.', 'SEARCH_NOT_CONFIGURED');
  }
  let url = '';
  let extract: (json: any) => SearchResult[] = () => [];
  if (provider === 'brave') {
    url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=8`;
    extract = (j) => (j.web?.results ?? []).map((r: any) => ({ title: r.title, url: r.url, snippet: r.description ?? '', published: r.age, source: 'Brave Search' }));
  } else if (provider === 'tavily') {
    url = 'https://api.tavily.com/search';
    const res = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ api_key: key, query, max_results: 8, include_answer: false }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new AppError(502, `Пошуковий API повернув ${res.status}`, 'SEARCH_ERROR');
    const json = await res.json();
    return (json.results ?? []).map((r: any) => ({ title: r.title, url: r.url, snippet: r.content ?? '', published: r.published_date, source: 'Tavily' }));
  } else if (provider === 'serper') {
    url = 'https://google.serper.dev/search';
    const res = await fetch(url, {
      method: 'POST', headers: { 'X-API-KEY': key, 'content-type': 'application/json' },
      body: JSON.stringify({ q: query, num: 8 }), signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new AppError(502, `Пошуковий API повернув ${res.status}`, 'SEARCH_ERROR');
    const json = await res.json();
    return (json.organic ?? []).map((r: any) => ({ title: r.title, url: r.link, snippet: r.snippet ?? '', published: r.date, source: 'Google (Serper)' }));
  } else {
    throw new AppError(503, 'Невідомий SEARCH_PROVIDER', 'SEARCH_NOT_CONFIGURED');
  }
  const res = await fetch(url, {
    headers: provider === 'brave' ? { 'X-Subscription-Token': key, Accept: 'application/json' } : {},
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new AppError(502, `Пошуковий API повернув ${res.status}`, 'SEARCH_ERROR');
  return extract(await res.json());
}

export async function registerSearchRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/search/status`, { preHandler: requireAuth }, async () => ({
    configured: env.search.provider !== 'none' && Boolean(env.search.apiKey),
    provider: env.search.provider,
  }));

  app.post(`${p}/search/web`, { preHandler: requireAuth }, async (req) => {
    const body = req.body as { query?: string; summarize?: boolean };
    if (!body?.query?.trim()) throw badRequest('Вкажіть пошуковий запит');
    const results = await performSearch(body.query.trim());
    await prisma.searchQuery.create({ data: { userId: req.user!.id, query: body.query, results: JSON.stringify(results) } });
    if (body.summarize && results.length) {
      const sources = results.map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.snippet}`).join('\n\n');
      const ai = await executeChat({
        user: req.user!,
        messages: [{ role: 'user', content: `На основі реальних результатів пошуку підготуй короткий звіт із посиланнями на джерела [1], [2]... Розрізняй підтверджені та непідтверджені дані. Не вигадуй джерел.\n\nЗапит: ${body.query}\n\n${sources}` }],
      });
      return { query: body.query, results, summary: ai.text, provider: env.search.provider };
    }
    return { query: body.query, results, provider: env.search.provider };
  });

  app.get(`${p}/search/history`, { preHandler: requireAuth }, async (req) => {
    const items = await prisma.searchQuery.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 50 });
    return { history: items.map(i => ({ ...i, results: JSON.parse(i.results) })) };
  });
}
