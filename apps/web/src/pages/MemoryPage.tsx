import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { MemoryItem } from '../types';

const SCOPES = [
  { id: 'user', label: 'Долгосрочна пам\'ять', icon: '🧠' },
  { id: 'fact', label: 'Збережені факти', icon: '📌' },
  { id: 'instruction', label: 'Інструкції користувача', icon: '📋' },
  { id: 'project', label: 'Пам\'ять проєктів', icon: '📁' },
];

export function MemoryPage() {
  const { toast, settings, refreshSettings } = useStore();
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [scope, setScope] = useState('user');
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');

  const load = async () => { try { const r = await api.get<{ memories: MemoryItem[] }>(`/memory?scope=${scope}`); setItems(r.memories); } catch (e) { toast((e as Error).message, 'error'); } };
  useEffect(() => { void load(); }, [scope]);
  const add = async () => {
    try { await api.post('/memory', { scope, key, value }); setKey(''); setValue(''); await load(); toast('Запис збережено', 'success'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const toggleMemory = async () => {
    await api.patch('/settings', { memoryEnabled: !settings?.memoryEnabled }); await refreshSettings();
    toast(settings?.memoryEnabled ? 'Пам\'ять вимкнено' : 'Пам\'ять увімкнено', 'success');
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="section-title">AI Memory</h2><p className="mt-1 text-sm text-muted">Пам'ять використовується у всіх діалогах. Чутливі дані зберігайте лише за бажанням.</p></div>
          <button onClick={() => void toggleMemory()} className={`btn-ghost ${settings?.memoryEnabled ? '!text-emerald-400' : '!text-red-400'}`}><Brain size={15} className="mr-1 inline" /> Пам'ять: {settings?.memoryEnabled ? 'УВІМКНЕНО' : 'ВИМКНЕНО'}</button>
        </div>
        <div className="mb-5 flex flex-wrap gap-2">{SCOPES.map(s => <button key={s.id} onClick={() => setScope(s.id)} className={`btn-ghost !py-1.5 !text-xs ${scope === s.id ? '!border-purple/50 !text-accent' : ''}`}>{s.icon} {s.label}</button>)}</div>
        <div className="card mb-5 p-5">
          <div className="grid gap-3 sm:grid-cols-[200px_1fr]"><input className="input" placeholder="Ключ (напр., Мова спілкування)" value={key} onChange={e => setKey(e.target.value)} /><input className="input" placeholder="Значення (напр., Відповідай українською)" value={value} onChange={e => setValue(e.target.value)} /></div>
          <button onClick={() => void add()} disabled={!key.trim() || !value.trim()} className="btn-primary mt-3 flex items-center gap-2"><Plus size={15} /> Зберегти</button>
        </div>
        <div className="space-y-2">
          {items.map(m => (
            <motion.div key={m.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card flex items-start gap-3 p-4">
              <span className="text-lg">{SCOPES.find(s => s.id === m.scope)?.icon ?? '📝'}</span>
              <div className="min-w-0 flex-1"><p className="text-sm font-medium">{m.key}</p><p className="mt-1 whitespace-pre-wrap text-xs text-muted">{m.value}</p><p className="mt-1 text-[10px] text-muted/50">{m.scope} · {new Date(m.updatedAt).toLocaleDateString('uk-UA')}</p></div>
              <button onClick={async () => { await api.del(`/memory/${m.id}`); await load(); toast('Видалено', 'success'); }} className="rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15} /></button>
            </motion.div>
          ))}
          {!items.length && <div className="card p-10 text-center text-muted">У цій категорії поки порожньо.</div>}
        </div>
      </div>
    </div>
  );
}
