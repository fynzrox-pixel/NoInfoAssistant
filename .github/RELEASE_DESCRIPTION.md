# NoInfoAssistant 1.0.0
### First Official Stable Release — by NoInfoTeam

**Your Intelligence. Your Assistant. Your World.**

NoInfoAssistant is an AI-powered assistant that runs on your own terms. It ships with a premium web interface, a modular Fastify/Prisma backend, and a real multi-provider AI layer with streaming, memory, documents, images, voice, tools, agents and projects.

No fake AI responses, fabricated sources or placeholder assets are included. Every external integration reports honestly when a key or service is missing.

### Platforms

| Platform | Artifact |
|---|---|
| Windows 10 / 11 | Installer (`Setup`) and portable executable |
| Android | APK (direct install after signing) and AAB (Google Play upload after signing) |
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
2. The desktop app is an Electron shell that loads the NoInfoAssistant web UI from `http://127.0.0.1:3001` (override with `NOINFO_DESKTOP_URL`). Start the backend first (see the repository README), then launch the app.
3. Windows SmartScreen may warn because the executable is not code-signed.

**Android**
1. Download `NoInfoAssistant-1.0.0.apk`.
2. **This artifact is unsigned** (no Android signing secrets are configured in CI), so Android will reject it as-is. Sign it with your own keystore before installing:
   ```bash
   keytool -genkeypair -v -keystore release.jks -alias noinfo -keyalg RSA -keysize 2048 -validity 10000
   apksigner sign --ks release.jks --ks-key-alias noinfo --out NoInfoAssistant-1.0.0-signed.apk NoInfoAssistant-1.0.0.apk
   adb install NoInfoAssistant-1.0.0-signed.apk
   ```
   Alternatively, configure `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` repository secrets and re-run the release workflow to produce signed artifacts.
3. The `.aab` must also be signed with an upload key before it can be uploaded to Google Play.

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

- **Android APK/AAB are unsigned.** No signing secrets are configured for this CI build, so the artifacts are release-optimized but not signed with a distribution key. They cannot be installed/uploaded until signed (see above). For production distribution, sign them with your own keystore or configure Android signing secrets and rebuild.
- **The Android client is an early native client.** It builds and runs, but version 1.0.0 does not yet include the account/login flow, so it cannot call the authenticated backend without a token/proxy. The web UI — also hosted by the Windows desktop shell — is the fully featured client.
- **Windows executables are not code-signed.** Windows SmartScreen may show an "Unknown publisher" warning.
- **The desktop app requires a reachable backend.** It is a native shell around the web UI and does not embed the server.
- **Web deployment is self-hosted.** There is no hosted SaaS instance in this release.
- Live AI features require at least one provider key or a local Ollama instance.

### Developer

NoInfoTeam — Your Intelligence. Your Assistant. Your World.

### Version

1.0.0
