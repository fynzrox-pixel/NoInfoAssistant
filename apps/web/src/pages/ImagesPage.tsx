import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ImagePlus, Loader2, ScanEye, Settings2 } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';

interface HistoryItem { id: string; prompt: string; provider: string; status: string; createdAt: string; images: string[] }

export function ImagesPage() {
  const { toast, models } = useStore();
  const [tab, setTab] = useState<'generate' | 'analyze'>('generate');
  const [status, setStatus] = useState<{ configured: boolean; provider: string; message?: string } | null>(null);
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('1024x1024');
  const [quality, setQuality] = useState('standard');
  const [count, setCount] = useState(1);
  const [images, setImages] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [question, setQuestion] = useState('Опиши зображення та розпізнай текст, якщо є.');
  const [analysis, setAnalysis] = useState('');

  const load = async () => {
    try {
      const [s, h] = await Promise.all([
        api.get<{ configured: boolean; provider: string; message?: string }>('/images/status'),
        api.get<{ history: HistoryItem[] }>('/images/history'),
      ]);
      setStatus(s); setHistory(h.history);
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  useEffect(() => { void load(); }, []);

  const generate = async () => {
    if (!prompt.trim()) return;
    setBusy(true); setImages([]);
    try {
      const r = await api.post<{ images: string[] }>('/images/generate', { prompt, size, quality, count });
      setImages(r.images); await load(); toast('Зображення згенеровано', 'success');
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };

  const analyze = async () => {
    if (!file) { toast('Оберіть зображення', 'error'); return; }
    setBusy(true); setAnalysis('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const r = await api.post<{ analysis: string }>('/images/analyze', { imageBase64: base64, mimeType: file.type, question, modelId: localStorage.getItem('noinfo_preferred_model') ?? undefined });
      setAnalysis(r.analysis);
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6"><h2 className="section-title">Image Studio</h2><p className="mt-1 text-sm text-muted">Генерація та аналіз зображень через реальні AI-моделі.</p></div>
        <div className="mb-5 flex gap-2">
          <button onClick={() => setTab('generate')} className={`btn-ghost ${tab === 'generate' ? '!border-purple/50 !text-accent' : ''}`}><ImagePlus size={15} className="mr-1 inline" /> Генерація</button>
          <button onClick={() => setTab('analyze')} className={`btn-ghost ${tab === 'analyze' ? '!border-purple/50 !text-accent' : ''}`}><ScanEye size={15} className="mr-1 inline" /> Аналіз</button>
        </div>

        {tab === 'generate' ? (
          <>
            {!status?.configured && (
              <div className="card mb-5 border-amber-500/25 bg-amber-500/[0.05] p-4 text-sm text-amber-200/90">
                ⚠️ {status?.message ?? 'Перевірка статусу…'} Для реальної генерації додайте IMAGE_PROVIDER=openai та IMAGE_API_KEY у .env сервера. Штучні зображення не створюються.
              </div>
            )}
            <div className="card p-5">
              <label className="label">Опис зображення (промт)</label>
              <textarea className="input min-h-[110px] resize-y" placeholder="Наприклад: futuristic AI assistant logo, purple and blue neon, dark background, minimalist…" value={prompt} onChange={e => setPrompt(e.target.value)} />
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div><label className="label">Співвідношення</label><select className="input" value={size} onChange={e => setSize(e.target.value)}>{['1024x1024', '1536x1024', '1024x1536', '1792x1024'].map(s => <option key={s}>{s}</option>)}</select></div>
                <div><label className="label">Якість</label><select className="input" value={quality} onChange={e => setQuality(e.target.value)}>{['standard', 'hd'].map(q => <option key={q}>{q}</option>)}</select></div>
                <div><label className="label">Кількість</label><select className="input" value={count} onChange={e => setCount(Number(e.target.value))}>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}</option>)}</select></div>
              </div>
              <button onClick={() => void generate()} disabled={busy || !prompt.trim()} className="btn-primary mt-5 flex items-center gap-2">{busy ? <Loader2 size={16} className="animate-spin" /> : <Settings2 size={16} />} {busy ? 'Генерую…' : 'Згенерувати'}</button>
              {images.length > 0 && <div className="mt-5 grid gap-3 sm:grid-cols-2">{images.map((src, i) => <img key={i} src={src.startsWith('/') ? `http://localhost:3001${src}` : src} alt={`Генерація ${i + 1}`} className="w-full rounded-xl border border-white/10" />)}</div>}
            </div>
            {history.length > 0 && <div className="mt-6"><h3 className="mb-3 font-semibold">Історія генерацій</h3><div className="space-y-2">{history.map(h => (
              <div key={h.id} className="card flex items-center gap-3 p-3"><span className="text-lg">🖼️</span><div className="min-w-0 flex-1"><p className="truncate text-sm">{h.prompt}</p><p className="text-[11px] text-muted">{h.provider} · {new Date(h.createdAt).toLocaleString('uk-UA')}</p></div>
                {h.images[0] && <img src={h.images[0].startsWith('/') ? `http://localhost:3001${h.images[0]}` : h.images[0]} className="h-12 w-12 rounded-lg object-cover" alt="thumb" />}
              </div>))}</div></div>}
          </>
        ) : (
          <div className="card p-5">
            <label className="card cursor-pointer flex flex-col items-center gap-2 border-dashed p-6">
              <ImagePlus size={26} className="text-accent" /><span className="text-sm">{file ? file.name : 'Оберіть зображення для аналізу'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={e => setFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="label mt-4">Питання до зображення</label>
            <input className="input" value={question} onChange={e => setQuestion(e.target.value)} />
            {models.length > 0 && <select className="input mt-3 text-xs" onChange={e => localStorage.setItem('noinfo_preferred_model', e.target.value)}><option value="">Модель з підтримкою vision</option>{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select>}
            <button onClick={() => void analyze()} disabled={busy} className="btn-primary mt-4 flex items-center gap-2">{busy ? <Loader2 size={16} className="animate-spin" /> : <ScanEye size={16} />} Аналізувати</button>
            {analysis && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="markdown mt-5 border-t border-white/[0.07] pt-5">{analysis}</motion.div>}
          </div>
        )}
      </div>
    </div>
  );
}
