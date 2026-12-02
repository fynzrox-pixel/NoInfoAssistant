import { create } from 'zustand';
import { api, setToken } from './lib/api';
import type { Conversation, Message, ModelInfo, Mode, NotificationItem, Settings, User } from './types';

export interface Toast { id: string; text: string; kind: 'info' | 'success' | 'error' }

interface State {
  user: User | null;
  loading: boolean;
  conversations: Conversation[];
  current: Conversation | null;
  messages: Message[];
  models: ModelInfo[];
  modes: Mode[];
  settings: Settings | null;
  notifications: NotificationItem[];
  unread: number;
  sidebarCollapsed: boolean;
  sidebarOpen: boolean;
  toasts: Toast[];
  setUser: (u: User | null) => void;
  init: () => Promise<void>;
  refreshConversations: () => Promise<void>;
  openConversation: (id: string) => Promise<void>;
  setMessages: (m: Message[]) => void;
  appendMessage: (m: Message) => void;
  newChat: () => void;
  refreshModels: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  toggleSidebar: () => void;
  setSidebarOpen: (v: boolean) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  removeToast: (id: string) => void;
  logout: () => Promise<void>;
}

const DEFAULT_SETTINGS: Settings = {
  language: 'uk', theme: 'dark', mode: 'standard', defaultModelId: '', temperature: 0.7, maxTokens: 2048,
  memoryEnabled: true, voice: { language: 'uk-UA', rate: 1, voice: 'default', autoSpeak: false },
  notifications: { system: true, errors: true, tasks: true, limits: true }, interface: { compact: false, showSuggestions: true },
};

export const useStore = create<State>((set, get) => ({
  user: null, loading: true, conversations: [], current: null, messages: [], models: [], modes: [],
  settings: null, notifications: [], unread: 0, sidebarCollapsed: false, sidebarOpen: false, toasts: [],

  setUser: (user) => set({ user }),
  init: async () => {
    try {
      const me = await api.get<{ user: User | null }>('/auth/session');
      set({ user: me.user });
      if (me.user) {
        const [convs, models, modes, notifs, settings] = await Promise.allSettled([
          api.get<{ conversations: Conversation[] }>('/conversations?limit=50'),
          api.get<{ models: ModelInfo[] }>('/ai/models'),
          api.get<{ modes: Mode[] }>('/modes'),
          api.get<{ notifications: NotificationItem[]; unread: number }>('/notifications'),
          api.get<{ settings: Settings }>('/settings'),
        ]);
        if (convs.status === 'fulfilled') set({ conversations: convs.value.conversations });
        if (models.status === 'fulfilled') set({ models: models.value.models });
        if (modes.status === 'fulfilled') set({ modes: modes.value.modes });
        if (notifs.status === 'fulfilled') set({ notifications: notifs.value.notifications, unread: notifs.value.unread });
        if (settings.status === 'fulfilled') set({ settings: settings.value.settings });
      }
      const stored = localStorage.getItem('noinfo_settings');
      if (stored && !get().settings) { try { set({ settings: { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } }); } catch { /* ignore */ } }
      if (!get().modes.length) set({ modes: [
        { id: 'standard', name: 'Standard', description: 'Звичайне спілкування', icon: '💬' },
        { id: 'think', name: 'Think', description: 'Глибокий розбір', icon: '🧠' },
        { id: 'code', name: 'Code', description: 'Програмування', icon: '💻' },
        { id: 'study', name: 'Study', description: 'Навчання', icon: '📚' },
        { id: 'creative', name: 'Creative', description: 'Творчість', icon: '✨' },
        { id: 'research', name: 'Research', description: 'Дослідження', icon: '🔬' },
      ] });
    } catch { /* server unavailable */ }
    finally { set({ loading: false }); }
  },
  refreshConversations: async () => {
    try { const r = await api.get<{ conversations: Conversation[] }>('/conversations?limit=50'); set({ conversations: r.conversations }); } catch { /* ignore */ }
  },
  openConversation: async (id) => {
    try {
      const r = await api.get<{ conversation: Conversation }>(`/conversations/${id}`);
      set({ current: r.conversation, messages: r.conversation.messages ?? [] });
    } catch (e) { get().toast((e as Error).message, 'error'); }
  },
  setMessages: (messages) => set({ messages }),
  appendMessage: (message) => set(s => ({ messages: [...s.messages, message] })),
  newChat: () => set({ current: null, messages: [] }),
  refreshModels: async () => {
    try { const r = await api.get<{ models: ModelInfo[] }>('/ai/models'); set({ models: r.models }); } catch { /* ignore */ }
  },
  refreshNotifications: async () => {
    try { const r = await api.get<{ notifications: NotificationItem[]; unread: number }>('/notifications'); set({ notifications: r.notifications, unread: r.unread }); } catch { /* ignore */ }
  },
  refreshSettings: async () => {
    try { const r = await api.get<{ settings: Settings }>('/settings'); set({ settings: r.settings }); localStorage.setItem('noinfo_settings', JSON.stringify(r.settings)); } catch { /* ignore */ }
  },
  toggleSidebar: () => set(s => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toast: (text, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    set(s => ({ toasts: [...s.toasts, { id, text, kind }] }));
    setTimeout(() => get().removeToast(id), 5000);
  },
  removeToast: (id) => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
  logout: async () => {
    try { await api.post('/auth/logout', {}); } catch { /* ignore */ }
    setToken(null);
    set({ user: null, conversations: [], current: null, messages: [], notifications: [] });
  },
}));
