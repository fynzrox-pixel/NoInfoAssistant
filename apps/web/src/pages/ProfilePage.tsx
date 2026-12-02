import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Laptop, LogOut, Shield } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { User } from '../types';

export function ProfilePage() {
  const { toast, logout } = useStore();
  const [profile, setProfile] = useState<{ user: User | null; stats?: Record<string, number> }>({ user: null, stats: {} });
  const [sessions, setSessions] = useState<Array<{ id: string; userAgent?: string; ip?: string; createdAt: string }>>([]);
  const [name, setName] = useState('');

  const load = async () => {
    try {
      const [p, s] = await Promise.all([api.get<{ user: User; stats: Record<string, number> }>('/users/me'), api.get<{ sessions: typeof sessions }>('/settings/sessions')]);
      setProfile(p); setName(p.user.name); setSessions(s.sessions);
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  useEffect(() => { void load(); }, []);

  const save = async () => {
    try { await api.patch('/users/me', { name }); await load(); toast('Профіль оновлено', 'success'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-4xl">
        <h2 className="section-title mb-6">Профіль</h2>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-purple to-blue text-2xl font-bold shadow-glow">{profile.user?.name?.[0]?.toUpperCase() ?? 'N'}</div>
            <div className="min-w-0 flex-1"><h3 className="text-xl font-semibold">{profile.user?.name}</h3><p className="text-sm text-muted">{profile.user?.email}</p><div className="mt-1 flex flex-wrap gap-2"><span className="rounded-full bg-purple/15 px-2 py-0.5 text-[11px] text-accent">{profile.user?.plan}</span>{profile.user?.role === 'ADMIN' && <span className="flex items-center gap-1 rounded-full bg-blue/15 px-2 py-0.5 text-[11px] text-blue"><Shield size={11} /> ADMIN</span>}<span className="text-[11px] text-muted">{profile.user?.emailVerified ? '✓ Email підтверджено' : 'Email не підтверджено'}</span></div></div>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {Object.entries(profile.stats ?? {}).map(([k, v]) => <div key={k} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"><p className="text-2xl font-bold">{v}</p><p className="text-[11px] text-muted">{k === 'conversations' ? 'Діалогів' : k === 'files' ? 'Файлів' : 'Записів пам\'яті'}</p></div>)}
          </div>
          <div className="mt-6 flex gap-2"><input className="input max-w-sm" value={name} onChange={e => setName(e.target.value)} /><button onClick={() => void save()} className="btn-primary">Зберегти ім'я</button></div>
        </motion.div>
        <div className="card mt-5 p-6">
          <h3 className="mb-4 flex items-center gap-2 font-semibold"><Laptop size={17} className="text-accent" /> Активні сесії</h3>
          <div className="space-y-2">{sessions.map(s => <div key={s.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] p-3"><Laptop size={15} className="text-muted" /><div className="min-w-0 flex-1"><p className="truncate text-sm">{s.userAgent ?? 'Невідомий пристрій'}</p><p className="text-[11px] text-muted">{s.ip ?? '—'} · {new Date(s.createdAt).toLocaleString('uk-UA')}</p></div>
            <button onClick={async () => { await api.del(`/settings/sessions/${s.id}`); await load(); toast('Сесію завершено', 'success'); }} className="text-xs text-red-400 hover:underline">Завершити</button></div>)}</div>
        </div>
        <button onClick={() => void logout()} className="btn-ghost mt-5 flex items-center gap-2 !text-red-400"><LogOut size={15} /> Вийти з акаунта</button>
      </div>
    </div>
  );
}
