# Edu LMS

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB running locally, or a MongoDB connection string

## Configure the app

1. Copy `.env.example` to `.env` in this directory.
2. Copy `backend.env.example` to `backend.env` in this directory.
3. Set `MONGO_URI` in `backend.env` to your MongoDB connection string. Keep this file private; it is ignored by Git.
4. Set `VITE_API_URL` in the root `.env` if the API is not at `http://localhost:5000/api`.
5. Set `FRONTEND_ORIGIN` in `backend.env` to the frontend's exact origin when it differs from `http://localhost:5173`.
6. If the system DNS resolver cannot look up MongoDB SRV records, set `MONGO_DNS_SERVER=1.1.1.1` in `backend.env`. This uses Cloudflare DNS for lookups made by the backend process.

## Install and start

In one terminal:

```powershell
cd backend
npm install
npm run dev
```

In another terminal:

```powershell
npm install
npm run dev
```

Open the frontend URL printed by Vite (normally `http://localhost:5173`) and visit `/create-account`. The API connects to MongoDB before it starts listening on port 5000.

## Registration API

`POST /api/auth/register` accepts JSON containing `name`, `email`, and `password`. For example:

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "examplepassword"
}
```

It returns `201` with a safe user summary on success; `400` for invalid input; `409` if the email is already registered; and `429` when the registration rate limit is reached. Password hashes are never included in responses.

Public registration always creates a `student` account. Roles with elevated privileges must be assigned through a separate trusted administrative process.

Run backend tests from the `backend` directory with `npm test`. The automated tests cover validation, duplicate handling, password hashing, and the public role assignment.

## Production

Set strong private environment values, allow only the production frontend origin, and serve the frontend and API over HTTPS. The in-memory rate limiter is suitable for a single API instance; use a shared store if deploying multiple instances.
