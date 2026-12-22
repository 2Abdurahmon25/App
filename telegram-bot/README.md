# Academia Telegram Bot

Separate Telegraf service that connects Telegram users to the Academia API.

## Implemented in this branch

- 🇺🇿 Uzbek, 🇷🇺 Russian, and 🇬🇧 English language selection.
- 🔗 Manual account linking with a one-time email code.
- 🎭 Role-aware menus for students, teachers, and administrators.
- 📚 Course listing, student progress, and quiz-result summaries.
- 🤖 General educational AI mode and authorized course-material Q&A.
- 👨‍🏫 Teacher course overview and 🛡️ administrator overview.
- 🔐 Shared-secret authentication between the bot service and Academia API.

## Requirements

- Node.js 20 or newer.
- A Telegram bot token from BotFather.
- The Academia backend running and connected to MongoDB.
- Email delivery configured in the backend.
- An OpenAI API key if AI features are required.

## Setup

1. Copy `.env.example` to `.env` inside this directory.
2. Set `TELEGRAM_BOT_TOKEN`.
3. Generate a random secret of at least 32 characters and set the exact same value as `TELEGRAM_BOT_API_SECRET` in the backend environment and this bot's `.env`.
4. Set `ACADEMIA_API_URL` to the backend API base URL, for example `http://localhost:5000/api`.
5. Set `OPENAI_API_KEY` to enable AI features.
6. From this directory, run `npm install`, then `npm run dev`.

The backend also needs `EMAIL_USER` and `EMAIL_PASS` configured for account-link verification messages. The user must already have a verified Academia email address.

## Backend endpoints

The bot uses the private `/api/telegram` endpoints mounted in the Academia backend. Requests include `x-telegram-bot-secret` and `x-telegram-user-id` headers. Do not expose the shared secret to the frontend or commit real environment files.

## Current limitations

- Telegraf's default in-memory session store is used; sessions and AI conversation context reset when the bot restarts.
- Telegram push notifications, teacher student lists, teacher announcement publishing, and administrator log inspection are not implemented in this initial integration.
- AI requires an active OpenAI API account with available API credits.
- Install dependencies and run the bot/backend tests locally before deployment.
