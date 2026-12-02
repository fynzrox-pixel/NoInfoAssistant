import type { FastifyInstance } from 'fastify';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { prisma } from '../../db/prisma';
import { env, LIMITS } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { badRequest, notFound, parseJson } from '../../lib/errors';
import { executeChat } from '../ai/ai.service';

const TEXT_EXT = new Set(['.txt', '.md', '.json', '.xml', '.csv', '.js', '.ts', '.tsx', '.jsx', '.py', '.java', '.html', '.css', '.sql', '.yml', '.yaml', '.log']);

export async function registerFileRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;
  fs.mkdirSync(env.uploadDir, { recursive: true });

  app.get(`${p}/files`, { preHandler: requireAuth }, async (req) => {
    const q = req.query as { projectId?: string };
    const files = await prisma.fileAsset.findMany({
      where: { userId: req.user!.id, ...(q.projectId ? { projectId: q.projectId } : {}) },
      orderBy: { createdAt: 'desc' },
    });
    return { files };
  });

  app.post(`${p}/files/upload`, { preHandler: requireAuth }, async (req, reply) => {
    const limit = LIMITS[req.user!.plan] ?? LIMITS.FREE;
    const count = await prisma.fileAsset.count({ where: { userId: req.user!.id } });
    if (count >= limit.files) throw badRequest(`Ліміт файлів для плану ${req.user!.plan} вичерпано`);

    const data = await req.file();
    if (!data) throw badRequest('Файл не надано');
    const allowed = new Set(['.pdf', '.txt', '.docx', '.doc', '.xlsx', '.csv', '.json', '.xml', '.md', '.zip', '.png', '.jpg', '.jpeg', '.webp']);
    const ext = path.extname(data.filename).toLowerCase();
    if (!allowed.has(ext)) throw badRequest(`Непідтримуваний формат: ${ext}`);
    const bytes = await data.toBuffer();
    if (bytes.length > env.maxFileSizeMb * 1024 * 1024) throw badRequest(`Файл занадто великий (макс. ${env.maxFileSizeMb} МБ)`);

    const storedName = `${crypto.randomUUID()}${ext}`;
    const filePath = path.join(env.uploadDir, storedName);
    fs.writeFileSync(filePath, bytes);

    const extractedText = await extractText(filePath, ext, data.mimetype);
    const projectId = (req.query as { projectId?: string }).projectId ?? null;
    const record = await prisma.fileAsset.create({
      data: { userId: req.user!.id, name: data.filename.slice(0, 255), mimeType: data.mimetype, size: bytes.length, path: storedName, extractedText, projectId },
    });
    return reply.code(201).send({ file: { ...record, path: undefined } });
  });

  app.get(`${p}/files/:id`, { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const file = await prisma.fileAsset.findFirst({ where: { id, userId: req.user!.id } });
    if (!file) throw notFound('Файл не знайдено');
    const filePath = path.join(env.uploadDir, path.basename(file.path));
    if (!fs.existsSync(filePath)) throw notFound('Файл на диску відсутній');
    reply.header('Content-Type', file.mimeType);
    reply.header('Content-Disposition', `inline; filename="${encodeURIComponent(file.name)}"`);
    return reply.send(fs.createReadStream(filePath));
  });

  app.get(`${p}/files/:id/text`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const file = await prisma.fileAsset.findFirst({ where: { id, userId: req.user!.id } });
    if (!file) throw notFound('Файл не знайдено');
    return { id: file.id, name: file.name, text: file.extractedText ?? '' };
  });

  app.post(`${p}/files/:id/ask`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = req.body as { question?: string; modelId?: string };
    if (!body?.question) throw badRequest('Вкажіть питання');
    const file = await prisma.fileAsset.findFirst({ where: { id, userId: req.user!.id } });
    if (!file) throw notFound('Файл не знайдено');
    if (!file.extractedText) throw badRequest('Не вдалося видобути текст із файлу. Можливий лише аналіз зображень через AI-модель з підтримкою vision.');
    const prompt = `Документ: ${file.name}\n\n${file.extractedText.slice(0, 40_000)}\n\nПитання: ${body.question}\n\nВідповідай лише на основі документа. Якщо інформації немає — скажи про це.`;
    const result = await executeChat({
      user: req.user!, messages: [{ role: 'user', content: prompt }], modelId: body.modelId,
      onToken: () => {},
    });
    return { answer: result.text, source: file.name };
  });

  app.post(`${p}/files/compare`, { preHandler: requireAuth }, async (req) => {
    const body = req.body as { ids?: string[]; question?: string };
    if (!Array.isArray(body?.ids) || body.ids.length < 2) throw badRequest('Вкажіть принаймні два файли');
    const files = await prisma.fileAsset.findMany({ where: { id: { in: body.ids }, userId: req.user!.id } });
    if (files.length < 2) throw notFound('Файли не знайдено');
    const docs = files.map(f => `=== ${f.name} ===\n${(f.extractedText ?? '').slice(0, 20_000)}`).join('\n\n');
    const result = await executeChat({
      user: req.user!,
      messages: [{ role: 'user', content: `Порівняй документи та виділи відмінності${body.question ? `. Питання: ${body.question}` : ''}.\n\n${docs}` }],
    });
    return { answer: result.text, files: files.map(f => f.name) };
  });

  app.delete(`${p}/files/:id`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const file = await prisma.fileAsset.findFirst({ where: { id, userId: req.user!.id } });
    if (!file) throw notFound('Файл не знайдено');
    const filePath = path.join(env.uploadDir, path.basename(file.path));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await prisma.fileAsset.delete({ where: { id } });
    return { ok: true };
  });
}

