# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-12-02

### First official stable release of NoInfoAssistant by NoInfoTeam.

### Added
- Original brand identity: logo, app icon, color system, animated AI orb and splash screen.
- Premium responsive web interface (desktop / tablet / mobile) with sidebar, suggestions and chat UI.
- Real AI provider adapters: OpenAI, Anthropic, Google Gemini, OpenRouter, Ollama and custom OpenAI-compatible APIs.
- Streaming responses over Server-Sent Events with stop generation support.
- AI Model Manager: add/remove providers, encrypted API keys, connection testing, model discovery, default model, per-chat model switching.
- Six built-in AI modes (Standard, Think, Code, Study, Creative, Research) plus user-defined custom modes.
- Conversation history with search, favorites, pinning, archiving, renaming, auto-titling and TXT/Markdown export.
- AI Memory with five scopes (user, project, conversation, facts, instructions) and enable/disable control.
- File manager: PDF, TXT, DOCX, XLSX/XLS, CSV, JSON, XML, MD, ZIP, PNG/JPG/WEBP with text extraction and document Q&A.
- Image analysis via vision-capable models and Image Studio with a real image-generation API provider.
- Voice input and speech output via Web Speech API, plus optional server STT/TTS when an OpenAI key is configured.
- 12 AI tools, seven built-in agents plus custom agents, and projects with separate instructions, files and memory.
- Web search integration for Brave, Tavily and Serper (honest failure when unconfigured).
- Accounts with Argon2id passwords, sessions, email verification, password reset and optional Google Sign-In.
- FREE / PRO / ULTIMATE plan limits, usage accounting and a subscriptions page.
- Admin panel with dashboard, user management, provider status, system info, sessions and audit log.
- Notifications, user settings and profile management.
- Automated test suite (unit + API integration + real SSE streaming + XLSX extraction) and CI workflow.

### Security
- API keys encrypted at rest with AES-256-GCM; never returned to clients.
- Argon2id password hashing, hashed session tokens, HttpOnly/SameSite cookies, rate limiting and input validation.
- Server-side role verification; user data isolated by owner id.

### Notes
- External API keys are required for live AI responses, web search, image generation, Google Sign-In and server-side voice services.
- Windows and Android binary artifacts are produced only by successful CI builds; no placeholder installers are shipped.
