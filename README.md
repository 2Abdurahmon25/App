# EduFlow LMS

EduFlow is a React/Vite learning platform with an Express and MongoDB API.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB (local or hosted)
- Gmail SMTP credentials, or an equivalent configured Nodemailer transport

## Install and configure

```bash
npm install
npm --prefix backend install
```

Copy `.env.example` to `.env` and `backend.env.example` to `backend.env` in the project root. Keep both private files out of version control.

Set the following in `backend.env`:

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection string |
| `PORT` | No | API port; defaults to `5000` |
| `FRONTEND_ORIGIN` | Yes in production | Exact frontend origin allowed by CORS |
| `JWT_ACCESS_SECRET` | Yes | At least 32 characters; signs access JWTs |
| `JWT_ACCESS_EXPIRES_IN` | No | JWT lifetime; defaults to `15m` |
| `REFRESH_TOKEN_DAYS` | No | Refresh session lifetime, 1–90 days; defaults to `30` |
| `EMAIL_VERIFICATION_TOKEN_HOURS` | No | Verification link lifetime, 1–168 hours; defaults to `24` |
| `PASSWORD_RESET_TOKEN_MINUTES` | No | Reset link lifetime, 1–120 minutes; defaults to `30` |
| `EMAIL_USER` | Yes for email flows | Nodemailer sender address |
| `EMAIL_PASS` | Yes for email flows | SMTP/Gmail app password |
| `MONGO_DNS_SERVER` | No | Optional DNS resolver for MongoDB SRV lookups |

In local development, the frontend calls `/api` on its own origin and Vite proxies those requests to `http://localhost:5000`. If the API uses a different local address, set `VITE_API_PROXY_TARGET` in `.env`. For production, set `VITE_API_URL` to the deployed API base URL including `/api` (for example, `https://api.example.com/api`) before building the frontend, and set `FRONTEND_ORIGIN` in `backend.env` to the exact frontend origin. The production frontend/API must also be configured to allow credentialed requests and the refresh-cookie policy described below.

Generate a signing secret locally instead of reusing an email or database password:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Copy the output into `JWT_ACCESS_SECRET`. Never put backend secrets in the frontend `.env`; only `VITE_API_URL` is exposed to Vite. Its local default is `/api`.

Run the API and frontend together:

```bash
npm run dev
```

The API connects to MongoDB before it starts listening. You can also use `npm run dev:api` and `npm run dev:web` in separate terminals.

## Authentication architecture

- Public registration continues to create `student` accounts and hash passwords with bcryptjs. A cryptographically random verification token is emailed as a frontend link; MongoDB stores only its SHA-256 hash and expiry.
- Email verification consumes an unexpired token and marks the existing `emailVerified` field true. Resending uses an account cooldown plus IP rate limiting. Responses avoid revealing whether an email belongs to an account.
- Login uses a generic credential error and refuses unverified accounts. It returns a short-lived HS256 access JWT and sets a random refresh token in an HttpOnly cookie. The refresh token is never returned in JSON or stored raw.
- Refresh tokens are hash-stored in MongoDB, rotated on every refresh, and grouped into families. Reuse of a revoked token revokes the active family. Logout revokes the family; password reset invalidates existing access tokens and refresh sessions.
- The browser keeps the access JWT in React memory only. On reload, it exchanges the HttpOnly refresh cookie for a new access JWT. Refresh cookies use `SameSite=Lax`, `Path=/api/auth`, and `Secure` in production.
- Authentication middleware validates the JWT signature, issuer, audience, algorithm, and expiry, then confirms its refresh-session family is still active; it loads safe user fields and attaches them to `req.user`. Role authorization supports `student`, `teacher`, and `admin`. Legacy stored `instructor` roles are presented as `teacher`.
- Helmet, exact-origin credentialed CORS, request-size limits, validation, and endpoint rate limits are enabled. The in-memory rate limiter is for a single API instance; use a shared store when scaling horizontally.

## Authentication API

All endpoints are prefixed with `/api/auth`. JSON requests use `Content-Type: application/json`.

| Method and path | Authentication | Purpose |
| --- | --- | --- |
| `POST /register` | Public | Create an unverified student account and send a verification link |
| `POST /verify-email` | Public | Verify using `{ "token": "..." }` |
| `POST /resend-verification` | Public | Request another verification link using `{ "email": "..." }` |
| `POST /login` | Public | Authenticate with `{ "email": "...", "password": "...", "rememberMe": false }` |
| `POST /refresh` | Refresh cookie | Rotate refresh session and return an access JWT |
| `POST /logout` | Refresh cookie | Revoke the current refresh-token family |
| `GET /me` | Bearer access JWT | Return the authenticated safe user |
| `POST /forgot-password` | Public | Request a reset link using `{ "email": "..." }` |
| `POST /reset-password` | Public | Set a new password with `{ "token": "...", "password": "..." }` |

