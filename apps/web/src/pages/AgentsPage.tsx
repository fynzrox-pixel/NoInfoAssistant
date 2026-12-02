import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Send, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { Agent } from '../types';

export function AgentsPage() {
  const { toast, models } = useStore();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [active, setActive] = useState<Agent | null>(null);
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', systemPrompt: '' });
  const [creating, setCreating] = useState(false);

  const load = async () => { try { const r = await api.get<{ agents: Agent[] }>('/agents'); setAgents(r.agents); } catch (e) { toast((e as Error).message, 'error'); } };
  useEffect(() => { void load(); }, []);
  const create = async () => {
    try { await api.post('/agents', form); setForm({ name: '', description: '', systemPrompt: '' }); setCreating(false); await load(); toast('Агента створено', 'success'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const chat = async () => {
    if (!active || !message.trim()) return;
    setBusy(true); setReply('');
    try { const r = await api.post<{ reply: string }>(`/agents/${active.id}/chat`, { message, modelId: localStorage.getItem('noinfo_preferred_model') ?? undefined }); setReply(r.reply); setMessage(''); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-end justify-between"><div><h2 className="section-title">AI Агенти</h2><p className="mt-1 text-sm text-muted">Створюйте спеціалізованих помічників з власними інструкціями.</p></div>
          <button onClick={() => setCreating(!creating)} className="btn-primary flex items-center gap-2"><Plus size={16} /> Створити агента</button></div>
        {creating && <div className="card mb-5 space-y-3 p-5">
          <input className="input" placeholder="Назва" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <input className="input" placeholder="Опис" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          <textarea className="input min-h-[100px] resize-y" placeholder="Системна інструкція: ким є агент, як відповідає, які правила дотримується" value={form.systemPrompt} onChange={e => setForm({ ...form, systemPrompt: e.target.value })} />
          <button onClick={() => void create()} className="btn-primary">Зберегти</button>
        </div>}
        <div className="grid gap-4 md:grid-cols-[320px_1fr]">
          <div className="grid h-fit gap-2 sm:grid-cols-2 md:grid-cols-1">
            {agents.map(a => (
              <motion.button key={a.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => { setActive(a); setReply(''); }}
                className={`card flex items-center gap-3 p-3 text-left ${active?.id === a.id ? 'border-purple/60 bg-purple/10' : ''}`}>
                <span className="text-2xl">{a.avatar}</span>
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{a.name}</div><div className="truncate text-[11px] text-muted">{a.description ?? 'Без опису'}</div></div>
                <span onClick={async e => { e.stopPropagation(); await api.del(`/agents/${a.id}`); if (active?.id === a.id) setActive(null); await load(); }} className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-400"><Trash2 size={14} /></span>
              </motion.button>
            ))}
          </div>
          <div className="card min-h-[400px] p-6">
            {active ? <>
              <h3 className="text-lg font-semibold">{active.avatar} {active.name}</h3><p className="mt-1 text-xs text-muted">{active.description}</p>
              <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-muted">📋 {active.systemPrompt.slice(0, 300)}</div>
              <textarea className="input mt-5 min-h-[90px] resize-y" placeholder={`Напишіть повідомлення для ${active.name}…`} value={message} onChange={e => setMessage(e.target.value)} />
              <button onClick={() => void chat()} disabled={busy} className="btn-primary mt-3 flex items-center gap-2"><Send size={15} /> {busy ? 'Думає…' : 'Надіслати'}</button>
              {models.length > 0 && <select className="input mt-3 text-xs" onChange={e => setActive({ ...active, modelId: e.target.value })}><option value="">Модель агента: за замовчуванням</option>{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select>}
              {reply && <div className="markdown mt-5 border-t border-white/[0.07] pt-5">{reply}</div>}
            </> : <div className="flex h-full flex-col items-center justify-center text-center"><span className="mb-3 text-4xl">🤖</span><p className="font-medium">Оберіть агента</p><p className="mt-1 text-sm text-muted">Стандартні агенти створюються автоматично при першому відкритті.</p></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
