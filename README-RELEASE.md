# NoInfoAssistant 1.0.0 — Release Notes

**Product:** NoInfoAssistant (NoInfo AI)
**Version:** 1.0.0
**Tag:** `v1.0.0`
**Developer:** NoInfoTeam
**Status:** Stable Release

## What is included

This release contains the complete NoInfoAssistant web platform: a premium responsive interface, a modular Fastify/Prisma backend, a real multi-provider AI layer with streaming, memory, file and image handling, voice features, tools, agents, projects, accounts, subscriptions and an admin panel.

No fake AI responses, fabricated sources or placeholder image generation are included. Every external integration reports honestly when its key or service is missing.

## Verified before release

- `npm run typecheck` — no TypeScript errors in server or web.
- `npm test` — 34 automated tests passing (32 backend + 2 frontend), including real SSE streaming through an OpenAI-compatible test server and real XLSX text extraction.
- `npm run build` — production builds of server and web succeed.
- Manual browser E2E — registration, chat, provider setup, model discovery, streaming reply, all pages, no console errors.

## Platforms

| Platform | Status |
|---|---|
| Web (modern browsers) | Available — run `npm run dev` or deploy `apps/web/dist` + `apps/server/dist` |
| Windows 10/11 | Installer and portable EXE are produced only by a successful `release.yml` CI run |
| Android | APK and AAB are produced only by a successful `release.yml` CI run |

Binary artifacts are **not** generated locally when the required toolchains (Electron + electron-builder, or JDK + Android SDK) are absent. No placeholder files are published.

## Installation

### Web
```bash
npm install
npm install-scripts approve --all
cp .env.example .env
# set JWT_SECRET and ENCRYPTION_KEY to real 32-byte hex values
npm run db:push
npm run dev
```
Open `http://localhost:5173`.

### Windows / Android
Download the matching artifact from the GitHub Releases page once published by CI. Run the installer/portable EXE on Windows 10/11, or install the APK on Android. The AAB is intended for Google Play distribution.

## Configuration required for live AI

Add a provider in the app (**Models & Providers**) or set `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GOOGLE_API_KEY` / `OPENROUTER_API_KEY` in `.env`, or run Ollama locally. Optional services: `SEARCH_API_KEY`, `IMAGE_API_KEY`, Google OAuth credentials, SMTP, Stripe.

## Developer

NoInfoTeam — Your Intelligence. Your Assistant. Your World.
