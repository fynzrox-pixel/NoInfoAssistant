import { useEffect, useState } from 'react';
import { ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { ToolDef } from '../types';

export function ToolsPage() {
  const { toast, models } = useStore();
  const [tools, setTools] = useState<ToolDef[]>([]);
  const [active, setActive] = useState<ToolDef | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get<{ tools: ToolDef[] }>('/tools').then(r => setTools(r.tools)).catch(e => toast((e as Error).message, 'error')); }, []);
  const run = async () => {
    if (!active) return;
    setBusy(true); setResult('');
    try {
      const r = await api.post<{ result: string }>(`/tools/${active.id}/run`, { ...values, modelId: localStorage.getItem('noinfo_preferred_model') ?? undefined });
      setResult(r.result);
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6"><h2 className="section-title">AI Інструменти</h2><p className="mt-1 text-sm text-muted">12 готових інструментів, що працюють через підключену AI-модель.</p></div>
        <div className="grid gap-4 md:grid-cols-[300px_1fr]">
          <div className="grid h-fit gap-2 sm:grid-cols-2 md:grid-cols-1">
            {tools.map(t => (
              <button key={t.id} onClick={() => { setActive(t); setValues({}); setResult(''); }}
                className={`card flex items-center gap-3 p-3 text-left ${active?.id === t.id ? 'border-purple/60 bg-purple/10' : ''}`}>
                <span className="text-xl">{t.icon}</span>
                <div className="min-w-0"><div className="truncate text-sm font-medium">{t.name}</div><div className="truncate text-[11px] text-muted">{t.description}</div></div>
              </button>
            ))}
          </div>
          <div className="card min-h-[420px] p-6">
            {active ? (
              <>
                <div className="mb-5 flex items-center gap-3"><span className="text-2xl">{active.icon}</span><div><h3 className="font-semibold">{active.name}</h3><p className="text-xs text-muted">{active.description}</p></div></div>
                <div className="space-y-4">
                  {active.fields.map(f => (
                    <div key={f.key}><label className="label">{f.label}</label>
                      {f.type === 'textarea'
                        ? <textarea className="input min-h-[110px] resize-y" placeholder={f.placeholder} value={values[f.key] ?? ''} onChange={e => setValues({ ...values, [f.key]: e.target.value })} />
                        : <input className="input" placeholder={f.placeholder} value={values[f.key] ?? ''} onChange={e => setValues({ ...values, [f.key]: e.target.value })} />}
                    </div>
                  ))}
                  {models.length > 0 && <div><label className="label">Модель</label><select className="input" onChange={e => setValues(v => ({ ...v, modelId: e.target.value }))}><option value="">За замовчуванням</option>{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></div>}
                </div>
                <button onClick={() => void run()} disabled={busy} className="btn-primary mt-5 flex items-center gap-2">{busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {busy ? 'Обробка…' : 'Запустити'} <ArrowRight size={15} /></button>
                {result && <div className="markdown mt-6 border-t border-white/[0.07] pt-5">{result}</div>}
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center"><Sparkles size={32} className="mb-3 text-accent" /><p className="font-medium">Оберіть інструмент зліва</p><p className="mt-1 text-sm text-muted">Кожен інструмент використовує реальний AI API.</p></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
