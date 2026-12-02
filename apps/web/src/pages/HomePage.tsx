import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Brain, Code2, FileSearch, FolderKanban, Lightbulb, Search, Sparkles } from 'lucide-react';
import { AIOrb } from '../components/Brand';
import { Composer } from '../components/Composer';
import { api, streamChat } from '../lib/api';
import { useStore } from '../store';
import type { Conversation, Message } from '../types';

const SUGGESTIONS = [
  { icon: Code2, title: 'Напиши код', text: 'Напиши функцію на TypeScript для debounce з поясненням', color: 'from-purple/25' },
  { icon: Brain, title: 'Поясни тему', text: 'Поясни простими словами, як працюють нейронні мережі', color: 'from-blue/25' },
  { icon: FileSearch, title: 'Проаналізуй файл', text: 'Завантаж файл і постав питання по його вмісту', color: 'from-accent/20' },
  { icon: FolderKanban, title: 'Помоги з проектом', text: 'Поможи спроєктувати архітектуру REST API для застосунку', color: 'from-purple/20' },
  { icon: Search, title: 'Знайди рішення', text: 'Як оптимізувати продуктивність React-застосунку?', color: 'from-blue/20' },
  { icon: Lightbulb, title: 'Створи ідею', text: 'Запропонуй 10 ідей для корисного AI-інструменту', color: 'from-accent/20' },
];

export function HomePage() {
  const navigate = useNavigate();
  const { user, models, modes, settings, conversations, refreshConversations, toast, appendMessage, openConversation } = useStore();
  const [mode, setMode] = useState(settings?.mode ?? 'standard');
  const [modelId, setModelId] = useState(localStorage.getItem('noinfo_preferred_model') ?? settings?.defaultModelId ?? '');
  const [busy, setBusy] = useState(false);
  const [controller, setController] = useState<AbortController | null>(null);

  useEffect(() => { void refreshConversations(); }, [refreshConversations]);

  const send = async (content: string, attachments: string[] = []) => {
    if (busy) return;
    setBusy(true);
    const ctrl = new AbortController(); setController(ctrl);
    let conversationId = '';
    try {
      const { conversation } = await api.post<{ conversation: Conversation }>('/conversations', {
        title: content.length > 42 ? content.slice(0, 42) + '…' : content, mode,
        modelId: modelId || undefined,
      });
      conversationId = conversation.id;
      const userMsg: Message = { id: `temp-${Date.now()}`, conversationId: conversation.id, role: 'user', content, attachments, createdAt: new Date().toISOString() };
      appendMessage(userMsg);
      await openConversation(conversation.id);
      navigate(`/app/chat/${conversation.id}`);
      let full = '';
      await streamChat(conversation.id, { content, modelId: modelId || undefined, attachments }, (delta) => { full += delta; },
        () => { void openConversation(conversation.id); }, ctrl.signal);
      await openConversation(conversation.id);
      void refreshConversations();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast((e as Error).message, 'error');
      if (conversationId) await openConversation(conversationId);
    } finally { setBusy(false); setController(null); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center px-5 pb-16 pt-6 sm:pt-10">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="relative">
          <AIOrb size={128} active={busy} />
        </motion.div>
        <motion.h2 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="mt-5 text-center text-2xl font-bold tracking-tight sm:text-3xl">
          Привіт, {user?.name?.split(' ')[0] ?? 'друже'}! <span className="gradient-text">Я NoInfoAssistant.</span>
        </motion.h2>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-2 text-center text-sm text-muted sm:text-base">
          Чим можу допомогти сьогодні?
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }} className="mt-8 w-full max-w-2xl">
          {/* Mode selector */}
          <div className="mb-3 flex flex-wrap justify-center gap-1.5">
            {modes.slice(0, 6).map(m => (
              <button key={m.id} onClick={() => setMode(m.id)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${mode === m.id
                  ? 'border-purple/60 bg-purple/20 text-accent shadow-glow' : 'border-white/[0.07] bg-white/[0.02] text-muted hover:border-purple/30 hover:text-white'}`}>
                <span>{m.icon}</span>{m.name}
              </button>
            ))}
            <button onClick={() => navigate('/app/settings')} className="rounded-full border border-dashed border-white/10 px-3 py-1.5 text-xs text-muted hover:border-purple/40 hover:text-white">+ Власний режим</button>
          </div>

          <Composer onSend={(c, a) => void send(c, a)} streaming={busy} onStop={() => controller?.abort()}
            placeholder="Задайте питання, напишіть код або додайте файл…" />

          <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-muted/70">
            <select value={modelId} onChange={e => { setModelId(e.target.value); localStorage.setItem('noinfo_preferred_model', e.target.value); }}
              className="rounded-md border border-white/[0.08] bg-card px-2 py-1 text-[11px] text-muted outline-none hover:border-purple/40">
              <option value="">🤖 Автоматичний вибір моделі</option>
              {models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            {!models.length && <button onClick={() => navigate('/app/models')} className="text-accent hover:underline">Налаштувати модель →</button>}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }} className="mt-10 w-full max-w-3xl">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted/60"><Sparkles size={13} /> Почніть з ідеї</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SUGGESTIONS.map((s) => (
              <motion.button key={s.title} whileHover={{ y: -4 }} onClick={() => void send(s.text)}
                className={`card card-hover bg-gradient-to-br ${s.color} to-transparent p-4 text-left`}>
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-accent"><s.icon size={17} /></div>
                <div className="text-sm font-semibold">{s.title}</div>
                <div className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{s.text}</div>
                <div className="mt-3 text-[10px] text-purple/70">Спробувати →</div>
              </motion.button>
            ))}
          </div>
        </motion.div>

        {conversations.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-10 w-full max-w-3xl">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-muted/60">
              <span>Останні діалоги</span>
              <button onClick={() => navigate('/app/history')} className="text-[10px] text-accent hover:underline">Усі →</button>
            </div>
            <div className="space-y-2">
              {conversations.slice(0, 4).map(c => (
                <button key={c.id} onClick={() => navigate(`/app/chat/${c.id}`)}
                  className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-card/40 px-4 py-3 text-left transition hover:border-purple/30 hover:bg-card/70">
                  <span className="text-base">{c.isPinned ? '📌' : '💬'}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm">{c.title}</span><span className="text-[11px] text-muted">{new Date(c.updatedAt).toLocaleDateString('uk-UA')}</span></span>
                  <span className="truncate text-xs text-muted/50">{c.lastMessage?.content?.slice(0, 60)}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
