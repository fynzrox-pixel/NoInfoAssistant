import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Ban, Check, Database, Lock, Server, Shield, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';

type Tab = 'dashboard' | 'users' | 'providers' | 'system' | 'security';
const TABS: Array<{ id: Tab; label: string; icon: typeof Users }> = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'users', label: 'Користувачі', icon: Users },
  { id: 'providers', label: 'AI Провайдери', icon: Server },
  { id: 'system', label: 'Система', icon: Database },
  { id: 'security', label: 'Безпека', icon: Shield },
];

export function AdminPage() {
  const { toast } = useStore();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [data, setData] = useState<Record<string, unknown>>({});
  const [search, setSearch] = useState('');

  const load = async () => {
    const paths: Record<Tab, string> = {
      dashboard: '/admin/dashboard', users: `/admin/users?search=${encodeURIComponent(search)}`,
      providers: '/admin/providers', system: '/admin/system', security: '/admin/sessions',
    };
    try { const r = await api.get<Record<string, unknown>>(paths[tab]); setData(r); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  useEffect(() => { void load(); }, [tab, search]);

  const changeUser = async (id: string, patch: object) => {
    try { await api.patch(`/admin/users/${id}`, patch); await load(); toast('Оновлено', 'success'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-center gap-2"><Lock size={22} className="text-accent" /><div><h2 className="section-title">Адміністративна панель</h2><p className="text-sm text-muted">Доступ тільки для ролі ADMIN. Усі перевірки виконуються сервером.</p></div></div>
        <div className="mb-5 flex flex-wrap gap-2">{TABS.map(t => <button key={t.id} onClick={() => setTab(t.id)} className={`btn-ghost !text-xs ${tab === t.id ? '!border-purple/50 !text-accent' : ''}`}><t.icon size={14} className="mr-1 inline" />{t.label}</button>)}</div>

        {tab === 'dashboard' && <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries((data.stats ?? {}) as Record<string, number>).map(([k, v]) => (
              <motion.div key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-5"><p className="text-3xl font-bold gradient-text">{v}</p><p className="mt-1 text-xs text-muted">{{ users: 'Користувачів', activeUsers: 'Активних сесій', conversations: 'Діалогів', messages: 'Повідомлень', requests: 'Запитів AI', errors: 'Помилок API' }[k] ?? k}</p></motion.div>
            ))}
          </div>
          <div className="card mt-5 p-5"><h3 className="mb-3 font-semibold">Використання моделей</h3><pre className="overflow-x-auto text-xs text-muted">{JSON.stringify(data.modelUsage ?? [], null, 2)}</pre></div>
        </>}

        {tab === 'users' && <>
          <input className="input mb-4" placeholder="Пошук за email або ім'ям…" value={search} onChange={e => setSearch(e.target.value)} />
          <div className="card overflow-hidden">
            <table className="w-full text-left text-sm"><thead className="bg-white/[0.04] text-xs text-muted"><tr><th className="p-3">Користувач</th><th className="p-3">Роль</th><th className="p-3">План</th><th className="p-3">Статус</th><th className="p-3">Дії</th></tr></thead>
              <tbody>{((data.users ?? []) as Array<{ id: string; name: string; email: string; role: string; plan: string; isBanned: boolean }>).map(u => (
                <tr key={u.id} className="border-t border-white/[0.05]"><td className="p-3"><p className="font-medium">{u.name}</p><p className="text-[11px] text-muted">{u.email}</p></td><td className="p-3">{u.role}</td><td className="p-3">{u.plan}</td>
                  <td className="p-3"><span className={u.isBanned ? 'text-red-400' : 'text-emerald-400'}>{u.isBanned ? 'Заблоковано' : 'Активний'}</span></td>
                  <td className="p-3"><div className="flex gap-1">
                    <button title="Зробити адміном" onClick={() => void changeUser(u.id, { role: u.role === 'ADMIN' ? 'USER' : 'ADMIN' })} className="rounded p-1.5 text-muted hover:bg-white/10 hover:text-white"><Shield size={14} /></button>
                    <button title="Змінити план" onClick={() => void changeUser(u.id, { plan: u.plan === 'FREE' ? 'PRO' : u.plan === 'PRO' ? 'ULTIMATE' : 'FREE' })} className="rounded p-1.5 text-muted hover:bg-white/10 hover:text-white"><Check size={14} /></button>
                    <button title="Блокування" onClick={() => void changeUser(u.id, { isBanned: !u.isBanned })} className="rounded p-1.5 text-muted hover:bg-red-500/10 hover:text-red-400"><Ban size={14} /></button>
                  </div></td></tr>))}</tbody></table>
          </div>
        </>}

        {tab === 'providers' && <div className="card p-5"><h3 className="mb-3 font-semibold">Підключені провайдери</h3><pre className="overflow-x-auto text-xs text-muted">{JSON.stringify(data.providers ?? [], null, 2)}</pre></div>}
        {tab === 'system' && <div className="card p-5"><h3 className="mb-3 font-semibold">Системна інформація</h3><pre className="overflow-x-auto text-xs text-muted">{JSON.stringify(data, null, 2)}</pre></div>}
        {tab === 'security' && <div className="card p-5"><h3 className="mb-3 font-semibold">Активні сесії</h3><pre className="overflow-x-auto text-xs text-muted">{JSON.stringify(data.sessions ?? [], null, 2)}</pre></div>}
      </div>
    </div>
  );
}