Example registration:

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "Jordan Lee",
  "email": "jordan@example.com",
  "password": "a-strong-password"
}
```

Successful registration returns `201` and a safe user summary. The verification email link points to `/verify-email?token=...`; the frontend submits the token to `POST /api/auth/verify-email`. Expired and invalid tokens return `400`; a previously verified email returns `200` without changing state.

Verify the emailed link and request another verification email:

```http
POST /api/auth/verify-email
Content-Type: application/json

{ "token": "<verification-token-from-email>" }
```

```http
POST /api/auth/resend-verification
Content-Type: application/json

{ "email": "jordan@example.com" }
```

Login:

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "jordan@example.com",
  "password": "a-strong-password",
  "rememberMe": true
}
```

Example login response:

```json
{
  "accessToken": "<short-lived JWT>",
  "user": {
    "id": "<user id>",
    "name": "Jordan Lee",
    "email": "jordan@example.com",
    "role": "student"
  }
}
```

The refresh credential is delivered only in the `Set-Cookie` header. Send cookies on API requests (`credentials: "include"` in browser fetch); send the access token as `Authorization: Bearer <accessToken>` to protected endpoints. Invalid credentials return `401`; an unverified account returns `403`; missing, invalid, or expired access tokens return `401`.

Refresh the session and read the authenticated user:

```http
POST /api/auth/refresh
Cookie: eduflow_refresh=<browser-managed>
```

```http
GET /api/auth/me
Authorization: Bearer <short-lived-access-token>
```

The refresh response has the same `accessToken` and `user` JSON shape as login and rotates the cookie. Logout revokes the refresh family and clears its cookie:

```http
POST /api/auth/logout
Cookie: eduflow_refresh=<browser-managed>
```

Password reset requests always return a generic response whether or not a verified account exists. Reset links expire, are single-use, and changing a password revokes sessions. `POST /logout` is idempotent and clears the refresh cookie.

Request a password reset and consume the link from the email:

```http
POST /api/auth/forgot-password
Content-Type: application/json

{ "email": "jordan@example.com" }
```

```http
POST /api/auth/reset-password
Content-Type: application/json

{
  "token": "<password-reset-token-from-email>",
  "password": "a-new-strong-password"
}
```

## Course API

Courses are stored in MongoDB with a title, description, category, teacher reference, and timestamps. Optional learning metadata includes `thumbnail`, `difficulty` (`beginner`, `intermediate`, `advanced`), `estimatedDuration` (minutes), `learningOutcomes`, `requirements`, and an embedded `curriculum` of sections and lessons. Category is optional and defaults to `Umumiy`. Course listing and detail reads are public. Creating, editing, and deleting courses require a bearer access token for a `teacher`; teachers can only edit or delete courses they own. The owner is assigned from the authenticated user and cannot be supplied in the request body. The API also stores the teacher’s display name on the course for public instructor display.

All endpoints are prefixed with `/api/courses`:

| Method and path | Authentication | Purpose |
| --- | --- | --- |
| `GET /` | Public | List courses, newest first |
| `GET /mine` | Teacher | List courses owned by the authenticated teacher |
| `GET /:courseId` | Public | Read one course, including curriculum |
| `POST /` | Teacher | Create a course |
| `PUT /:courseId` | Owning teacher | Replace title and description (plus optional metadata) |
| `PATCH /:courseId` | Owning teacher | Update any course field |
| `DELETE /:courseId` | Owning teacher | Delete a course |

Course creation and replacement require `{ "title": "...", "description": "..." }`, and may include `category`, `thumbnail`, `difficulty`, `estimatedDuration`, `learningOutcomes`, `requirements`, and `curriculum`. Titles are limited to 120 characters, descriptions to 5,000, categories to 60, thumbnails to 500, and outcome/requirement lists to 20 non-empty items. Partial updates accept at least one of the fields. Invalid input or IDs return `400`; missing courses and courses owned by another teacher return `404`.

A curriculum is an array of sections, each with a title and an ordered `lessons` array. Each lesson has a title, optional description, optional content, and optional duration in minutes. Existing section and lesson `_id` values can be sent back during an update so student progress remains attached to the same lessons.

```json
{
  "title": "Frontend asoslari",
  "description": "HTML, CSS va JavaScript asoslari.",
  "category": "Dasturlash",
  "difficulty": "beginner",
  "estimatedDuration": 320,
  "learningOutcomes": ["HTML tuzilmasini yozish"],
  "requirements": ["Kompyuter va internet"],
  "curriculum": [
    {
      "title": "Kirish",
      "lessons": [
        {
          "title": "Kurs bilan tanishuv",
          "description": "Kurs maqsadi",
          "content": "Ushbu darsda kurs tuzilmasi bilan tanishamiz.",
          "duration": 12
        }
      ]
    }
  ]
}
```

