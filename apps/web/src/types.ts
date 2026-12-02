export interface User {
  id: string; email: string; name: string; avatarUrl?: string | null;
  role: 'USER' | 'ADMIN'; plan: 'FREE' | 'PRO' | 'ULTIMATE';
  emailVerified: boolean; createdAt: string;
}

export interface Message {
  id: string; conversationId: string; role: 'user' | 'assistant' | 'system'; content: string;
  modelId?: string | null; rating?: number | null; isPinned?: boolean;
  attachments?: string[]; createdAt: string;
}

export interface Conversation {
  id: string; title: string; mode: string; modelId?: string | null; providerId?: string | null;
  isFavorite: boolean; isPinned: boolean; isArchived: boolean;
  projectId?: string | null; createdAt: string; updatedAt: string;
  lastMessage?: Message | null; messages?: Message[];
}

export interface ModelInfo { id: string; label: string; providerId: string; provider: string; type: string }
export interface Provider {
  id: string; type: string; name: string; baseUrl?: string | null; hasApiKey: boolean;
  models: string[]; enabled: boolean; isDefault: boolean; lastError?: string | null; lastChecked?: string | null;
  parameters: Record<string, unknown>;
}
export interface Mode { id: string; name: string; description?: string | null; icon: string; custom?: boolean }
export interface MemoryItem { id: string; scope: string; key: string; value: string; createdAt: string; updatedAt: string }
export interface FileItem { id: string; name: string; mimeType: string; size: number; extractedText?: string | null; createdAt: string }
export interface Project { id: string; name: string; description?: string | null; instructions?: string | null; color: string; createdAt: string; updatedAt: string }
export interface Agent { id: string; name: string; description?: string | null; systemPrompt: string; avatar: string; modelId?: string | null; tools: string[]; memoryEnabled: boolean }
export interface NotificationItem { id: string; type: string; title: string; body: string; isRead: boolean; createdAt: string }
export interface ToolDef { id: string; name: string; description: string; icon: string; fields: Array<{ key: string; label: string; type: string; placeholder?: string }> }
export interface SearchResult { title: string; url: string; snippet: string; published?: string; source: string }
export interface Settings { language: string; theme: string; mode: string; defaultModelId: string; temperature: number; maxTokens: number; memoryEnabled: boolean; voice: { language: string; rate: number; voice: string; autoSpeak: boolean }; notifications: Record<string, boolean>; interface: { compact: boolean; showSuggestions: boolean } }
