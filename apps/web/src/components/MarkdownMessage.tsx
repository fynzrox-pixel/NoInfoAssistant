import { useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy, Pin, RefreshCw, ThumbsDown, ThumbsUp } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { Message } from '../types';

function CodeBlock({ children, className }: { children: React.ReactNode; className?: string }) {
  const [copied, setCopied] = useState(false);
  const text = String(children ?? '').replace(/\n$/, '');
  const language = className?.replace('hljs language-', '') ?? 'code';
  return (
    <div className="group/code relative my-3 overflow-hidden rounded-xl">
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.03] px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{language}</span>
        <button onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
          className="flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-muted transition hover:bg-white/10 hover:text-white">
          {copied ? <Check size={12} /> : <Copy size={12} />}{copied ? 'Скопійовано' : 'Копіювати'}
        </button>
      </div>
      <pre className="!m-0 !rounded-none !border-0"><code className={className}>{children}</code></pre>
    </div>
  );
}

export function MarkdownMessage({ message, onRegenerate, onContinue, onEdit }: {
  message: Message; onRegenerate?: () => void; onContinue?: () => void; onEdit?: (text: string) => void;
}) {
  const { toast } = useStore();
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState(message.rating ?? null);
  const [pinned, setPinned] = useState(Boolean(message.isPinned));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const isUser = message.role === 'user';

  const copy = async () => { await navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 1600); };
  const rate = async (value: number) => {
    setRating(value === rating ? null : value);
    try { await api.patch(`/messages/${message.id}`, { rating: value === rating ? null : value }); } catch { /* ignore */ }
  };
  const togglePin = async () => {
    const next = !pinned; setPinned(next);
    try { await api.patch(`/messages/${message.id}`, { isPinned: next }); toast(next ? 'Повідомлення закріплено' : 'Закріплення знято', 'success'); } catch { /* ignore */ }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`group flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-purple to-blue text-[13px] font-bold shadow-glow">N</div>
      )}
      <div className={`min-w-0 max-w-[88%] ${isUser ? 'order-1' : ''}`}>
        {pinned && <div className="mb-1 flex items-center gap-1 text-[10px] text-accent"><Pin size={10} /> Закріплено</div>}
        {editing ? (
          <div className="rounded-2xl border border-purple/40 bg-card p-3">
            <textarea value={draft} onChange={e => setDraft(e.target.value)} className="input min-h-[100px] resize-y" />
            <div className="mt-2 flex gap-2">
              <button className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => { onEdit?.(draft); setEditing(false); }}>Зберегти</button>
              <button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => { setDraft(message.content); setEditing(false); }}>Скасувати</button>
            </div>
          </div>
        ) : (
          <div className={`rounded-2xl px-4 py-3 text-[15px] ${isUser
            ? 'border border-purple/25 bg-purple/15 text-white'
            : 'border border-white/[0.07] bg-card/70 text-white/90'}`}>
            {isUser ? <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p> : (
              <div className="markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}
                  components={{ pre: ({ children }) => <>{children}</>, code: ({ className, children }) => className?.startsWith('hljs') ? <CodeBlock className={className}>{children}</CodeBlock> : <code className={className}>{children}</code> }}>
                  {message.content}
                </ReactMarkdown>
              </div>
            )}
          </div>
        )}
        {!editing && (
          <div className={`mt-1.5 flex flex-wrap items-center gap-1 ${isUser ? 'justify-end' : ''} opacity-0 transition group-hover:opacity-100`}>
            <button onClick={copy} title="Копіювати" className="rounded p-1 text-muted hover:bg-white/5 hover:text-white">{copied ? <Check size={13} /> : <Copy size={13} />}</button>
            <button onClick={togglePin} title="Закріпити" className={`rounded p-1 text-muted hover:bg-white/5 hover:text-white ${pinned ? 'text-accent' : ''}`}><Pin size={13} /></button>
            {isUser && onEdit && <button onClick={() => setEditing(true)} title="Редагувати" className="rounded px-1.5 py-1 text-[11px] text-muted hover:bg-white/5 hover:text-white">Редагувати</button>}
            {!isUser && (
              <>
                <button onClick={() => void rate(5)} title="Хороша відповідь" className={`rounded p-1 hover:bg-white/5 ${rating === 5 ? 'text-emerald-400' : 'text-muted hover:text-white'}`}><ThumbsUp size={13} /></button>
                <button onClick={() => void rate(1)} title="Погана відповідь" className={`rounded p-1 hover:bg-white/5 ${rating === 1 ? 'text-red-400' : 'text-muted hover:text-white'}`}><ThumbsDown size={13} /></button>
                {onRegenerate && <button onClick={onRegenerate} title="Повторна генерація" className="rounded p-1 text-muted hover:bg-white/5 hover:text-white"><RefreshCw size={13} /></button>}
                {onContinue && <button onClick={onContinue} title="Продовжити" className="rounded px-1.5 py-1 text-[11px] text-muted hover:bg-white/5 hover:text-white">Продовжити</button>}
              </>
            )}
            <span className="ml-1 text-[10px] text-muted/50">{new Date(message.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
