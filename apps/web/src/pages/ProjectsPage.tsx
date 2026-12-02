import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FolderKanban, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { Project } from '../types';

export function ProjectsPage() {
  const { toast } = useStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [form, setForm] = useState({ name: '', description: '', instructions: '' });
  const [showForm, setShowForm] = useState(false);

  const load = async () => { try { const r = await api.get<{ projects: Project[] }>('/projects'); setProjects(r.projects); } catch (e) { toast((e as Error).message, 'error'); } };
  useEffect(() => { void load(); }, []);
  const create = async () => {
    if (!form.name.trim()) return;
    try { await api.post('/projects', form); setForm({ name: '', description: '', instructions: '' }); setShowForm(false); await load(); toast('Проєкт створено', 'success'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div><h2 className="section-title">Проєкти</h2><p className="mt-1 text-sm text-muted">Окрема пам'ять, файли та інструкції для кожного проєкту.</p></div>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2"><Plus size={16} /> Новий проєкт</button>
        </div>
        {showForm && (
          <div className="card mb-6 space-y-3 p-5">
            <input className="input" placeholder="Назва проєкту" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            <textarea className="input min-h-[70px] resize-y" placeholder="Опис" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            <textarea className="input min-h-[90px] resize-y" placeholder="Інструкції для AI (наприклад: відповідай англійською, використовуй TypeScript)" value={form.instructions} onChange={e => setForm({ ...form, instructions: e.target.value })} />
            <button onClick={() => void create()} className="btn-primary">Створити</button>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map(p => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card card-hover p-5">
              <div className="flex items-start gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl text-xl" style={{ background: `${p.color}22` }}><FolderKanban size={20} color={p.color} /></div>
                <div className="min-w-0 flex-1"><h3 className="truncate font-semibold">{p.name}</h3><p className="mt-1 line-clamp-2 text-xs text-muted">{p.description || 'Без опису'}</p></div>
                <button onClick={async () => { await api.del(`/projects/${p.id}`); await load(); toast('Проєкт видалено', 'success'); }} className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15} /></button>
              </div>
              {p.instructions && <p className="mt-3 rounded-lg bg-white/[0.03] p-2.5 text-[11px] text-muted">📌 {p.instructions.slice(0, 120)}</p>}
              <p className="mt-4 text-[11px] text-muted/60">Оновлено {new Date(p.updatedAt).toLocaleDateString('uk-UA')}</p>
            </motion.div>
          ))}
          {!projects.length && <div className="card col-span-full p-10 text-center text-muted">Проєктів поки немає. Створіть перший.</div>}
        </div>
      </div>
    </div>
  );
}
