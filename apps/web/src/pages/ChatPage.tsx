import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useParams } from 'react-router-dom';
import { Search, Volume2, VolumeX } from 'lucide-react';
import { Composer } from '../components/Composer';
import { MarkdownMessage } from '../components/MarkdownMessage';
import { api, streamChat } from '../lib/api';
import { useStore } from '../store';

export function ChatPage() {
  const { id } = useParams();
  const { current, messages, openConversation, appendMessage, setMessages, toast, settings, models, refreshConversations } = useStore();
  const [streamingText, setStreamingText] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (id) void openConversation(id); }, [id, openConversation]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, streamingText]);

  const modelId = current?.modelId ?? localStorage.getItem('noinfo_preferred_model') ?? settings?.defaultModelId ?? '';
  const filtered = useMemo(() => search ? messages.filter(m => m.content.toLowerCase().includes(search.toLowerCase())) : messages, [messages, search]);

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) { toast('Ваш браузер не підтримує озвучення', 'error'); return; }
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const u = new SpeechSynthesisUtterance(text.slice(0, 4000));
    u.lang = settings?.voice?.language ?? 'uk-UA';
    u.rate = settings?.voice?.rate ?? 1;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v => v.name === settings?.voice?.voice);
    if (preferred) u.voice = preferred;
    u.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  const run = async (content: string, attachments: string[] = [], regenerate = false) => {
    if (!id || busy) return;
    setBusy(true); setStreamingText('');
    controller.current = new AbortController();
    try {
      if (!regenerate) {
        appendMessage({ id: `temp-${Date.now()}`, conversationId: id, role: 'user', content, attachments, createdAt: new Date().toISOString() });
      }
      let full = '';
      await streamChat(id, { content, modelId: modelId || undefined, attachments }, (delta) => { full += delta; setStreamingText(full); },
        () => { void openConversation(id); }, controller.current.signal);
      setStreamingText('');
      await openConversation(id);
      void refreshConversations();
      if (settings?.voice?.autoSpeak) speak(full);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast((e as Error).message, 'error');
      setStreamingText('');
      await openConversation(id);
    } finally { setBusy(false); controller.current = null; }
  };

  const editAndResend = async (messageId: string, newText: string) => {
    try {
      const idx = messages.findIndex(m => m.id === messageId);
      if (idx < 0) return;
      await api.patch(`/messages/${messageId}`, { content: newText });
      for (const m of messages.slice(idx + 1)) await api.del(`/messages/${m.id}`);
      setMessages(messages.slice(0, idx + 1).map(m => m.id === messageId ? { ...m, content: newText } : m));
      await run(newText, [], true);
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const regenerate = () => {
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    if (lastUser) void run(lastUser.content, lastUser.attachments ?? [], true);
  };
  const continueGen = () => void run('Продовжи попередню відповідь.', [], true);

  return (
    <div className="relative flex h-full flex-col">
      {/* in-chat toolbar */}
      <div className="flex shrink-0 items-center gap-2 border-b border-white/[0.05] px-4 py-2 sm:px-6">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Пошук у діалозі"
            className="w-full max-w-xs rounded-lg border border-white/[0.06] bg-white/[0.02] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-purple/40" />
        </div>
        <button onClick={() => { const last = [...messages].reverse().find(m => m.role === 'assistant'); if (last) speak(last.content); }}
          className={`rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-white ${speaking ? 'text-accent' : ''}`} title={speaking ? 'Зупинити озвучення' : 'Озвучити відповідь'}>
          {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
        <span className="hidden text-[11px] text-muted/60 sm:block">{models.find(m => m.id === modelId)?.label ?? 'Обрана модель'}</span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {filtered.map(m => (
            <MarkdownMessage key={m.id} message={m} onRegenerate={m.id === filtered[filtered.length - 1]?.id ? regenerate : undefined}
              onContinue={m.id === filtered[filtered.length - 1]?.id ? continueGen : undefined}
              onEdit={m.role === 'user' ? (text) => void editAndResend(m.id, text) : undefined} />
          ))}
          {streamingText && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
              <div className="mt-1 h-8 w-8 shrink-0 rounded-lg bg-gradient-to-br from-purple to-blue" />
              <div className="markdown max-w-[88%] rounded-2xl border border-white/[0.07] bg-card/70 px-4 py-3 text-[15px]">
                {streamingText}<span className="ml-0.5 inline-block h-4 w-1.5 animate-blink rounded-sm bg-accent" />
              </div>
            </motion.div>
          )}
          {!messages.length && !streamingText && (
            <div className="py-20 text-center text-muted">Почніть діалог — надішліть перше повідомлення.</div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="shrink-0 border-t border-white/[0.05] bg-bg/80 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto max-w-3xl">
          <Composer onSend={(c, a) => void run(c, a)} streaming={busy} onStop={() => controller.current?.abort()} />
          <p className="mt-2 text-center text-[10px] text-muted/50">NoInfoAssistant може помилятися. Перевіряйте важливу інформацію.</p>
        </div>
      </div>
    </div>
  );
}
