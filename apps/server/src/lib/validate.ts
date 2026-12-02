import { z, ZodSchema } from 'zod';
import { badRequest } from './errors';

export function parseBody<T>(schema: ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw badRequest(`Невірні дані: ${details}`);
  }
  return result.data;
}

export const schemas = {
  register: z.object({
    email: z.string().email().max(255),
    password: z.string().min(8).max(128),
    name: z.string().min(2).max(80),
  }),
  login: z.object({ email: z.string().email(), password: z.string().min(1) }),
  conversation: z.object({
    title: z.string().min(1).max(200).optional(),
    mode: z.string().max(50).optional(),
    modelId: z.string().max(200).optional(),
    providerId: z.string().max(100).optional(),
    projectId: z.string().max(100).optional(),
    agentId: z.string().max(100).optional(),
  }),
  message: z.object({
    content: z.string().min(1).max(100_000),
    mode: z.string().max(50).optional(),
    modelId: z.string().max(200).optional(),
    providerId: z.string().max(100).optional(),
    attachments: z.array(z.string()).max(20).optional(),
    stream: z.boolean().optional(),
  }),
  provider: z.object({
    type: z.enum(['openai', 'anthropic', 'gemini', 'openrouter', 'ollama', 'custom']),
    name: z.string().min(1).max(100),
    baseUrl: z.string().url().max(500).optional(),
    apiKey: z.string().max(1000).optional(),
    models: z.array(z.string()).max(200).optional(),
    enabled: z.boolean().optional(),
    isDefault: z.boolean().optional(),
    parameters: z.record(z.unknown()).optional(),
  }),
  memory: z.object({
    scope: z.enum(['user', 'project', 'conversation', 'fact', 'instruction']),
    key: z.string().min(1).max(200),
    value: z.string().min(1).max(20_000),
    projectId: z.string().max(100).optional(),
  }),
  project: z.object({
    name: z.string().min(1).max(120),
    description: z.string().max(4000).optional(),
    instructions: z.string().max(20_000).optional(),
    color: z.string().max(30).optional(),
  }),
  agent: z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(2000).optional(),
    systemPrompt: z.string().min(1).max(30_000),
    modelId: z.string().max(200).optional(),
    providerId: z.string().max(100).optional(),
    tools: z.array(z.string()).max(50).optional(),
    memoryEnabled: z.boolean().optional(),
    avatar: z.string().max(20).optional(),
  }),
  customMode: z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(2000).optional(),
    instructions: z.string().min(1).max(20_000),
    providerId: z.string().max(100).optional(),
    modelId: z.string().max(200).optional(),
    parameters: z.record(z.unknown()).optional(),
  }),
  feedback: z.object({
    rating: z.number().int().min(1).max(5).nullable(),
    pinned: z.boolean().optional(),
  }),
};
