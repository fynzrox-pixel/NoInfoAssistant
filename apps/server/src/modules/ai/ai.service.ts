import { prisma } from '../../db/prisma';
import { env, LIMITS } from '../../config/env';
import { decryptSecret } from '../../lib/crypto';
import { AppError, badRequest, parseJson, tooMany } from '../../lib/errors';
import { PROVIDER_DEFAULTS, fetchProviderModels, streamChat, type ChatMessage, type GenerationParams, type ProviderConfig, type StreamResult } from './provider-adapters';
import type { SafeUser } from '../auth/auth.service';

export async function getProviderConfig(userId: string, providerId?: string): Promise<ProviderConfig | null> {
  let record;
  if (providerId) {
    record = await prisma.apiProvider.findFirst({ where: { id: providerId, userId } });
  } else {
    record = await prisma.apiProvider.findFirst({ where: { userId, enabled: true, isDefault: true } })
      ?? await prisma.apiProvider.findFirst({ where: { userId, enabled: true } });
  }
  if (!record) return null;
  return {
    id: record.id,
    type: record.type as ProviderConfig['type'],
    name: record.name,
    baseUrl: record.baseUrl,
    apiKey: record.apiKeyEncrypted ? decryptSecret(record.apiKeyEncrypted) : envKeyFor(record.type as ProviderConfig['type']),
    models: parseJson<string[]>(record.models, PROVIDER_DEFAULTS[record.type as ProviderConfig['type']]?.models ?? []),
    parameters: parseJson<Record<string, unknown>>(record.parameters, {}),
  };
}

function envKeyFor(type: ProviderConfig['type']): string | undefined {
  const map: Partial<Record<ProviderConfig['type'], string | undefined>> = {
    openai: process.env.OPENAI_API_KEY,
    anthropic: process.env.ANTHROPIC_API_KEY,
    gemini: process.env.GOOGLE_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
  };
  return map[type] || undefined;
}

export async function testProvider(cfg: ProviderConfig): Promise<{ ok: boolean; models: string[]; error?: string }> {
  try {
    const models = await fetchProviderModels(cfg);
    return { ok: true, models };
  } catch (e) {
    return { ok: false, models: [], error: (e as Error).message };
  }
}

export async function listUserModels(userId: string): Promise<Array<{ id: string; label: string; providerId: string; provider: string; type: string }>> {
  const providers = await prisma.apiProvider.findMany({ where: { userId, enabled: true } });
  const out: Array<{ id: string; label: string; providerId: string; provider: string; type: string }> = [];
  for (const p of providers) {
    const models = parseJson<string[]>(p.models, PROVIDER_DEFAULTS[p.type as ProviderConfig['type']]?.models ?? []);
    for (const m of models) out.push({ id: `${p.id}::${m}`, label: `${p.name} · ${m}`, providerId: p.id, provider: p.name, type: p.type });
  }
  // Environment-level keys (not stored as providers)
  const envProviders: Array<[ProviderConfig['type'], string, string | undefined]> = [
    ['openai', 'OpenAI (env)', process.env.OPENAI_API_KEY],
    ['anthropic', 'Anthropic (env)', process.env.ANTHROPIC_API_KEY],
    ['gemini', 'Gemini (env)', process.env.GOOGLE_API_KEY],
    ['openrouter', 'OpenRouter (env)', process.env.OPENROUTER_API_KEY],
    ['ollama', 'Ollama (local)', 'local'],
  ];
  for (const [type, label, key] of envProviders) {
    if (!key) continue;
    if (providers.some(p => p.type === type)) continue;
    const models = PROVIDER_DEFAULTS[type].models;
    for (const m of models) out.push({ id: `env:${type}::${m}`, label: `${label} · ${m}`, providerId: `env:${type}`, provider: label, type });
  }
  return out;
}

export function resolveModel(modelId?: string, providerId?: string): { providerId?: string; model: string } | null {
  if (!modelId) return null;
  if (modelId.includes('::')) {
    const [pid, ...rest] = modelId.split('::');
    return { providerId: pid, model: rest.join('::') };
  }
  return { providerId, model: modelId };
}

export async function checkLimits(user: SafeUser, tokensEstimate = 0): Promise<void> {
  const limit = LIMITS[user.plan] ?? LIMITS.FREE;
  const start = new Date();
  start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
  const usage = await prisma.usageRecord.aggregate({
    where: { userId: user.id, createdAt: { gte: start } },
    _count: { _all: true },
    _sum: { tokensIn: true, tokensOut: true },
  });
  if (usage._count._all >= limit.requests) throw tooMany('Ліміт запитів на місяць вичерпано. Оновіть план або додайте власного провайдера.');
  if ((usage._sum.tokensIn ?? 0) + (usage._sum.tokensOut ?? 0) + tokensEstimate > limit.tokens) {
    throw tooMany('Ліміт токенів на місяць вичерпано.');
  }
}

export async function recordUsage(userId: string, data: { type: string; modelId?: string; providerId?: string; tokensIn: number; tokensOut: number; success: boolean }): Promise<void> {
  await prisma.usageRecord.create({ data: { userId, ...data } });
}

export interface ChatExecutionOptions {
  user: SafeUser;
  providerId?: string;
  modelId?: string;
  messages: ChatMessage[];
  params?: GenerationParams;
  systemPrompt?: string;
  signal?: AbortSignal;
  onToken?: (delta: string) => void;
}

export async function executeChat(opts: ChatExecutionOptions): Promise<StreamResult & { provider: string; model: string }> {
  await checkLimits(opts.user, estimate(opts.messages));
  const resolved = resolveModel(opts.modelId, opts.providerId);
  const cfg = await getProviderConfig(opts.user.id, resolved?.providerId ?? opts.providerId);
  // env-based provider id support
  let config = cfg;
  if (!config && resolved?.providerId?.startsWith('env:')) {
    const type = resolved.providerId.slice(4) as ProviderConfig['type'];
    const key = envKeyFor(type);
    if (!key && type !== 'ollama') throw new AppError(400, `Провайдер ${type} не налаштовано: відсутній API-ключ у .env`, 'NO_API_KEY');
    config = {
      id: resolved.providerId, type, name: `${type} (env)`,
      baseUrl: type === 'ollama' ? env.ollamaBaseUrl : PROVIDER_DEFAULTS[type].baseUrl,
      apiKey: key, models: PROVIDER_DEFAULTS[type].models, parameters: {},
    };
  }
  if (!config) {
    throw new AppError(400, 'AI-провайдер не налаштовано. Перейдіть у «Моделі», додайте API-ключ або запустіть Ollama.', 'NO_PROVIDER');
  }
  const model = resolved?.model || config.models[0];
  if (!model) throw badRequest('Вкажіть модель або оновіть список моделей провайдера');
  const merged = { ...config.parameters, ...(opts.params ?? {}) } as GenerationParams;
  let result: StreamResult;
  try {
    result = await streamChat(config, model, opts.messages, merged, opts.onToken ?? (() => {}), opts.signal, opts.systemPrompt);
  } catch (e) {
    await recordUsage(opts.user.id, { type: 'chat', modelId: model, providerId: config.id, tokensIn: 0, tokensOut: 0, success: false });
    throw e;
  }
  await recordUsage(opts.user.id, {
    type: 'chat', modelId: model, providerId: config.id,
    tokensIn: result.tokensIn, tokensOut: result.tokensOut, success: true,
  });
  return { ...result, provider: config.name, model };
}

function estimate(messages: ChatMessage[]): number {
  return Math.ceil(messages.reduce((n, m) => n + m.content.length, 0) / 4);
}
