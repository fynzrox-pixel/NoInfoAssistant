import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Globe, Loader2, Search } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { SearchResult } from '../types';

export function SearchPage() {
  const { toast } = useStore();
  const [status, setStatus] = useState<{ configured: boolean; provider: string } | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get<{ configured: boolean; provider: string }>('/search/status').then(setStatus).catch(() => setStatus({ configured: false, provider: 'none' })); }, []);
  const search = async () => {
    if (!query.trim()) return;
    setBusy(true); setResults([]); setSummary('');
    try {
      const r = await api.post<{ results: SearchResult[]; summary?: string }>('/search/web', { query, summarize: true });
      setResults(r.results); setSummary(r.summary ?? '');
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6"><h2 className="section-title">Web Search</h2><p className="mt-1 text-sm text-muted">Актуальні результати з реальних пошукових API та AI-звіт із посиланнями.</p></div>
        {!status?.configured && <div className="card mb-5 border-amber-500/25 bg-amber-500/[0.05] p-4 text-sm text-amber-200/90">⚠️ Пошук не налаштовано. Вкажіть SEARCH_PROVIDER (brave / tavily / serper) і SEARCH_API_KEY у .env. Фальшиві джерела не створюються.</div>}
        <div className="card flex gap-2 p-2">
          <Search size={18} className="ml-2 mt-3 shrink-0 text-muted" />
          <input className="flex-1 bg-transparent px-2 py-2.5 outline-none placeholder:text-muted/50" placeholder="Введіть пошуковий запит…" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void search(); }} />
          <button onClick={() => void search()} disabled={busy} className="btn-primary flex items-center gap-2">{busy ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />} Пошук</button>
        </div>
        {summary && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="markdown card mt-5 p-5">{summary}</motion.div>}
        {results.length > 0 && <div className="mt-5 space-y-2">{results.map((r, i) => (
          <motion.a key={i} href={r.url} target="_blank" rel="noopener noreferrer" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card flex gap-3 p-4 hover:border-purple/40">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-purple/15 text-[11px] text-accent">{i + 1}</span>
            <div className="min-w-0 flex-1"><p className="flex items-center gap-2 text-sm font-medium">{r.title} <ExternalLink size={12} className="text-muted" /></p><p className="mt-1 line-clamp-2 text-xs text-muted">{r.snippet}</p><p className="mt-1 text-[10px] text-muted/60">{r.source}{r.published ? ` · ${r.published}` : ''} · {new URL(r.url).hostname}</p></div>
          </motion.a>))}</div>}
      </div>
    </div>
  );
}
