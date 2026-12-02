import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Crown, Sparkles, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';

interface Plan { id: string; name: string; price: number; features: string[] }

export function SubscriptionsPage() {
  const { toast } = useStore();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [current, setCurrent] = useState<{ plan: string; limits: Record<string, number> } | null>(null);
  const [usage, setUsage] = useState<{ requests: number; tokensIn: number; tokensOut: number } | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<{ plans: Plan[] }>('/subscriptions/plans'),
      api.get<{ plan: string; limits: Record<string, number> }>('/subscriptions/current'),
      api.get<{ requests: number; tokensIn: number; tokensOut: number }>('/subscriptions/usage'),
    ]).then(([p, c, u]) => { setPlans(p.plans); setCurrent(c); setUsage(u); }).catch(e => toast((e as Error).message, 'error'));
  }, []);

  const checkout = async (plan: Plan) => {
    if (plan.price === 0) { toast('Ви вже на безкоштовному плані', 'info'); return; }
    try { await api.post('/subscriptions/checkout', { plan: plan.id }); }
    catch (e) { toast((e as Error).message, 'info'); }
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 text-center"><h2 className="section-title">Тарифи та ліміти</h2><p className="mt-2 text-sm text-muted">Оберіть план, що відповідає вашим задачам. Поточний план: <span className="text-accent">{current?.plan ?? '—'}</span></p></div>
        {usage && <div className="card mb-6 grid gap-3 p-5 sm:grid-cols-3">
          {[['Запитів цього місяця', usage.requests], ['Токенів введено', usage.tokensIn], ['Токенів згенеровано', usage.tokensOut]].map(([label, value]) => <div key={label as string} className="text-center"><p className="text-2xl font-bold gradient-text">{Number(value).toLocaleString('uk-UA')}</p><p className="text-[11px] text-muted">{label}</p></div>)}
        </div>}
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
              className={`card relative p-6 ${current?.plan === p.id ? 'border-purple/60' : ''}`}>
              {p.id === 'PRO' && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-purple to-blue px-3 py-1 text-[10px] font-bold">ПОПУЛЯРНИЙ</span>}
              <div className="mb-3 flex items-center gap-2">{p.id === 'ULTIMATE' ? <Crown size={20} className="text-amber-400" /> : p.id === 'PRO' ? <Zap size={20} className="text-accent" /> : <Sparkles size={20} className="text-muted" />}<h3 className="text-lg font-bold">{p.name}</h3></div>
              <p className="text-3xl font-extrabold">${p.price}<span className="text-sm font-normal text-muted">/міс</span></p>
              <div className="my-5 h-px bg-white/[0.07]" />
              <ul className="space-y-2">{p.features.map(f => <li key={f} className="flex items-start gap-2 text-xs text-muted"><Check size={13} className="mt-0.5 shrink-0 text-emerald-400" />{f}</li>)}</ul>
              <button onClick={() => void checkout(p)} className={`mt-6 w-full py-2.5 ${current?.plan === p.id ? 'btn-ghost' : 'btn-primary'}`}>{current?.plan === p.id ? 'Поточний план' : 'Обрати план'}</button>
            </motion.div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-muted/70">Реальні платежі не підключено: для Stripe потрібні ключі та конфігурація checkout на сервері. Адміністратор може змінити план у панелі керування.</p>
      </div>
    </div>
  );
}
