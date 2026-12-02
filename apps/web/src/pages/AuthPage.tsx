import { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import { AIOrb, Logo } from '../components/Brand';
import { api, setToken } from '../lib/api';
import { useStore } from '../store';
import type { User } from '../types';

export function AuthPage() {
  const navigate = useNavigate();
  const { setUser, toast } = useStore();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [devToken, setDevToken] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      if (mode === 'forgot') {
        const r = await api.post<{ ok: boolean; devToken?: string }>('/auth/forgot-password', { email });
        if (r.devToken) setDevToken(r.devToken);
        toast('Якщо акаунт існує, інструкція надіслана на email', 'success');
      } else {
        const r = await api.post<{ user: User; sessionToken: string }>(mode === 'login' ? '/auth/login' : '/auth/register', { email, password, name });
        setToken(r.sessionToken); setUser(r.user); toast(`Вітаємо, ${r.user.name}!`, 'success'); navigate('/app/new');
      }
    } catch (err) { toast((err as Error).message, 'error'); }
    finally { setLoading(false); }
  };

  const openGoogle = async () => {
    try {
      const r = await api.get<{ url: string }>('/auth/google/url');
      window.location.href = r.url;
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  return (
    <div className="grid-bg flex min-h-screen items-center justify-center px-5 py-10">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo size={52} /></div>
        <div className="mb-6 flex justify-center"><AIOrb size={84} /></div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-center text-2xl font-bold tracking-tight">
            {mode === 'login' ? 'З поверненням' : mode === 'register' ? 'Створити акаунт' : 'Відновлення пароля'}
          </h1>
          <p className="mt-2 text-center text-sm text-muted">
            {mode === 'login' ? 'Увійдіть, щоб продовжити роботу з NoInfoAssistant' : mode === 'register' ? 'Ваш AI-простір починається тут' : 'Вкажіть email для скидання пароля'}
          </p>
          <form onSubmit={e => void submit(e)} className="mt-6 space-y-4">
            {mode === 'register' && <div><label className="label">Ім'я</label><input className="input" value={name} onChange={e => setName(e.target.value)} required minLength={2} placeholder="Ваше ім'я" /></div>}
            <div><label className="label">Email</label><input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" /></div>
            {mode !== 'forgot' && <div><label className="label">Пароль</label><input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} placeholder="Мінімум 8 символів" /></div>}
            <button type="submit" disabled={loading} className="btn-primary flex w-full items-center justify-center gap-2 py-3">
              {loading ? <Loader2 size={17} className="animate-spin" /> : <>{mode === 'login' ? 'Увійти' : mode === 'register' ? 'Зареєструватися' : 'Надіслати'}<ArrowRight size={17} /></>}
            </button>
          </form>
          <div className="my-5 flex items-center gap-3 text-[11px] text-muted/60"><div className="h-px flex-1 bg-white/[0.07]" />або<div className="h-px flex-1 bg-white/[0.07]" /></div>
          <button onClick={() => void openGoogle()} className="btn-ghost w-full py-3">🟢 Продовжити з Google</button>
          <div className="mt-5 flex justify-center gap-4 text-xs text-muted">
            {mode !== 'login' && <button onClick={() => setMode('login')} className="hover:text-accent">Вхід</button>}
            {mode !== 'register' && <button onClick={() => setMode('register')} className="hover:text-accent">Реєстрація</button>}
            {mode !== 'forgot' && <button onClick={() => setMode('forgot')} className="hover:text-accent">Забули пароль?</button>}
          </div>
          {devToken && <div className="mt-4 rounded-lg border border-purple/30 bg-purple/10 p-3 text-xs text-accent">Токен скидання (dev): <code className="break-all">{devToken}</code><br />Використовуйте: POST /auth/reset-password з цим токеном.</div>}
        </div>
        <p className="mt-6 text-center text-[11px] text-muted/60">NoInfoTeam · Your Intelligence. Your Assistant. Your World.</p>
      </motion.div>
    </div>
  );
}
