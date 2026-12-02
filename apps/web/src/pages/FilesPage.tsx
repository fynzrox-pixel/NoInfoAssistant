import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FileText, MessageSquare, Search, Trash2, UploadCloud } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { FileItem } from '../types';

export function FilesPage() {
  const { toast } = useStore();
  const [files, setFiles] = useState<FileItem[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<FileItem | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => { try { const r = await api.get<{ files: FileItem[] }>('/files'); setFiles(r.files); } catch (e) { toast((e as Error).message, 'error'); } };
  useEffect(() => { void load(); }, []);

  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    for (const f of Array.from(list)) {
      try { await api.upload('/files/upload', f); toast(`${f.name} завантажено`, 'success'); }
      catch (e) { toast((e as Error).message, 'error'); }
    }
    await load();
  };
  const ask = async () => {
    if (!selected || !question.trim()) return;
    setBusy(true);
    try { const r = await api.post<{ answer: string }>(`/files/${selected.id}/ask`, { question }); setAnswer(r.answer); }
    catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };

  const visible = files.filter(f => !query || f.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6"><h2 className="section-title">Файли та документи</h2><p className="mt-1 text-sm text-muted">PDF, DOCX, XLSX, CSV, JSON, TXT, MD, зображення. Текст витягується автоматично.</p></div>
        <label className="card mb-6 flex cursor-pointer flex-col items-center gap-2 border-dashed p-8 text-center transition hover:border-purple/40 hover:bg-purple/[0.04]">
          <UploadCloud size={30} className="text-accent" />
          <span className="font-medium">Перетягніть файли або натисніть для вибору</span>
          <span className="text-xs text-muted">Максимум 25 МБ на файл · до 5 файлів одночасно</span>
          <input type="file" multiple className="hidden" accept=".pdf,.txt,.docx,.doc,.xlsx,.csv,.json,.xml,.md,.zip,.png,.jpg,.jpeg,.webp" onChange={e => void upload(e.target.files)} />
        </label>
        <div className="relative mb-4"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-10" placeholder="Пошук файлів…" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <div className="grid gap-3 md:grid-cols-[1fr_360px]">
          <div className="space-y-2">
            {visible.map(f => (
              <motion.div key={f.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`card flex items-center gap-3 p-4 ${selected?.id === f.id ? 'border-purple/50' : ''}`}>
                <button onClick={() => { setSelected(f); setAnswer(''); }} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <FileText size={20} className="shrink-0 text-accent" />
                  <div className="min-w-0"><p className="truncate text-sm font-medium">{f.name}</p><p className="text-[11px] text-muted">{(f.size / 1024).toFixed(1)} КБ · {new Date(f.createdAt).toLocaleDateString('uk-UA')} · {f.extractedText ? 'текст видобуто' : 'без тексту'}</p></div>
                </button>
                <button onClick={async () => { await api.del(`/files/${f.id}`); if (selected?.id === f.id) setSelected(null); await load(); toast('Файл видалено', 'success'); }} className="rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15} /></button>
              </motion.div>
            ))}
            {!visible.length && <div className="card p-8 text-center text-muted">Файлів поки немає.</div>}
          </div>
          <div className="card h-fit p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><MessageSquare size={17} className="text-accent" /> Питання до документа</h3>
            {selected ? <p className="mb-3 truncate rounded-lg bg-white/[0.04] px-3 py-2 text-xs text-muted">📄 {selected.name}</p> : <p className="mb-3 text-xs text-muted">Оберіть файл зліва</p>}
            <textarea className="input min-h-[90px] resize-y" placeholder="Наприклад: Які основні висновки цього документа?" value={question} onChange={e => setQuestion(e.target.value)} />
            <button onClick={() => void ask()} disabled={busy || !selected} className="btn-primary mt-3 w-full py-2.5 text-sm">{busy ? 'Аналізую…' : 'Запитати AI'}</button>
            {answer && <div className="markdown mt-4 max-h-80 overflow-y-auto border-t border-white/[0.07] pt-4 text-sm">{answer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
