const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

const storage = typeof localStorage !== 'undefined' ? localStorage : null;
let authToken: string | null = storage?.getItem('noinfo_token') ?? null;
export function setToken(token: string | null): void {
  authToken = token;
  if (!storage) return;
  if (token) storage.setItem('noinfo_token', token); else storage.removeItem('noinfo_token');
}
export function getToken(): string | null { return authToken; }

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> ?? {}) };
  if (init.body && !(init.body instanceof FormData)) headers['content-type'] = 'application/json';
  if (authToken) headers.authorization = `Bearer ${authToken}`;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers, credentials: 'include' });
  } catch {
    throw new ApiError(0, 'Не вдалося з\'єднатися з сервером. Перевірте, чи запущено backend.');
  }
  const contentType = res.headers.get('content-type') ?? '';
  const data = contentType.includes('json') ? await res.json() : await res.text();
  if (!res.ok) {
    const err = data as { error?: string; code?: string };
    if (res.status === 401 && authToken) setToken(null);
    throw new ApiError(res.status, err.error ?? `Помилка ${res.status}`, err.code);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  upload: <T>(path: string, file: File, extra?: Record<string, string>) => {
    const form = new FormData();
    form.append('file', file);
    Object.entries(extra ?? {}).forEach(([k, v]) => form.append(k, v));
    return request<T>(path, { method: 'POST', body: form });
  },
};

/** Real SSE streaming chat. Calls onDelta for each token, returns full text. */
export async function streamChat(
  conversationId: string,
  body: { content: string; modelId?: string; providerId?: string; attachments?: string[] },
  onDelta: (text: string) => void,
  onDone?: (message: unknown) => void,
  signal?: AbortSignal,
): Promise<string> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (authToken) headers.authorization = `Bearer ${authToken}`;
  const res = await fetch(`${BASE}/conversations/${conversationId}/chat`, {
    method: 'POST', headers, credentials: 'include', signal,
    body: JSON.stringify({ ...body, stream: true }),
  });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '');
    throw new ApiError(res.status, text || 'Помилка запиту');
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    for (const event of events) {
      const line = event.split('\n').find(l => l.startsWith('data:'));
      if (!line) continue;
      let payload: { type?: string; content?: string; error?: string; message?: unknown };
      try { payload = JSON.parse(line.slice(5).trim()); } catch { continue; }
      if (payload.type === 'delta' && payload.content) { full += payload.content; onDelta(payload.content); }
      else if (payload.type === 'done') onDone?.(payload.message);
      else if (payload.type === 'error') throw new ApiError(500, payload.error ?? 'Помилка генерації');
    }
  }
  return full;
}
