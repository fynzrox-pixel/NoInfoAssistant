import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Archive, Download, Pin, Search, Star, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { Conversation } from '../types';

export function HistoryPage({ favorites = false }: { favorites?: boolean }) {
  const navigate = useNavigate();
  const { toast, refreshConversations } = useStore();
  const [items, setItems] = useState<Conversation[]>([]);
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const load = async () => {
    try {
      const r = await api.get<{ conversations: Conversation[] }>(`/conversations?limit=100&archived=${showArchived}${favorites ? '&favorite=true' : ''}`);
      setItems(r.conversations);
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  useEffect(() => { void load(); }, [showArchived, favorites]);

  const filtered = useMemo(() => items.filter(c => !query || c.title.toLowerCase().includes(query.toLowerCase()) || c.lastMessage?.content?.toLowerCase().includes(query.toLowerCase())), [items, query]);

  const update = async (c: Conversation, patch: Partial<Conversation>) => {
    try { await api.patch(`/conversations/${c.id}`, patch); await load(); await refreshConversations(); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const remove = async (c: Conversation) => {
    if (!confirm(`Видалити діалог «${c.title}»?`)) return;
    await api.del(`/conversations/${c.id}`); await load(); await refreshConversations(); toast('Діалог видалено', 'success');
  };
  const exportChat = async (c: Conversation, format: 'md' | 'txt') => {
    const r = await api.get<string>(`/conversations/${c.id}/export?format=${format}`);
    const blob = new Blob([r], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${c.title}.${format}`; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="section-title">{favorites ? 'Обране' : 'Історія діалогів'}</h2><p className="mt-1 text-sm text-muted">Всі ваші розмови збережено та синхронізовано з акаунтом.</p></div>
          <button onClick={() => setShowArchived(!showArchived)} className="btn-ghost flex items-center gap-2"><Archive size={15} /> {showArchived ? 'Активні' : 'Архів'}</button>
        </div>
        <div className="relative mb-5"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-10" placeholder="Пошук у історії…" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <div className="space-y-2">
          {filtered.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
              className="card flex flex-wrap items-center gap-3 p-4">
              <button onClick={() => navigate(`/app/chat/${c.id}`)} className="min-w-0 flex-1 text-left">
                <div className="flex items-center gap-2"><span className="text-base">💬</span><span className="truncate font-medium">{c.title}</span></div>
                <p className="mt-1 truncate text-xs text-muted">{c.lastMessage?.content ?? 'Порожній діалог'} · {new Date(c.updatedAt).toLocaleString('uk-UA')} · {c.mode}</p>
              </button>
              <div className="flex items-center gap-1">
                <button onClick={() => void update(c, { isPinned: !c.isPinned })} title="Закріпити" className={`rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white ${c.isPinned ? 'text-accent' : ''}`}><Pin size={15} /></button>
                <button onClick={() => void update(c, { isFavorite: !c.isFavorite })} title="В обране" className={`rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white ${c.isFavorite ? 'text-amber-400' : ''}`}><Star size={15} /></button>
                <button onClick={() => void update(c, { isArchived: !c.isArchived })} title="Архівувати" className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white"><Archive size={15} /></button>
                <button onClick={() => void exportChat(c, 'md')} title="Експорт Markdown" className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white"><Download size={15} /></button>
                <button onClick={() => void remove(c)} title="Видалити" className="rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15} /></button>
              </div>
            </motion.div>
          ))}
          {!filtered.length && <div className="card p-10 text-center text-muted">Діалогів не знайдено.</div>}
        </div>
      </div>
    </div>
  );
}
