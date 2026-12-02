import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env';
import { requireAuth } from '../auth/auth.middleware';
import { badRequest } from '../../lib/errors';
import { executeChat } from '../ai/ai.service';

interface ToolDef { id: string; name: string; description: string; icon: string; fields: Array<{ key: string; label: string; type: 'text' | 'textarea'; placeholder?: string }>; prompt: (v: Record<string, string>) => string }

export const TOOLS: ToolDef[] = [
  { id: 'translator', name: 'AI Translator', description: 'Переклад текстів будь-якими мовами', icon: '🌐', fields: [{ key: 'text', label: 'Текст', type: 'textarea' }, { key: 'language', label: 'Мова перекладу', type: 'text', placeholder: 'наприклад, англійська' }], prompt: v => `Переклади текст на мову "${v.language}". Поверни лише переклад.\n\n${v.text}` },
  { id: 'writer', name: 'AI Writer', description: 'Створення художніх та ділових текстів', icon: '✍️', fields: [{ key: 'topic', label: 'Тема', type: 'text' }, { key: 'style', label: 'Стиль', type: 'text', placeholder: 'наприклад, професійний' }], prompt: v => `Напиши текст про "${v.topic}" у стилі: ${v.style || ' нейтральному'}.` },
  { id: 'summarizer', name: 'AI Summarizer', description: 'Стислі витяги з текстів', icon: '📝', fields: [{ key: 'text', label: 'Текст', type: 'textarea' }], prompt: v => `Зроби стислий зміст тексту, зберігши ключові думки:\n\n${v.text}` },
  { id: 'code-helper', name: 'AI Code Helper', description: 'Помічник з коду: write/debug/refactor', icon: '💻', fields: [{ key: 'code', label: 'Код', type: 'textarea' }, { key: 'task', label: 'Завдання', type: 'text', placeholder: 'виправити помилку / рефакторинг' }], prompt: v => `Завдання: ${v.task || 'проаналізуй код'}. Поясни та наведи виправлений код.\n\n${v.code}` },
  { id: 'math', name: 'AI Math Solver', description: 'Розв\'язання математичних задач', icon: '🧮', fields: [{ key: 'problem', label: 'Задача', type: 'textarea' }], prompt: v => `Розв\'яжи задачу покроково, з перевіркою результату:\n\n${v.problem}` },
  { id: 'text-analyzer', name: 'AI Text Analyzer', description: 'Аналіз тону, стилю та структури тексту', icon: '🔬', fields: [{ key: 'text', label: 'Текст', type: 'textarea' }], prompt: v => `Проаналізуй текст: тон, стиль, структура, сильні та слабкі сторони.\n\n${v.text}` },
  { id: 'document-analyzer', name: 'AI Document Analyzer', description: 'Аналіз документів', icon: '📄', fields: [{ key: 'text', label: 'Документ', type: 'textarea' }, { key: 'question', label: 'Що дізнатися', type: 'text' }], prompt: v => `Проаналізуй документ${v.question ? ` з акцентом на: ${v.question}` : ''}.\n\n${v.text}` },
  { id: 'idea-generator', name: 'AI Idea Generator', description: 'Генерація креативних ідей', icon: '💡', fields: [{ key: 'topic', label: 'Сфера', type: 'text' }, { key: 'count', label: 'Кількість ідей', type: 'text', placeholder: '10' }], prompt: v => `Згенеруй ${v.count || '10'} оригінальних ідей у сфері "${v.topic}". Коротко опиши кожну.` },
  { id: 'planner', name: 'AI Planner', description: 'Планування проєктів і задач', icon: '🗓️', fields: [{ key: 'goal', label: 'Мета', type: 'textarea' }, { key: 'deadline', label: 'Термін', type: 'text' }], prompt: v => `Склади детальний план досягнення мети${v.deadline ? ` у термін ${v.deadline}` : ''}: ${v.goal}. Включи етапи, дедлайни, ризики.` },
  { id: 'email-writer', name: 'AI Email Writer', description: 'Написання листів', icon: '📧', fields: [{ key: 'purpose', label: 'Мета листа', type: 'text' }, { key: 'recipient', label: 'Одержувач', type: 'text' }], prompt: v => `Напиши професійний лист${v.recipient ? ` до ${v.recipient}` : ''}. Мета: ${v.purpose}.` },
  { id: 'quiz', name: 'AI Quiz Generator', description: 'Створення тестів та вікторин', icon: '❓', fields: [{ key: 'topic', label: 'Тема', type: 'text' }, { key: 'count', label: 'Кількість питань', type: 'text', placeholder: '5' }], prompt: v => `Створи ${v.count || '5'} питань з теми "${v.topic}" з варіантами відповіді та правильними відповідями.` },
  { id: 'data-analyzer', name: 'AI Data Analyzer', description: 'Аналіз даних і таблиць', icon: '📊', fields: [{ key: 'data', label: 'Дані (CSV/опис)', type: 'textarea' }, { key: 'question', label: 'Питання', type: 'text' }], prompt: v => `Проаналізуй дані${v.question ? ` і відповідай на питання: ${v.question}` : ''}. Використовуй таблиці, якщо доречно.\n\n${v.data}` },
];

export async function registerToolRoutes(app: FastifyInstance): Promise<void> {
  const p = env.apiPrefix;
  app.get(`${p}/tools`, { preHandler: requireAuth }, async () => ({ tools: TOOLS }));
  app.post(`${p}/tools/:id/run`, { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const tool = TOOLS.find(t => t.id === id);
    if (!tool) throw badRequest('Інструмент не знайдено');
    const values = (req.body ?? {}) as Record<string, string>;
    const result = await executeChat({
      user: req.user!, messages: [{ role: 'user', content: tool.prompt(values) }],
      modelId: values.modelId, providerId: values.providerId,
      systemPrompt: 'Ти NoInfoAssistant. Відповідай тією мовою, якою користувач задав запит.',
    });
    return { tool: tool.name, result: result.text, model: result.model };
  });
}
