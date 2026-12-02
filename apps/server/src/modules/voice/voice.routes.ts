import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { badRequest } from '../../lib/errors';

export async function registerVoiceRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;

  app.get(`${p}/voice/status`, { preHandler: requireAuth }, async () => ({
    serverStt: Boolean(process.env.OPENAI_API_KEY),
    serverTts: Boolean(process.env.OPENAI_API_KEY),
    browserFallback: true,
    message: 'Без API-ключа використовуйте вбудований Web Speech API браузера (реальний STT/TTS).',
  }));

  /** Real STT via OpenAI Whisper when key is configured. */
  app.post(`${p}/voice/transcribe`, { preHandler: requireAuth }, async (req) => {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw badRequest('Серверний STT не налаштовано (OPENAI_API_KEY). Використовуйте Web Speech API у браузері.');
    const data = await req.file();
    if (!data) throw badRequest('Аудіофайл не надано');
    const bytes = await data.toBuffer();
    if (bytes.length > 25 * 1024 * 1024) throw badRequest('Аудіо занадто велике');
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)], { type: data.mimetype }), data.filename || 'audio.webm');
    form.append('model', 'whisper-1');
    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form,
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw badRequest(`Помилка STT API: ${res.status}`);
    const json = await res.json() as { text: string };
    return { text: json.text };
  });

  /** Real TTS via OpenAI speech API when key is configured. */
  app.post(`${p}/voice/speak`, { preHandler: requireAuth }, async (req, reply) => {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw badRequest('Серверний TTS не налаштовано (OPENAI_API_KEY). Використовуйте Web Speech API у браузері.');
    const body = req.body as { text?: string; voice?: string; speed?: number };
    if (!body?.text) throw badRequest('Вкажіть текст');
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: body.voice ?? 'alloy', input: body.text.slice(0, 4000), speed: body.speed ?? 1 }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw badRequest(`Помилка TTS API: ${res.status}`);
    reply.header('Content-Type', 'audio/mpeg');
    return reply.send(Buffer.from(await res.arrayBuffer()));
  });
}
