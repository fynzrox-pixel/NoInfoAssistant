<div align="center">
  <img src="apps/web/public/logo-full.svg" alt="NoInfoAssistant" width="320" />
</div>

# NoInfoAssistant

**Your Intelligence. Your Assistant. Your World.**

**Product:** NoInfoAssistant (NoInfo AI) · **Version:** 1.0.0 · **Developer:** NoInfoTeam · **License:** MIT

Повноцінна AI-платформа від **NoInfoTeam**: власний бренд, преміальний адаптивний інтерфейс, серверна інфраструктура, система підключення реальних мовних моделей, пам'ять, файли, інструменти, агенти, проєкти, акаунти та адміністрування.

> ⚠️ **Важливо про чесність:** цей продукт не містить жодних фальшивих AI-відповідей, вигаданих джерел або імітованої генерації зображень. Якщо API-ключ не налаштовано, інтерфейс прямо повідомляє про це. Реальні AI-відповіді з'являються лише після підключення провайдера (або локального Ollama).

---

## 1. Архітектура

```
NOINFOASSISTANT/
├── apps/
│   ├── server/                 # Fastify + TypeScript + Prisma backend
│   │   ├── prisma/schema.prisma
│   │   ├── src/
│   │   │   ├── config/         # конфігурація, ліміти тарифів
│   │   │   ├── db/             # Prisma client
│   │   │   ├── lib/            # криптографія, валідація, помилки
│   │   │   └── modules/
│   │   │       ├── auth/       # реєстрація, логін, Google OAuth, сесії
│   │   │       ├── users/      # профіль, експорт, видалення
│   │   │       ├── ai/         # провайдери, SSE-стримінг, режими
│   │   │       ├── providers/  # CRUD провайдерів, перевірка ключів
│   │   │       ├── conversations/
│   │   │       ├── memory/
│   │   │       ├── files/
│   │   │       ├── images/
│   │   │       ├── voice/
│   │   │       ├── search/
│   │   │       ├── agents/
│   │   │       ├── projects/
│   │   │       ├── tools/      # 12 AI-інструментів
│   │   │       ├── subscriptions/
│   │   │       ├── admin/
│   │   │       ├── settings/
│   │   │       └── notifications/
│   │   └── tests/              # Vitest unit + API integration
│   └── web/                    # React 19 + Vite + Tailwind + Framer Motion
│       └── src/
│           ├── components/     # бренд, Layout, Sidebar, Composer, Markdown
│           ├── pages/          # 17 сторінок
│           ├── lib/api.ts      # REST + SSE клієнт
│           └── store.ts        # Zustand
├── .env.example
├── SECURITY.md
└── package.json                # npm workspaces
```

**Принципи:** бізнес-логіка (service), HTTP-шар (routes), UI (pages/components) і дані (Prisma) розділені. Ключі зберігаються тільки на сервері, зашифровані AES-256-GCM.

---

## 2. Технології

| Шар | Стек |
|---|---|
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 3, Framer Motion, Zustand, React Router 7, react-markdown + remark-gfm + rehype-highlight, lucide-react |
| Backend | Node.js 20+, Fastify 5, TypeScript, Prisma 6 (SQLite для dev / PostgreSQL для prod), Argon2id, Zod |
| Streaming | Server-Sent Events (SSE) через `fetch` + `ReadableStream` |
| Безпека | HttpOnly cookie + Bearer сесії, AES-256-GCM для ключів, rate limiting, CSRF `SameSite=Lax`, валідація Zod, ізоляція даних за `userId`, аудит адмін-дій |
| Тести | Vitest (unit + API integration) |

---

## 3. Встановлення

```bash
# Node.js 20+ обов'язково
npm install
npm install-scripts approve --all   # якщо npm блокує postinstall-скрипти
cp .env.example .env                 # Windows: Copy-Item .env.example .env
```

**Обов'язково згенеруйте секрети для `.env`:**

```bash
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
```

База даних створюється командою `npm run db:push`. Prisma CLI читає `.env` з каталогу `apps/server` — для локальної розробки він уже містить `DATABASE_URL="file:./dev.db"` (обидва `.env` файли gitignored).

---

## 4. Запуск

```bash
npm run db:push      # створити SQLite-БД зі схеми Prisma
npm run dev          # backend :3001 + frontend :5173 одночасно
```

Відкрийте **http://localhost:5173**, зареєструйте акаунт.

Окремо:
```bash
npm run dev:server
npm run dev:web
```

---

## 5. Підключення AI (обов'язково для реальних відповідей)

Є два шляхи:

### A. Через інтерфейс (рекомендовано)
Увійдіть → **Моделі та провайдери** → *Додати провайдера* → вкажіть ключ → **Перевірити з'єднання**. Ключ шифрується та зберігається в БД, клієнту повертається лише `hasApiKey: true`.

