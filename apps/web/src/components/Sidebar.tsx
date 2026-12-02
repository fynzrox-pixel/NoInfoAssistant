import { AnimatePresence, motion } from 'framer-motion';
import {
  Bookmark, Files, FolderKanban, History, Image, LayoutDashboard,
  LogOut, MessageSquarePlus, PanelLeftClose, Search, Settings, Shield, Sparkles, User as UserIcon, Wrench, X, Brain,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Logo } from './Brand';
import { useStore } from '../store';
import { clsx } from 'clsx';

const NAV = [
  { to: '/app/new', label: 'Новий чат', icon: MessageSquarePlus },
  { to: '/app/search', label: 'Пошук', icon: Search },
  { to: '/app/history', label: 'Історія', icon: History },
  { to: '/app/images', label: 'Зображення', icon: Image },
  { to: '/app/files', label: 'Файли', icon: Files },
  { to: '/app/projects', label: 'Проєкти', icon: FolderKanban },
  { to: '/app/tools', label: 'Інструменти', icon: Wrench },
  { to: '/app/agents', label: 'Агенти', icon: Sparkles },
  { to: '/app/memory', label: 'Пам\'ять', icon: Brain },
  { to: '/app/favorites', label: 'Обране', icon: Bookmark },
  { to: '/app/subscriptions', label: 'Плани', icon: LayoutDashboard },
  { to: '/app/settings', label: 'Налаштування', icon: Settings },
  { to: '/app/profile', label: 'Профіль', icon: UserIcon },
];

export function Sidebar() {
  const navigate = useNavigate();
  const { user, sidebarCollapsed, sidebarOpen, conversations, unread, toggleSidebar, setSidebarOpen, logout } = useStore();
  const collapsed = sidebarCollapsed;

  const content = (
    <div className="flex h-full flex-col">
      <div className={clsx('flex h-[72px] shrink-0 items-center border-b border-white/[0.06] px-4', collapsed && 'justify-center px-2')}>
        <button onClick={() => navigate('/app/new')} aria-label="На головну"><Logo size={34} compact={collapsed} /></button>
        {!collapsed && (
          <button onClick={() => setSidebarOpen(false)} className="ml-auto rounded-lg p-1.5 text-muted hover:bg-white/5 md:hidden"><X size={18} /></button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <NavLink to="/app/new" onClick={() => setSidebarOpen(false)}
          className={clsx('mb-4 flex items-center gap-3 rounded-xl bg-gradient-to-r from-purple/20 to-blue/10 border border-purple/25 px-3 py-2.5 text-sm font-semibold text-white transition hover:border-purple/50', collapsed && 'justify-center px-2')}>
          <MessageSquarePlus size={18} className="text-accent" />{!collapsed && 'Новий чат'}
        </NavLink>

        <div className="space-y-0.5">
          {NAV.slice(1, 9).map(item => (
            <NavLink key={item.to} to={item.to} onClick={() => setSidebarOpen(false)} title={item.label}
              className={({ isActive }) => clsx(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all',
                isActive ? 'bg-white/[0.08] text-white' : 'text-muted hover:bg-white/[0.04] hover:text-white',
                collapsed && 'justify-center px-2',
              )}>
              <item.icon size={17} className="shrink-0 group-hover:text-accent" />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {!collapsed && item.label === 'Історія' && unread > 0 && <span className="ml-auto rounded-full bg-purple px-1.5 text-[10px]">{unread}</span>}
            </NavLink>
          ))}
        </div>

        {!collapsed && (
          <>
            <div className="mb-2 mt-6 flex items-center justify-between px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted/60">
              <span>Останні чати</span><span className="rounded bg-white/5 px-1.5">{conversations.length}</span>
            </div>
            <div className="space-y-0.5">
              {conversations.slice(0, 8).map(c => (
                <NavLink key={c.id} to={`/app/chat/${c.id}`} onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => clsx('flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] transition truncate',
                    isActive ? 'bg-purple/15 text-accent' : 'text-muted hover:bg-white/[0.04] hover:text-white')}>
                  <span className="text-sm">{c.isPinned ? '📌' : c.isFavorite ? '⭐' : '💬'}</span>
                  <span className="truncate">{c.title}</span>
                </NavLink>
              ))}
              {!conversations.length && <p className="px-3 text-xs text-muted/50">Поки немає чатів</p>}
            </div>
          </>
        )}

        <div className="my-4 h-px bg-white/[0.06]" />
        <div className="space-y-0.5">
          {NAV.slice(9).map(item => (
            <NavLink key={item.to} to={item.to} onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => clsx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                isActive ? 'bg-white/[0.08] text-white' : 'text-muted hover:bg-white/[0.04] hover:text-white', collapsed && 'justify-center px-2')}>
              <item.icon size={17} />{!collapsed && item.label}
            </NavLink>
          ))}
          {user?.role === 'ADMIN' && (
            <NavLink to="/app/admin" className={({ isActive }) => clsx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
              isActive ? 'bg-white/[0.08] text-white' : 'text-muted hover:bg-white/[0.04] hover:text-white', collapsed && 'justify-center px-2')}>
              <Shield size={17} className="text-accent" />{!collapsed && 'Адмін-панель'}
            </NavLink>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-white/[0.06] p-3">
        {!collapsed && user && (
          <div className="mb-2 flex items-center gap-3 rounded-xl p-2 hover:bg-white/[0.04]">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple to-blue text-sm font-bold">{user.name[0]?.toUpperCase()}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{user.name}</p><p className="truncate text-[11px] text-muted">{user.email}</p></div>
            <button onClick={logout} title="Вийти" className="rounded-lg p-1.5 text-muted hover:bg-white/10 hover:text-white"><LogOut size={16} /></button>
          </div>
        )}
        <button onClick={toggleSidebar} className={clsx('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs text-muted transition hover:bg-white/[0.05] hover:text-white', collapsed && 'justify-center px-2')}>
          <PanelLeftClose size={16} />{!collapsed && 'Згорнути панель'}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className={clsx('relative hidden h-screen shrink-0 border-r border-white/[0.06] bg-surface/80 backdrop-blur-xl transition-all duration-300 md:block', collapsed ? 'w-[72px]' : 'w-[252px]')}>
        {content}
      </aside>
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setSidebarOpen(false)}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside className="fixed left-0 top-0 z-50 h-full w-[280px] border-r border-white/10 bg-surface md:hidden"
              initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
              {content}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