async function extractText(filePath: string, ext: string, mimeType: string): Promise<string | null> {
  try {
    if (TEXT_EXT.has(ext)) return fs.readFileSync(filePath, 'utf8').slice(0, 200_000);
    if (ext === '.pdf') {
      const pdfParse = require('pdf-parse') as (b: Buffer) => Promise<{ text: string }>;
      const data = await pdfParse(fs.readFileSync(filePath));
      return data.text.slice(0, 200_000);
    }
    if (ext === '.docx') {
      // DOCX is a zip with word/document.xml — extract with a minimal XML strip.
      const AdmZip = require('adm-zip') as new (p: string) => { getEntry(n: string): { getData(): Buffer } | null };
      const zip = new AdmZip(filePath);
      const entry = zip.getEntry('word/document.xml');
      if (!entry) return null;
      return entry.getData().toString('utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200_000);
    }
    if (ext === '.xlsx' || ext === '.xls') {
      // Real spreadsheet parsing via SheetJS: every sheet exported as CSV.
      const XLSX = require('xlsx') as {
        read(data: Buffer, opts: { type: string }): { SheetNames: string[]; Sheets: Record<string, unknown> };
        utils: { sheet_to_csv(sheet: unknown): string };
      };
      const wb = XLSX.read(fs.readFileSync(filePath), { type: 'buffer' });
      const parts = wb.SheetNames.map(name => `=== ${name} ===\n${XLSX.utils.sheet_to_csv(wb.Sheets[name])}`);
      return parts.join('\n\n').slice(0, 200_000);
    }
    if (ext === '.zip') {
      const AdmZip = require('adm-zip') as new (p: string) => { getEntries(): Array<{ entryName: string }> };
      return 'Архів містить файли:\n' + new AdmZip(filePath).getEntries().map(e => `- ${e.entryName}`).join('\n').slice(0, 50_000);
    }
    if (ext === '.csv') return fs.readFileSync(filePath, 'utf8').slice(0, 200_000);
    if (mimeType.startsWith('image/')) return null; // handled by vision-capable models
    return null;
  } catch {
    return null;
  }
}
