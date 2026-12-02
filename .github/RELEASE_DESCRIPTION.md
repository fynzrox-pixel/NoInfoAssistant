# NoInfoAssistant 1.0.0
### First Official Stable Release — by NoInfoTeam

**Your Intelligence. Your Assistant. Your World.**

NoInfoAssistant is an AI-powered assistant that runs on your own terms. It ships with a premium web interface, a modular Fastify/Prisma backend, and a real multi-provider AI layer with streaming, memory, documents, images, voice, tools, agents and projects.

No fake AI responses, fabricated sources or placeholder assets are included. Every external integration reports honestly when a key or service is missing.

### Platforms

| Platform | Artifact |
|---|---|
| Windows 10 / 11 | Installer (`Setup`) and portable executable |
| Android | APK (direct install) and AAB (Google Play upload) |
| Web | Self-hosted (`apps/server` + `apps/web/dist`) |

### What's new in 1.0.0

- AI-powered conversations with streaming responses
- Multiple providers: OpenAI, Anthropic, Gemini, OpenRouter, Ollama and custom OpenAI-compatible APIs
- Chat history, AI memory, projects and cross-device sync
- Document analysis (including real XLSX extraction) and image analysis
- Voice features, AI tools and agents
- User accounts, subscriptions and an admin panel
- Premium responsive web UI

### Downloads

| Platform | File |
|---|---|
| Windows Installer | `NoInfoAssistant-Setup-1.0.0.exe` |
| Windows Portable | `NoInfoAssistant-Portable-1.0.0.exe` |
| Android APK | `NoInfoAssistant-1.0.0.apk` |
| Android App Bundle (Google Play) | `NoInfoAssistant-1.0.0.aab` |
| Checksums | `checksums.txt` (SHA-256 of every file above) |

Binary files are attached only when the release workflow builds them successfully. No placeholder installers are distributed.

### Installation

**Windows**
1. Download `NoInfoAssistant-Setup-1.0.0.exe` and run it, or use the portable `NoInfoAssistant-Portable-1.0.0.exe` without installing.
2. The desktop app is a shell that connects to the NoInfoAssistant backend at `http://127.0.0.1:3001`. Start the server first (see the repository README), or set `NOINFO_DESKTOP_URL` to your deployed instance.

**Android**
1. Download `NoInfoAssistant-1.0.0.apk`.
2. Allow installation from your browser/file manager when prompted, then install.
3. In the app, point the server URL to your NoInfoAssistant backend (default `http://127.0.0.1:3001/api/`).
4. The `.aab` is intended for upload to Google Play, not for direct installation.

**Web (self-hosted)**
```bash
npm install
cp .env.example .env   # set JWT_SECRET and ENCRYPTION_KEY to real 32-byte hex values
npm run db:push
npm run build
npm start
```

### Verify your download

Every artifact is listed in `checksums.txt`. Verify with:

```bash
sha256sum -c checksums.txt        # Linux
Get-FileHash <file> -Algorithm SHA256   # Windows PowerShell
```

### Known limitations

- **Android APK/AAB are unsigned.** No signing secrets are configured for this CI build, so the artifacts are release-optimized but not signed with a distribution key. For Google Play or production distribution, sign them with your own keystore (`apksigner` / `jarsigner`), or configure `ANDROID_KEYSTORE_*` secrets and rebuild.
- **Windows executables are not code-signed.** Windows SmartScreen may show an "Unknown publisher" warning.
- **The desktop app requires a reachable backend.** It is a native shell around the web UI and does not embed the server.
- **Web deployment is self-hosted.** There is no hosted SaaS instance in this release.
- Live AI features require at least one provider key or a local Ollama instance.

### Developer

NoInfoTeam — Your Intelligence. Your Assistant. Your World.

### Version

1.0.0