## Enrollment system

All course enrollments in EduFlow are free and require an authenticated `student` account. Enrollments are stored in MongoDB (`Enrollment` model) with a `student` reference (`User`), a `course` reference (`Course`), an `enrolledAt` timestamp, a `status` (`"active"`), and learning progress: `completedLessons` (lesson `_id` references), `lastLessonId`, and `lastAccessedAt`. A unique compound index on `{ student: 1, course: 1 }` prevents duplicate enrollments.

All endpoints are prefixed with `/api/enrollments` and require a valid bearer access token with the `student` role:

| Method and path | Authentication | Purpose |
| --- | --- | --- |
| `POST /:courseId` | Student | Enroll the authenticated student in a course for free |
| `GET /my` | Student | List the authenticated student's enrolled courses |
| `GET /:courseId/status` | Student | Check enrollment and return progress fields |
| `PATCH /:courseId/progress` | Enrolled student | Record lesson access and/or completion |

Example enrollment request and response:

```http
POST /api/enrollments/64c000000000000000000010
Authorization: Bearer <access-token>
```

```json
{
  "message": "Kursga muvaffaqiyatli yozildingiz.",
  "enrollment": {
    "_id": "64c000000000000000000101",
    "student": "64c000000000000000000001",
    "course": "64c000000000000000000010",
    "status": "active",
    "enrolledAt": "2026-12-08T15:00:00.000Z"
  }
}
```

Example status check response:

```http
GET /api/enrollments/64c000000000000000000010/status
Authorization: Bearer <access-token>
```

```json
{
  "enrolled": true,
  "enrollment": {
    "_id": "64c000000000000000000101",
    "student": "64c000000000000000000001",
    "course": "64c000000000000000000010",
    "status": "active",
    "enrolledAt": "2026-12-08T15:00:00.000Z"
  }
}
```

Example my-enrollments response:

```http
GET /api/enrollments/my
Authorization: Bearer <access-token>
```

```json
{
  "enrollments": [
    {
      "_id": "64c000000000000000000101",
      "student": "64c000000000000000000001",
      "status": "active",
      "enrolledAt": "2026-12-08T15:00:00.000Z",
      "course": {
        "_id": "64c000000000000000000010",
        "title": "Web Dasturlash",
        "description": "HTML, CSS va JavaScript asoslari",
        "category": "Dasturlash"
      }
    }
  ]
}
```

Invalid course IDs return `400`, nonexistent courses return `404`, duplicate enrollment attempts return `409`, unauthenticated requests return `401`, and non-student roles return `403`.

Record lesson access or completion:

```http
PATCH /api/enrollments/64c000000000000000000010/progress
Authorization: Bearer <access-token>
Content-Type: application/json

{ "lessonId": "64c000000000000000000021", "completed": true }
```

Omit `completed` to only update the last-accessed lesson. The response returns the updated `enrollment` and a computed `progress` summary (`totalLessons`, `completedLessons`, `percent`, `lastLessonId`). Lessons must exist in the course curriculum and the student must be enrolled; otherwise the API returns `404` or `403`.

## Testing

Run backend endpoint tests:

```bash
npm --prefix backend test
```

The tests start the Express app on a temporary local port and stub the Mongoose model and Nodemailer transport. They cover successful registration and email-link verification, invalid and expired verification, resend cooldown, verified/unverified login, invalid credentials, protected-route access, refresh rotation and replay revocation, logout, forgot password, successful password reset, expired/reused reset tokens, course metadata and curriculum validation, owner-only teacher listing, enrollment isolation, and lesson progress access/completion. They do not send real emails or modify the configured MongoDB database.

## Frontend routes

| Route | Purpose |
| --- | --- |
| `/` | Homepage with platform overview, catalog, FAQ |
| `/courses/:courseId` | Full course overview and free enrollment |
| `/learn/:courseId/:lessonId` | Lesson player with curriculum sidebar and progress |
| `/dashboard` | Student progress dashboard or teacher course workspace |
| `/login`, `/create-account` | Authentication |
| `/verify-email`, `/forgot-password`, `/reset-password` | Account recovery and verification |

Students can browse courses, enroll for free, open the curriculum, study lessons, mark lessons complete, and resume their last accessed lesson. Teachers get a separate workspace to create, edit, and delete their own courses and manage sections and lessons. All writes go through the existing authenticated API; role and ownership checks remain server-side.

Run frontend validation:

```bash
npm run lint
npm run build
```

## Deployment notes

Use HTTPS, strong unique secrets, and an exact production `FRONTEND_ORIGIN`. The frontend and API should be on the same site for `SameSite=Lax` refresh cookies. If deploying across sites, review the cookie `SameSite` policy and add explicit CSRF protection before changing it. Never trust public registration to assign elevated roles; assign teacher/admin roles through a trusted administrative process.
