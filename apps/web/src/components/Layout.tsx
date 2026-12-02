import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCircle2, Info, Menu, XCircle } from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useStore } from '../store';
import { clsx } from 'clsx';

function Toasts() {
  const { toasts, removeToast } = useStore();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div key={t.id} layout initial={{ opacity: 0, x: 40, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 bg-card/95 p-3.5 shadow-xl backdrop-blur-xl">
            {t.kind === 'error' ? <XCircle size={18} className="mt-0.5 shrink-0 text-red-400" />
              : t.kind === 'success' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-400" />
                : <Info size={18} className="mt-0.5 shrink-0 text-accent" />}
            <p className="flex-1 text-sm leading-snug">{t.text}</p>
            <button onClick={() => removeToast(t.id)} className="text-muted hover:text-white"><span className="text-lg leading-none">×</span></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

const TITLES: Record<string, string> = {
  new: 'Головна', search: 'Пошук', history: 'Історія', favorites: 'Обране', images: 'Image Studio',
  files: 'Файли', projects: 'Проєкти', tools: 'AI Інструменти', agents: 'AI Агенти', memory: 'Пам\'ять',
  settings: 'Налаштування', profile: 'Профіль', subscriptions: 'Плани та ліміти', admin: 'Адміністрування', models: 'Моделі та провайдери',
};

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setSidebarOpen, unread, models, current, settings } = useStore();
  const segment = location.pathname.split('/')[2] ?? 'new';
  const title = location.pathname.startsWith('/app/chat/') ? (current?.title ?? 'Діалог') : (TITLES[segment] ?? 'NoInfoAssistant');

  return (
    <div className="flex h-screen w-full overflow-hidden bg-bg text-white">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-white/[0.06] bg-bg/60 px-4 backdrop-blur-xl sm:px-6">
          <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white md:hidden"><Menu size={20} /></button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">{title}</h1>
            <p className="hidden text-[11px] text-muted sm:block">NoInfoTeam · {settings?.language === 'uk' ? 'Українська' : settings?.language}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <select
              value={current?.modelId ?? settings?.defaultModelId ?? ''}
              onChange={e => { localStorage.setItem('noinfo_preferred_model', e.target.value); useStore.setState(s => ({ current: s.current ? { ...s.current, modelId: e.target.value || null } : null })); }}
              className="max-w-[190px] rounded-lg border border-white/[0.08] bg-card px-2.5 py-2 text-xs text-muted outline-none transition hover:border-purple/40 focus:border-purple/50"
              title="Модель у чаті">
              <option value="">Автоматично</option>
              {models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <button onClick={() => navigate('/app/search')} className={clsx('hidden rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-white sm:block')} title="Пошук"><Bell size={18} /></button>
            <button onClick={() => navigate('/app/settings')} className="relative rounded-lg p-2 text-muted transition hover:bg-white/5 hover:text-white" title="Сповіщення">
              <Bell size={18} />{unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-purple ring-2 ring-bg" />}
            </button>
            <button onClick={() => navigate('/app/profile')} className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-purple to-blue text-xs font-bold shadow-glow">{(useStore.getState().user?.name ?? 'N')[0]?.toUpperCase()}</button>
          </div>
        </header>
        <main className="relative min-h-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
      <Toasts />
    </div>
  );
}
