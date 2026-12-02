import { env } from '../../config/env';
import { AppError } from '../../lib/errors';

export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string | unknown[] }
export interface GenerationParams { temperature?: number; maxTokens?: number; topP?: number }
export interface ProviderConfig {
  id: string;
  type: 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'ollama' | 'custom';
  name: string;
  baseUrl?: string | null;
  apiKey?: string;
  models: string[];
  parameters: Record<string, unknown>;
}

export const PROVIDER_DEFAULTS: Record<ProviderConfig['type'], { baseUrl: string; models: string[]; needsKey: boolean; label: string }> = {
  openai: { baseUrl: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1', 'o3-mini'], needsKey: true, label: 'OpenAI' },
  anthropic: { baseUrl: 'https://api.anthropic.com/v1', models: ['claude-3-5-sonnet-latest', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'], needsKey: true, label: 'Anthropic' },
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', models: ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-pro'], needsKey: true, label: 'Google Gemini' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1', models: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet', 'google/gemini-2.0-flash-001', 'meta-llama/llama-3.3-70b-instruct'], needsKey: true, label: 'OpenRouter' },
  ollama: { baseUrl: env.ollamaBaseUrl, models: ['llama3.2', 'mistral', 'qwen2.5', 'codellama'], needsKey: false, label: 'Ollama (локальні моделі)' },
  custom: { baseUrl: '', models: [], needsKey: false, label: 'Власний OpenAI-сумісний API' },
};

function resolveBase(cfg: ProviderConfig): string {
  return (cfg.baseUrl || PROVIDER_DEFAULTS[cfg.type].baseUrl).replace(/\/$/, '');
}

function authHeaders(cfg: ProviderConfig): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (cfg.apiKey) {
    if (cfg.type === 'anthropic') headers['x-api-key'] = cfg.apiKey;
    else if (cfg.type === 'gemini') headers['x-goog-api-key'] = cfg.apiKey;
    else headers.authorization = `Bearer ${cfg.apiKey}`;
  }
  if (cfg.type === 'anthropic') headers['anthropic-version'] = '2023-06-01';
  if (cfg.type === 'openrouter') {
    headers['HTTP-Referer'] = 'https://noinfoassistant.local';
    headers['X-Title'] = 'NoInfoAssistant';
  }
  return headers;
}

/** Convert internal messages to provider format. */
function toOpenAIMessages(messages: ChatMessage[], system?: string) {
  const out = system ? [{ role: 'system', content: system }] : [];
  return [...out, ...messages.map(m => ({ role: m.role, content: m.content }))];
}

export interface StreamResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
}

/** Streams tokens from a real provider API. Throws descriptive errors when unavailable. */
export async function streamChat(
  cfg: ProviderConfig,
  model: string,
  messages: ChatMessage[],
  params: GenerationParams,
  onToken: (delta: string) => void,
  signal?: AbortSignal,
  systemPrompt?: string,
): Promise<StreamResult> {
  if (PROVIDER_DEFAULTS[cfg.type].needsKey && !cfg.apiKey) {
    throw new AppError(400, `Провайдер ${cfg.name} не має API-ключа. Додайте ключ у розділі «Моделі».`, 'NO_API_KEY');
  }
  const temperature = params.temperature ?? 0.7;
  const maxTokens = params.maxTokens ?? 2048;

  if (cfg.type === 'anthropic') {
    const body = {
      model,
      max_tokens: maxTokens,
      temperature,
      stream: true,
      system: systemPrompt ?? '',
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    };
    return consumeSSE(`${resolveBase(cfg)}/messages`, body, authHeaders(cfg), (data) => {
      const json = JSON.parse(data);
      if (json.type === 'content_block_delta' && json.delta?.type === 'text_delta') return json.delta.text as string;
      if (json.type === 'error') throw new Error(json.error?.message ?? 'Помилка Anthropic');
      return '';
    }, onToken, signal, estimateTokens(messages));
  }

  if (cfg.type === 'gemini') {
    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) }],
    }));
    const url = `${resolveBase(cfg)}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(cfg.apiKey ?? '')}`;
    const body = {
      contents,
      systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
      generationConfig: { temperature, maxOutputTokens: maxTokens },
    };
    return consumeSSE(url, body, { 'content-type': 'application/json' }, (data) => {
      const json = JSON.parse(data);
      if (json.error) throw new Error(json.error.message);
      const parts = json.candidates?.[0]?.content?.parts;
      return parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    }, onToken, signal, estimateTokens(messages));
  }

  if (cfg.type === 'ollama') {
    const body = {
      model,
      stream: true,
      messages: toOpenAIMessages(messages, systemPrompt),
      options: { temperature },
    };
    return consumeNDJSON(`${resolveBase(cfg)}/api/chat`, body, authHeaders(cfg), (json) => {
      if (json.error) throw new Error(json.error);
      return json.message?.content ?? '';
    }, onToken, signal, estimateTokens(messages));
  }

  // OpenAI-compatible: openai | openrouter | custom
  const body = {
    model,
    stream: true,
    temperature,
    max_tokens: maxTokens,
    messages: toOpenAIMessages(messages, systemPrompt),
  };
  return consumeSSE(`${resolveBase(cfg)}/chat/completions`, body, authHeaders(cfg), (data) => {
    const json = JSON.parse(data);
    if (json.error) throw new Error(json.error.message ?? 'Помилка API');
    return json.choices?.[0]?.delta?.content ?? '';
  }, onToken, signal, estimateTokens(messages));
}

