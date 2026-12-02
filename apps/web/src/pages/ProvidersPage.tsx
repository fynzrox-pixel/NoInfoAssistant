import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, KeyRound, Plus, RefreshCw, Server, Trash2, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { Provider } from '../types';

const TYPES = [
  { id: 'openai', label: 'OpenAI', hint: 'https://api.openai.com/v1' },
  { id: 'anthropic', label: 'Anthropic', hint: 'https://api.anthropic.com/v1' },
  { id: 'gemini', label: 'Google Gemini', hint: 'https://generativelanguage.googleapis.com/v1beta' },
  { id: 'openrouter', label: 'OpenRouter', hint: 'https://openrouter.ai/api/v1' },
  { id: 'ollama', label: 'Ollama (локально)', hint: 'http://127.0.0.1:11434' },
  { id: 'custom', label: 'Власний API', hint: 'OpenAI-сумісний endpoint' },
] as const;

export function ProvidersPage() {
  const { toast, refreshModels, models } = useStore();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [type, setType] = useState<string>('openai');
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);

  const load = async () => { try { const r = await api.get<{ providers: Provider[] }>('/providers'); setProviders(r.providers); } catch (e) { toast((e as Error).message, 'error'); } };
  useEffect(() => { void load(); }, []);

  const add = async () => {
    try {
      await api.post('/providers', { type, name: name || TYPES.find(t => t.id === type)?.label || type, baseUrl: baseUrl || undefined, apiKey: apiKey || undefined, isDefault: !providers.length });
      setShowForm(false); setName(''); setBaseUrl(''); setApiKey(''); toast('Провайдера додано. Натисніть «Перевірити» для отримання моделей.', 'success');
      await load(); await refreshModels();
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const test = async (id: string) => {
    setTesting(id);
    try { const r = await api.post<{ models: string[] }>(`/providers/${id}/test`, {}); toast(`З\'єднання OK. Моделей: ${r.models.length}`, 'success'); await load(); await refreshModels(); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setTesting(null); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="section-title">Моделі та провайдери</h2>
            <p className="mt-1 text-sm text-muted">Підключіть реальні AI API. Ключі зберігаються в зашифрованому вигляді на сервері.</p>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2"><Plus size={16} /> Додати провайдера</button>
        </div>

        {showForm && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="card mb-6 p-5">
            <h3 className="mb-4 font-semibold">Новий AI-провайдер</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Тип API</label><select className="input" value={type} onChange={e => { setType(e.target.value); setBaseUrl(''); }}>{TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div>
              <div><label className="label">Назва</label><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Мої моделі" /></div>
              <div className="sm:col-span-2"><label className="label">Base URL (необов'язково)</label><input className="input" value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder={TYPES.find(t => t.id === type)?.hint} /></div>
              <div className="sm:col-span-2"><label className="label">API-ключ</label><input className="input" type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder={type === 'ollama' ? 'Не потрібен' : 'sk-…'} /></div>
            </div>
            <div className="mt-5 flex gap-2"><button onClick={() => void add()} className="btn-primary">Зберегти</button><button onClick={() => setShowForm(false)} className="btn-ghost">Скасувати</button></div>
          </motion.div>
        )}

        {!providers.length && (
          <div className="card mb-6 border-dashed p-8 text-center">
            <Server size={32} className="mx-auto mb-3 text-muted" />
            <p className="font-semibold">AI-провайдерів ще не додано</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">Без API-ключа AI не працює. Додайте OpenAI / Anthropic / Gemini / OpenRouter або запустіть Ollama локально. Ключі з .env теж приймаються — перевірте розділ «Доступні з оточення».</p>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {providers.map(p => (
            <motion.div key={p.id} layout className="card p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple/15 text-accent"><Zap size={19} /></div>
                <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h3 className="truncate font-semibold">{p.name}</h3>{p.isDefault && <span className="rounded-full bg-purple/20 px-2 py-0.5 text-[10px] text-accent">за замовчуванням</span>}</div><p className="text-xs text-muted">{p.type} · {p.models.length} моделей</p></div>
                <button onClick={async () => { await api.del(`/providers/${p.id}`); await load(); await refreshModels(); toast('Провайдера видалено', 'success'); }} className="rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15} /></button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                <span className={`flex items-center gap-1 rounded-full px-2 py-1 ${p.enabled ? 'bg-emerald-500/10 text-emerald-400' : 'bg-white/5'}`}><Check size={11} /> {p.enabled ? 'Увімкнено' : 'Вимкнено'}</span>
                <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1"><KeyRound size={11} /> {p.hasApiKey ? 'Ключ є' : 'Без ключа'}</span>
                {p.lastError && <span className="text-red-400">{p.lastError.slice(0, 50)}</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {p.models.slice(0, 6).map(m => <span key={m} className="rounded-md bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-muted">{m}</span>)}
              </div>
              <button onClick={() => void test(p.id)} disabled={testing === p.id} className="btn-ghost mt-4 flex w-full items-center justify-center gap-2 py-2 text-xs">
                <RefreshCw size={13} className={testing === p.id ? 'animate-spin' : ''} /> {testing === p.id ? 'Перевірка…' : 'Перевірити з\'єднання та оновити моделі'}
              </button>
            </motion.div>
          ))}
        </div>

        <div className="card mt-6 p-5">
          <h3 className="mb-2 font-semibold">Доступні моделі для чату</h3>
          {models.length ? <div className="flex flex-wrap gap-2">{models.map(m => <span key={m.id} className="rounded-lg border border-purple/20 bg-purple/[0.07] px-2.5 py-1.5 text-xs text-accent">{m.label}</span>)}</div>
            : <p className="text-sm text-muted">Моделі з'являться після налаштування провайдера.</p>}
        </div>
      </div>
    </div>
  );
}
