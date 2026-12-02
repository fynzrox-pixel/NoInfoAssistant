import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Brain, Info, Palette, Shield, SlidersHorizontal, Sparkles, User } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../store';
import type { Settings } from '../types';

const SECTIONS = [
  { id: 'general', label: 'Загальне', icon: Palette },
  { id: 'ai', label: 'AI та моделі', icon: Sparkles },
  { id: 'memory', label: 'Пам\'ять', icon: Brain },
  { id: 'voice', label: 'Голос', icon: SlidersHorizontal },
  { id: 'notifications', label: 'Сповіщення', icon: Bell },
  { id: 'privacy', label: 'Приватність', icon: Shield },
  { id: 'about', label: 'Про застосунок', icon: Info },
];

export function SettingsPage() {
  const { settings, models, refreshSettings, refreshModels, toast, logout } = useStore();
  const [section, setSection] = useState('general');
  const [draft, setDraft] = useState<Settings | null>(settings);
  const [about, setAbout] = useState<Record<string, string>>({});

  useEffect(() => { void refreshSettings(); void refreshModels(); }, []);
  useEffect(() => { setDraft(settings); }, [settings]);
  useEffect(() => { api.get<Record<string, string>>('/settings/about').then(setAbout).catch(() => {}); }, []);

  const update = async (patch: Partial<Settings>) => {
    const next = { ...(draft ?? settings), ...patch } as Settings;
    setDraft(next);
    try { await api.patch('/settings', patch); await refreshSettings(); toast('Налаштування збережено', 'success'); }
    catch (e) { toast((e as Error).message, 'error'); }
  };
  const exportData = async () => {
    const data = await api.get<object>('/users/me/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'noinfoassistant-export.json'; a.click(); URL.revokeObjectURL(a.href);
  };

  return (
    <div className="grid-bg h-full overflow-y-auto px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <h2 className="section-title mb-6">Налаштування</h2>
        <div className="grid gap-4 md:grid-cols-[220px_1fr]">
          <div className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {SECTIONS.map(s => <button key={s.id} onClick={() => setSection(s.id)} className={`btn-ghost shrink-0 !justify-start !text-left ${section === s.id ? '!border-purple/50 !bg-purple/10 !text-accent' : ''}`}><s.icon size={15} className="mr-2 inline" />{s.label}</button>)}
          </div>
          <motion.div key={section} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="card min-h-[400px] p-6">
            {section === 'general' && <div className="space-y-4">
              <h3 className="font-semibold">Загальні налаштування</h3>
              <div><label className="label">Мова інтерфейсу</label><select className="input" value={draft?.language ?? 'uk'} onChange={e => void update({ language: e.target.value })}><option value="uk">Українська</option><option value="en">English</option><option value="ru">Русский</option></select></div>
              <div><label className="label">Тема</label><select className="input" value="dark" onChange={() => {}}><option value="dark">Темна (Futuristic Premium)</option></select></div>
              <label className="flex items-center gap-3"><input type="checkbox" checked={draft?.interface?.compact ?? false} onChange={e => void update({ interface: { ...(draft?.interface ?? { compact: false, showSuggestions: true }), compact: e.target.checked } })} className="accent-purple" /> Компактний інтерфейс</label>
              <label className="flex items-center gap-3"><input type="checkbox" checked={draft?.interface?.showSuggestions ?? true} onChange={e => void update({ interface: { ...(draft?.interface ?? { compact: false, showSuggestions: true }), showSuggestions: e.target.checked } })} className="accent-purple" /> Показувати підказки на головній</label>
            </div>}
            {section === 'ai' && <div className="space-y-4">
              <h3 className="font-semibold">AI та генерація</h3>
              <div><label className="label">Модель за замовчуванням</label><select className="input" value={draft?.defaultModelId ?? ''} onChange={e => { void update({ defaultModelId: e.target.value }); localStorage.setItem('noinfo_preferred_model', e.target.value); }}><option value="">Автоматично</option>{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></div>
              <div><label className="label">Режим відповідей</label><select className="input" value={draft?.mode ?? 'standard'} onChange={e => void update({ mode: e.target.value })}>{['standard', 'think', 'code', 'study', 'creative', 'research'].map(m => <option key={m} value={m}>{m}</option>)}</select></div>
              <div><label className="label">Temperature: {draft?.temperature ?? 0.7}</label><input type="range" min="0" max="2" step="0.1" value={draft?.temperature ?? 0.7} onChange={e => void update({ temperature: Number(e.target.value) })} className="w-full accent-purple" /></div>
              <div><label className="label">Максимум токенів: {draft?.maxTokens ?? 2048}</label><input type="range" min="256" max="16000" step="256" value={draft?.maxTokens ?? 2048} onChange={e => void update({ maxTokens: Number(e.target.value) })} className="w-full accent-purple" /></div>
              <p className="text-xs text-muted">Для повної роботи додайте провайдерів у розділі «Моделі».</p>
            </div>}
            {section === 'memory' && <div className="space-y-4">
              <h3 className="font-semibold">Пам'ять</h3>
              <label className="flex items-center gap-3"><input type="checkbox" checked={draft?.memoryEnabled ?? true} onChange={e => void update({ memoryEnabled: e.target.checked })} className="accent-purple" /> Використовувати пам'ять у діалогах</label>
              <p className="text-sm text-muted">Перегляд, редагування та видалення записів — у розділі «Пам'ять».</p>
              <button onClick={exportData} className="btn-ghost">Експортувати всі дані JSON</button>
            </div>}
            {section === 'voice' && <div className="space-y-4">
              <h3 className="font-semibold">Голосовий помічник</h3>
              <div><label className="label">Мова розпізнавання та озвучення</label><select className="input" value={draft?.voice?.language ?? 'uk-UA'} onChange={e => void update({ voice: { ...(draft?.voice ?? { language: 'uk-UA', rate: 1, voice: 'default', autoSpeak: false }), language: e.target.value } })}><option value="uk-UA">Українська</option><option value="en-US">English (US)</option><option value="ru-RU">Русский</option></select></div>
              <div><label className="label">Швидкість мовлення: {draft?.voice?.rate ?? 1}×</label><input type="range" min="0.5" max="2" step="0.1" value={draft?.voice?.rate ?? 1} onChange={e => void update({ voice: { ...(draft?.voice ?? { language: 'uk-UA', rate: 1, voice: 'default', autoSpeak: false }), rate: Number(e.target.value) } })} className="w-full accent-purple" /></div>
              <label className="flex items-center gap-3"><input type="checkbox" checked={draft?.voice?.autoSpeak ?? false} onChange={e => void update({ voice: { ...(draft?.voice ?? { language: 'uk-UA', rate: 1, voice: 'default', autoSpeak: false }), autoSpeak: e.target.checked } })} className="accent-purple" /> Автоматично озвучувати відповіді</label>
              <p className="text-xs text-muted">Використовується вбудований Web Speech API браузера. Серверні STT/TTS доступні з OPENAI_API_KEY.</p>
            </div>}
            {section === 'notifications' && <div className="space-y-4">
              <h3 className="font-semibold">Сповіщення</h3>
              {['system', 'errors', 'tasks', 'limits'].map(k => <label key={k} className="flex items-center gap-3"><input type="checkbox" checked={draft?.notifications?.[k] ?? true} onChange={e => void update({ notifications: { ...(draft?.notifications ?? {}), [k]: e.target.checked } })} className="accent-purple" /> {k === 'system' ? 'Системні' : k === 'errors' ? 'Помилки' : k === 'tasks' ? 'Завершення задач' : 'Ліміти'}</label>)}
            </div>}
            {section === 'privacy' && <div className="space-y-4">
              <h3 className="font-semibold">Приватність та безпека</h3>
              <button onClick={exportData} className="btn-ghost">Експорт даних (JSON)</button>
              <button onClick={async () => { if (confirm('Видалити акаунт і всі дані? Це незворотно.')) { await api.del('/users/me'); await logout(); } }} className="btn-ghost !border-red-500/30 !text-red-400">Видалити акаунт</button>
              <p className="text-xs text-muted">Сесії керуються в профілі. API-ключі зберігаються зашифрованими на сервері.</p>
            </div>}
            {section === 'about' && <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3"><User size={20} className="text-accent" /><div><p className="font-semibold">{about.product ?? 'NoInfoAssistant'} v{about.version ?? '1.0.0'}</p><p className="text-muted">{about.slogan}</p></div></div>
              <p className="text-muted">Розробник: {about.developer ?? 'NoInfoTeam'}</p>
              <p className="text-xs text-muted">© 2026 NoInfoTeam. Усі права захищено.</p>
            </div>}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
