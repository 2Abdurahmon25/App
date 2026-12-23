# Academia Telegram Bot

Modular Telegraf-based Telegram companion for **Academia LMS** (no AI functionality).

## Structure

- `src/bot.js` — Bot entry point and command/action registration
- `src/commands/start.js` — `/start` and deep-link account linking (`link_<token>`)
- `src/handlers/` — Role-specific handlers (`studentHandler.js`, `teacherHandler.js`, `adminHandler.js`)
- `src/keyboards/mainKeyboard.js` — Role-aware inline keyboards
- `src/services/apiService.js` — Authenticated HTTP client for Academia backend
- `src/locales/` — Centralized `en.json`, `uz.json`, `ru.json` translations
- `mini-app/index.html` — Telegram Mini App authenticating via `/api/telegram/mini-app/auth`
- `tests/` — Automated unit tests (`node --test tests/*.test.js`)

## Setup

1. Copy `.env.example` to `.env` and fill in `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_SECRET`, and `ACADEMIA_API_URL`.
2. Ensure `TELEGRAM_BOT_SECRET` and `TELEGRAM_BOT_TOKEN` are also set in `edu/backend.env`.
3. Install dependencies and start:
   ```bash
   npm install
   npm start
   ```

## Security

- Bot-to-backend requests use `X-Telegram-Bot-Secret` with timing-safe comparison.
- Account linking uses single-use, 10-minute TTL SHA-256 hashed tokens.
- Mini App `initData` is verified server-side via HMAC-SHA256.
- Teachers have read-only analytics access; admins are verified server-side.