/** Fetch available models from provider API (best effort). */
export async function fetchProviderModels(cfg: ProviderConfig): Promise<string[]> {
  try {
    const base = resolveBase(cfg);
    if (cfg.type === 'ollama') {
      const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return PROVIDER_DEFAULTS.ollama.models;
      const json = await res.json() as { models?: { name: string }[] };
      return json.models?.map(m => m.name) ?? [];
    }
    if (cfg.type === 'gemini') {
      const res = await fetch(`${base}/models?key=${encodeURIComponent(cfg.apiKey ?? '')}`, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return PROVIDER_DEFAULTS.gemini.models;
      const json = await res.json() as { models?: { name: string }[] };
      return json.models?.filter(m => m.name.includes('generateContent')).map(m => m.name.replace('models/', '')).slice(0, 60) ?? [];
    }
    if (cfg.type === 'anthropic') {
      const res = await fetch(`${base}/models?limit=100`, { headers: authHeaders(cfg), signal: AbortSignal.timeout(8000) });
      if (!res.ok) return PROVIDER_DEFAULTS.anthropic.models;
      const json = await res.json() as { data?: { id: string }[] };
      return json.data?.map(m => m.id) ?? [];
    }
    if (cfg.type === 'custom' && !base) return [];
    const res = await fetch(`${base}/models`, { headers: authHeaders(cfg), signal: AbortSignal.timeout(8000) });
    if (!res.ok) return PROVIDER_DEFAULTS[cfg.type].models;
    const json = await res.json() as { data?: { id: string }[] };
    return json.data?.map(m => m.id) ?? [];
  } catch {
    return PROVIDER_DEFAULTS[cfg.type].models;
  }
}

function estimateTokens(messages: ChatMessage[]): number {
  return Math.ceil(messages.reduce((n, m) => n + m.content.length, 0) / 4);
}

async function readSSE(res: Response, onData: (data: string) => string, onToken: (t: string) => void, signal?: AbortSignal): Promise<string> {
  if (!res.body) throw new Error('Порожня відповідь від API');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result = '';
  while (true) {
    if (signal?.aborted) { await reader.cancel(); throw new AppError(499, 'Генерацію скасовано', 'ABORTED'); }
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';
    for (const chunk of chunks) {
      const line = chunk.split('\n').find(l => l.startsWith('data:'));
      if (!line) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      const delta = onData(data);
      if (delta) { result += delta; onToken(delta); }
    }
  }
  return result;
}

async function consumeSSE(
  url: string, body: unknown, headers: Record<string, string>,
  onData: (data: string) => string, onToken: (t: string) => void,
  signal?: AbortSignal, tokensIn = 0,
): Promise<StreamResult> {
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new AppError(502, `Помилка API провайдера (${res.status}): ${text.slice(0, 400)}`, 'PROVIDER_ERROR');
  }
  const text = await readSSE(res, onData, onToken, signal);
  return { text, tokensIn, tokensOut: Math.ceil(text.length / 4) };
}

async function consumeNDJSON(
  url: string, body: unknown, headers: Record<string, string>,
  onJson: (json: any) => string, onToken: (t: string) => void,
  signal?: AbortSignal, tokensIn = 0,
): Promise<StreamResult> {
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new AppError(502, `Помилка Ollama (${res.status}): ${text.slice(0, 400)}`, 'PROVIDER_ERROR');
  }
  if (!res.body) throw new Error('Порожня відповідь Ollama');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result = '';
  while (true) {
    if (signal?.aborted) { await reader.cancel(); throw new AppError(499, 'Генерацію скасовано', 'ABORTED'); }
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const json = JSON.parse(line);
      const delta = onJson(json);
      if (delta) { result += delta; onToken(delta); }
    }
  }
  return { text: result, tokensIn, tokensOut: Math.ceil(result.length / 4) };
}