Підтримуються реальні адаптери:
- **OpenAI** (`/chat/completions`, SSE)
- **Anthropic** (`/v1/messages`, SSE)
- **Google Gemini** (`streamGenerateContent?alt=sse`)
- **OpenRouter** (OpenAI-сумісний)
- **Ollama** (локальні моделі, `/api/chat`, NDJSON) — ключ не потрібен
- **Власний OpenAI-сумісний API**

### B. Через `.env`
`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY`, `OLLAMA_BASE_URL`.

Після підключення виберіть модель у шапці чату або на головній. Стримінг працює автоматично.

### Що ще потрібно налаштувати (не працює без ключів):

| Функція | Що вказати |
|---|---|
| Google Sign-In | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` |
| Web Search | `SEARCH_PROVIDER=brave\|tavily\|serper` + `SEARCH_API_KEY` |
| Генерація зображень | `IMAGE_PROVIDER=openai` + `IMAGE_API_KEY` |
| Серверні STT/TTS | `OPENAI_API_KEY` (інакше працює Web Speech API браузера) |
| Платежі | ключі Stripe + реалізація checkout (зараз чесний 501) |
| Email-верифікація | SMTP-параметри (у dev токен повертається у відповіді) |
| PostgreSQL (production) | змінити `provider` у `schema.prisma` на `postgresql` |

---

## 6. Можливості

**Реально працюють після підключення моделі:** чат із streaming, Markdown/таблиці/код із підсвіткою, контекст діалогу, 6 режимів + власні, перемикання моделей у чаті, редагування/регенерація/продовження/зупинка, оцінки, закріплення, пошук у діалозі, 12 AI-інструментів, агенти, аналіз документів і зображень (vision-моделі), голосовий ввід/озвучення через браузер, історія з фільтрами та експортом, пам'ять 5 типів, проєкти, плани/ліміти, сповіщення, Settings, профіль, адмін-панель, JWT-подібні сесії з Argon2id.

**Частково / потребує конфігурації:** Google Sign-In, Web Search, генерація зображень, серверні STT/TTS, реальні платежі. Повністю підтримуються PDF, TXT, DOCX, CSV, JSON, XML, MD, XLSX/XLS (via SheetJS) та ZIP (список вмісту); PNG/JPG/WEBP аналізуються vision-моделями.

---

## 7. Збірка та тести

```bash
npm run build          # production build server + web
npm run typecheck      # перевірка типів
npm test               # Vitest: unit + API integration
```

Frontend-artifact: `apps/web/dist`. Backend: `apps/server/dist`.

### Desktop / Mobile (Electron + Android)
Web-версія — основна. Для Windows додано повноцінний Electron-скрипт (`apps/desktop`): tray, splash screen, window controls, production API (`NOINFO_API_URL` / `NOINFO_DESKTOP_URL`, за замовчуванням `http://127.0.0.1:3001`). Бінарні артефакти (NSIS installer + portable EXE) збираються через `electron-builder` у CI (`npm run build:desktop` / `npm run build:desktop:installer` / `npm run build:desktop:portable`). Для Android — нативний Gradle-проєкт (`apps/android`: Kotlin, Jetpack Compose, Material 3, MVVM, Retrofit, Room, DataStore). Фіктивних збірок не створено.

---

## 8. Безпека

Див. [SECURITY.md](SECURITY.md). Ніколи не комітьте `.env` і реальні ключі.

---

## 9. GitHub Release та платформи

Версія продукту в `package.json` (root, server, web), `REPORT.md` та релізних файлах — **1.0.0**. Тег релізу: `v1.0.0`.

**GitHub Releases:** URL буде додано власником репозиторію після підключення remote (`https://github.com/OWNER/REPOSITORY/releases` — заповніть реальними `OWNER` та `REPOSITORY`; посилання не вигадується).

| Платформа | Статус у 1.0.0 |
|---|---|
| Web (сучасні браузери) | Готова — `npm run dev` або деплой `apps/web/dist` + API |
| Windows 10 / 11 | EXE (NSIS installer + portable) збираються CI workflow через Electron (`apps/desktop`) |
| Android | APK та AAB збираються CI workflow через Gradle-проєкт (`apps/android`) |

### Встановлення Windows
Після публікації релізу завантажте `NoInfoAssistant-Setup-1.0.0.exe` (або portable версію) з GitHub Releases і запустіть установник. Бінарні файли генеруються реальним CI-білдом Electron; у локальному середовищі вони не створюються (потрібен Windows runner з electron-builder).

### Встановлення Android
Після публікації релізу завантажте `NoInfoAssistant-1.0.0.apk` і встановіть на пристрій (дозвольте встановлення з невідомих джерел). `NoInfoAssistant-1.0.0.aab` призначений для публікації в **Google Play**. APK/AAB збираються CI workflow через Gradle (`apps/android`); локально вони не створюються (потрібен JDK + Android SDK).

### Скріншоти
Скріншоти будуть додані після реального захоплення зібраного релізу — цей документ не містить вигаданих зображень.

### Ліцензія
MIT — див. [LICENSE](LICENSE). Розробник: **NoInfoTeam**.
