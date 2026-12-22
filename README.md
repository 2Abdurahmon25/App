# Academia LMS

Academia is a React/Vite learning platform with an Express and MongoDB API.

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
| `NODE_ENV` | No | `development` locally; set to `production` when deployed |
| `PORT` | No | API port; defaults to `5000` |
| `ENABLE_QUICK_ACCOUNT` | No | Development/test-only account shortcut; keep `false` in deployed environments |
| `FRONTEND_ORIGIN` | Yes in production | Exact frontend origin allowed by CORS |
| `JWT_ACCESS_SECRET` | Yes | At least 32 characters; signs access JWTs |
| `JWT_ACCESS_EXPIRES_IN` | No | JWT lifetime; defaults to `15m` |
| `REFRESH_TOKEN_DAYS` | No | Refresh session lifetime, 1–90 days; defaults to `30` |
| `EMAIL_VERIFICATION_TOKEN_HOURS` | No | Verification link lifetime, 1–168 hours; defaults to `24` |
| `PASSWORD_RESET_TOKEN_MINUTES` | No | Password reset code lifetime, 1–120 minutes; defaults to `30` |
| `EMAIL_USER` | Yes for email flows | Nodemailer sender address |
| `EMAIL_PASS` | Yes for email flows | SMTP/Gmail app password |
| `MONGO_DNS_SERVER` | No | Optional DNS resolver for MongoDB SRV lookups |

In local development, the frontend calls `/api` on its own origin and Vite proxies those requests to `http://localhost:5000`. If the API uses a different local address, set `VITE_API_PROXY_TARGET` in `.env`. For production, set `VITE_API_URL` to the deployed API base URL including `/api` (for example, `https://api.example.com/api`) before building the frontend, and set `FRONTEND_ORIGIN` in `backend.env` to the exact frontend origin. `VITE_API_URL` must be a root-relative path or an `http://` or `https://` URL; filesystem URLs such as `file:///...` are not valid API URLs. The production frontend/API must also be configured to allow credentialed requests and the refresh-cookie policy described below.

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

## Demo data

With a non-production `NODE_ENV` and a configured `MONGO_URI`, create sample accounts, published courses and lessons, enrollments, a quiz, announcements, and discussions:

```bash
npm --prefix backend run seed
```

The script is idempotent. To remove and recreate only its own demo users and records, run:

```bash
npm --prefix backend run seed -- --reset
```

It prints the demo login credentials after seeding. The default development password is `AcademiaDemo2026!` for these sample accounts:

| Role | Email |
| --- | --- |
| Admin | `admin@academia.local` |
| Teacher | `teacher@academia.local` |
| Student | `student1@academia.local` |
| Student | `student2@academia.local` |

These are local demonstration credentials, not production credentials. The script refuses to run when `NODE_ENV=production`.

## Authentication architecture

- Public registration continues to create `student` accounts and hash passwords with bcryptjs. A cryptographically random verification token is emailed as a frontend link; MongoDB stores only its SHA-256 hash and expiry.
- `POST /api/auth/quick-account` is disabled unless `ENABLE_QUICK_ACCOUNT=true` and `NODE_ENV` is `development` or `test`; it always returns `404` in production and when `NODE_ENV` is unset.
- Email verification consumes an unexpired token and marks the existing `emailVerified` field true. Resending uses an account cooldown plus IP rate limiting. Responses avoid revealing whether an email belongs to an account.
- Login uses a generic credential error and refuses unverified accounts. It returns a short-lived HS256 access JWT and sets a random refresh token in an HttpOnly cookie. The refresh token is never returned in JSON or stored raw.
- Refresh tokens are hash-stored in MongoDB, rotated on every refresh, and grouped into families. Expired token records are pruned while active sessions are preserved; revoked tokens remain until their original expiry so reuse can be detected. A refresh arriving within the 10-second simultaneous-request grace window reuses the active family without clearing its cookie; later reuse revokes the family. Logout revokes the family; password reset invalidates existing access tokens and refresh sessions.
- The browser keeps the access JWT in React memory only. On reload, it exchanges the HttpOnly refresh cookie for a new access JWT. Refresh cookies use `SameSite=Lax`, `Path=/api/auth`, and `Secure` in production.
- Authentication middleware validates the JWT signature, issuer, audience, algorithm, and expiry, then confirms its refresh-session family is still active; it loads safe user fields and attaches them to `req.user`. Role authorization supports `student`, `teacher`, and `admin`. Legacy stored `instructor` roles are presented as `teacher`.
- Helmet, exact-origin credentialed CORS, request-size limits, validation, and endpoint rate limits are enabled. Rate-limit counters are stored in MongoDB (`ratelimits` collection with a TTL index) so limits are shared across API instances.

## Authentication API

All endpoints are prefixed with `/api/auth`. JSON requests use `Content-Type: application/json`.

| Method and path | Authentication | Purpose |
| --- | --- | --- |
| `POST /register` | Public | Create an unverified student account and send a verification link |
| `POST /quick-account` | Development/test only | Create a verified test account when `ENABLE_QUICK_ACCOUNT=true` |
| `POST /verify-email` | Public | Verify using `{ "token": "..." }` |
| `POST /resend-verification` | Public | Request another verification link using `{ "email": "..." }` |
| `POST /login` | Public | Authenticate with `{ "email": "...", "password": "...", "rememberMe": false }` |
| `POST /refresh` | Refresh cookie | Rotate refresh session and return an access JWT |
| `POST /logout` | Refresh cookie | Revoke the current refresh-token family |
| `GET /me` | Bearer access JWT | Return the authenticated safe user |
| `PATCH /profile` | Bearer access JWT | Update the account name and/or profile customization using `{ "name": "...", "profile": { "avatarColor": "violet", "avatarIcon": "♟️", "bio": "...", "theme": "dark", "language": "en" } }`; values are whitelist-validated and returned on `user.profile` |
| `PATCH /password` | Bearer access JWT | Change the password using `{ "currentPassword": "...", "newPassword": "..." }` and revoke other refresh sessions |
| `POST /forgot-password` | Public | Request a reset code using `{ "email": "..." }` |
| `POST /reset-password` | Public | Set a new password with `{ "email": "...", "code": "123456", "password": "..." }` |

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
Cookie: academia_refresh=<browser-managed>
```

```http
GET /api/auth/me
Authorization: Bearer <short-lived-access-token>
```

The refresh response has the same `accessToken` and `user` JSON shape as login and rotates the cookie. Logout revokes the refresh family and clears its cookie:

```http
POST /api/auth/logout
Cookie: academia_refresh=<browser-managed>
```

Password reset requests always return a generic response whether or not a verified account exists. A verified account receives a six-digit reset code by email. Codes expire according to `PASSWORD_RESET_TOKEN_MINUTES`, are single-use, and allow at most five attempts. Changing a password revokes existing sessions. `POST /logout` is idempotent and clears the refresh cookie.

Request a password reset and submit the code from the email:

```http
POST /api/auth/forgot-password
Content-Type: application/json

{ "email": "jordan@example.com" }
```

```http
POST /api/auth/reset-password
Content-Type: application/json

{
  "email": "jordan@example.com",
  "code": "123456",
  "password": "a-new-strong-password"
}
```

## Course API

Courses are stored in MongoDB with a title, description, category, difficulty, cover filename, learning objectives, curriculum modules and lessons, publication status, instructor reference (`teacher`), and created/updated timestamps. Existing courses remain published by default; the course management screen creates new courses as drafts. Public catalog/detail requests exclude drafts. Teachers manage only their own courses, while administrators can manage any course and assign it to an instructor.

All endpoints are prefixed with `/api/courses`:

| Method and path | Authentication | Purpose |
| --- | --- | --- |
| `GET /` | Public | Search, filter, sort, count, and paginate published courses |
| `GET /manage` | Teacher or admin | List courses the caller may manage |
| `GET /manage/instructors` | Admin | List assignable teacher/instructor accounts |
| `GET /:courseId` | Public | Read a published course |
| `POST /` | Teacher or admin | Create a course; admins must provide `instructorId` |
| `PUT /:courseId` | Owning teacher or admin | Replace required course title and description |
| `PATCH /:courseId` | Owning teacher or admin | Update one or more course fields |
| `DELETE /:courseId` | Owning teacher or admin | Delete a course and its stored cover |

Course input supports `title`, `description`, `category`, `difficulty` (`beginner`, `intermediate`, or `advanced`), `status` (`draft` or `published`), `learningObjectives`, and `curriculum`. Curriculum is an array of modules; each module has a title, optional description, and lessons with optional preserved `_id` values, descriptions, durations, content, video URLs, objectives, practice instructions, takeaways, resources, status, and order. Module and lesson IDs are matched to the existing curriculum during updates, so reordering does not replace subdocuments or lose their rich lesson data. Titles are limited to 120 characters, descriptions to 5,000, categories to 60, and the API also bounds the number and size of modules, lessons, and objectives. Teacher ownership is taken from the authenticated session; a teacher cannot select another owner.

The public catalog accepts `search`, `category`, `difficulty`, `sort` (`newest`, `oldest`, `title`, or `popular`), `page`, and `limit` query parameters. Filtering, sorting, counting, and pagination run in MongoDB; the response includes available categories/difficulties and pagination metadata. Public course responses contain only published lesson outlines, never lesson content, resources, practice instructions, private video URLs, or teacher email addresses. Course deletion removes its quizzes, attempts, announcements, discussions, notes, bookmarks, and enrollments in one transaction. Admin reassignment updates the teacher reference on existing quizzes and announcements as well.

Course create/update requests may use JSON when no image is uploaded. To upload a cover, send `multipart/form-data` with the course fields and an optional `coverImage` file. The API accepts JPEG, PNG, and WebP files up to 5 MB, verifies the image signature, and stores them under generated names in `backend/uploads/course-covers`; MongoDB stores only the generated filename. Covers are served from `/course-covers/:filename`; Vite proxies this path to the API during local development. Deployments using local-disk uploads must provide a persistent volume for that directory.

Invalid input or IDs return `400`; oversized image uploads return `413`; missing, draft, or unauthorized-to-manage courses return `404`. The React management page is available at `/manage/courses` for authenticated teachers and administrators.

## Administrator workspace

The admin-only workspace at `/admin/dashboard` shows platform statistics and paginated, searchable user, teacher, and course directories. Teacher rows include their course counts, and course rows link to the existing course-management screen. The endpoints require an authenticated administrator:

| Method and path | Purpose |
| --- | --- |
| `GET /api/admin/dashboard` | Platform user, course, and enrollment statistics |
| `GET /api/admin/users` | Search/filter users with `role`, `search`, `page`, and `limit` query parameters |
| `GET /api/admin/teachers` | Search and paginate teacher accounts, including each teacher's course count |
| `GET /api/admin/courses` | Search/filter courses with `status`, `search`, `page`, and `limit` query parameters |
| `PATCH /api/admin/users/:userId/role` | Set a student/teacher role; administrators cannot be changed |
| `PATCH /api/admin/courses/:courseId/status` | Publish or unpublish a course |

The admin workspace supports inline role changes and course publication controls; successful changes refresh the dashboard statistics. On the student dashboard, completed enrollments receive printable certificates, and lesson videos use provider embeds only for HTTPS YouTube/Vimeo links. Account name and password changes are available at `/settings`.

## Learning content, quizzes, and student tools

The learning API is available below `/api/learning`. Teacher and admin routes require bearer authentication and ownership checks; student routes additionally require an active course enrollment.

| Method and path | Role | Purpose |
| --- | --- | --- |
| `PATCH /courses/:courseId/lessons/:lessonId` | Teacher/admin | Update rich lesson content, resources, objectives, and publication state |
| `GET /courses/:courseId/quizzes/manage` | Teacher/admin | List quizzes owned for a course |
| `POST /courses/:courseId/quizzes` | Teacher/admin | Create a quiz |
| `PATCH /courses/:courseId/quizzes/:quizId` | Teacher/admin | Update a quiz |
| `DELETE /courses/:courseId/quizzes/:quizId` | Teacher/admin | Delete a quiz and its attempts |
| `GET /courses/:courseId/quizzes` | Student | List published quizzes for an enrolled course |
| `GET /courses/:courseId/quizzes/:quizId` | Student | Read a published quiz without answer keys |
| `POST /courses/:courseId/quizzes/:quizId/start` | Student | Start an attempt and record its server-side start time |
| `POST /courses/:courseId/quizzes/:quizId/attempts` | Student | Submit answers for server-side scoring |
| `GET /courses/:courseId/quiz-analytics` | Teacher/admin | View attempt, pass, and per-student analytics |
| `GET,POST,PATCH,DELETE /courses/:courseId/announcements...` | Teacher/admin | Manage course announcements |
| `GET /courses/:courseId/announcements` | Student | Read announcements for enrolled courses |
| `GET,POST /courses/:courseId/lessons/:lessonId/discussions` | Student/teacher/admin | Read or create lesson questions and replies |
| `DELETE /courses/:courseId/discussions/:discussionId` | Teacher/admin | Remove inappropriate course discussions |
| `GET,POST,PATCH,DELETE /courses/:courseId/.../notes` | Student | Manage private lesson notes |
| `POST /courses/:courseId/lessons/:lessonId/bookmark` | Student | Add or remove a lesson bookmark |
| `GET /bookmarks` | Student | List the student's bookmarked lessons |

Quiz answer keys are stored in MongoDB but omitted from normal quiz responses. Submission scores and pass/fail results are calculated by the server. Attempt limits, retry settings, published-state checks, course enrollment, and course ownership are enforced on the API.

Quiz attempt restrictions are server-authoritative. The quiz start endpoint creates a server-tracked active attempt, submissions are counted only after successful server processing, `allowRetry` and `maxAttempts` are checked before submission, and an optional `timeLimitMinutes` is checked against the server start time rather than the browser timer. Expired attempts return `410`; exhausted or retry-disabled attempts return `409`. Answer keys and `isCorrect` flags are omitted from public quiz and student-dashboard responses.

Students must explicitly call `POST /api/learning/courses/:courseId/quizzes/:quizId/start` before submission. `POST /.../:quizId/attempts` rejects requests without an active attempt and never creates a replacement attempt. Submission atomically leases the active attempt before scoring. A lease left by a crashed process can be reclaimed after two minutes; the original server start time, retry setting, and attempt limits are rechecked before accepting the submission. Timed-out attempts expire instead of receiving a fresh timer.

At API startup, after MongoDB connects and before the server listens, the application normalizes any duplicate active attempts (keeps the earliest-started attempt and marks the others expired), recovers legacy `submitting` records, and explicitly creates/verifies the unique partial index on `{ student: 1, quiz: 1 }` where `status` equals `"active"`. This equality-only partial filter is compatible with MongoDB 3.2+ and avoids relying on `$in` support in partial-index expressions. Startup fails if the index cannot be created. Active submissions renew their two-minute lease every 30 seconds; a crashed process can be recovered after the lease expires, without resetting the original attempt timer or retry counters. Before deploying this startup migration to a multi-instance installation, stop all old API instances and back up the database; then start the new version so all instances use the verified index. No separate manual index command is required.

## Enrollment system

All course enrollments in Academia are free and require an authenticated `student` account. Students may enroll only in published courses. Enrollments are stored in MongoDB (`Enrollment` model) with a `student` reference (`User`), a `course` reference (`Course`), an `enrolledAt` timestamp, and a `status` (`"active"`). A unique compound index on `{ student: 1, course: 1 }` prevents duplicate enrollments; repeated requests return `409`.

All endpoints are prefixed with `/api/enrollments` and require a valid bearer access token with the `student` role:

| Method and path | Authentication | Purpose |
| --- | --- | --- |
| `POST /:courseId` | Student | Enroll the authenticated student in a course for free |
| `GET /my` | Student | List the authenticated student's enrolled courses |
| `GET /:courseId/status` | Student | Check whether the authenticated student is enrolled |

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

## Testing

Run backend endpoint tests:

```bash
npm --prefix backend test
```

The tests start the Express app on a temporary local port and stub the Mongoose model and Nodemailer transport. They cover successful registration and email-link verification, invalid and expired verification, resend cooldown, verified/unverified login, invalid credentials, protected-route access, refresh rotation, simultaneous refresh and replay revocation, logout, generic forgot-password responses, reset-code hashing, invalid attempts, attempt limits, expiry, reuse prevention, and successful password reset. Course, enrollment, and learning tests similarly use model/session mocks. These tests do not send real emails or modify the configured MongoDB database; they do not prove transaction, index, or concurrency behavior against a live MongoDB server.

Run frontend validation:

```bash
npm run lint
npm run build
```

## Deployment notes

Use a MongoDB replica set (including a single-node replica set for local deployments) because course deletion and reassignment use transactions. A standalone MongoDB server will not support these operations. Back up the database before deploying schema/index startup changes. Use HTTPS, strong unique secrets, set `NODE_ENV=production`, keep `ENABLE_QUICK_ACCOUNT=false`, and configure an exact production `FRONTEND_ORIGIN`. The quick-account endpoint additionally requires a development or test runtime, so it remains unavailable in production even if its flag is accidentally enabled. The frontend and API should be on the same site for `SameSite=Lax` refresh cookies. If deploying across sites, review the cookie `SameSite` policy and add explicit CSRF protection before changing it. Never trust public registration to assign elevated roles; assign teacher/admin roles through a trusted administrative process.

## Known integration gaps

The current repository does not include a working Telegram bot integration (the `telegraf` dependency is unused). OpenAPI documentation is available at `/api/docs.json` and `/api/docs`. Backend tests use mocked models; a separately configured MongoDB replica-set test database and integration suite are still needed to verify real transactions, indexes, and concurrent requests.

## Architecture & Database Docs

- [System Architecture](docs/ARCHITECTURE.md)
- [Database ERD](docs/ERD.md)

## Authentication & Token Strategy

Academia uses short-lived HS256 access JWTs stored in JavaScript memory alongside opaque, SHA-256-hashed rotating refresh tokens stored in an `HttpOnly` cookie (`academia_refresh`) and tracked in the `RefreshSession` collection with family-based reuse revocation. Keeping access tokens in memory prevents XSS-based token exfiltration from `localStorage`, while rotating `HttpOnly` refresh sessions with `Origin`/`Referer` checks on `/api/auth/refresh` and `/api/auth/logout` protects against CSRF and token replay.

## Split-Origin Production Deployment

When deploying the frontend (e.g., Vercel with `vercel.json` SPA fallback) and backend on different domains:

- Set `NODE_ENV=production`
- Set `FRONTEND_ORIGIN` to the exact frontend origin(s), comma-separated (e.g., `https://app.example.com`)
- Set `COOKIE_SAME_SITE=none` so the `HttpOnly` refresh cookie is sent cross-origin over HTTPS; this also enables the double-submit `academia_csrf` cookie and `X-CSRF-Token` header check on `/api/auth/refresh` and `/api/auth/logout`
- Set `PASSWORD_RESET_HMAC_SECRET` (at least 32 characters, separate from `JWT_ACCESS_SECRET`)
- Use a MongoDB replica set (e.g., MongoDB Atlas) so multi-document transactions in course deletion, teacher reassignment, and unenrollment succeed.

## Database Transactions & Integration Tests

Multi-document mutations use MongoDB transactions (`withTransaction`). For local development, run MongoDB as a single-node replica set:

```bash
mongod --replSet rs0 --dbpath ./data/db
# In mongosh:
rs.initiate()
```

Run real MongoDB integration tests (uses `mongodb-memory-server` replica set, or `MONGODB_TEST_URI` if set):

```bash
npm --prefix backend run test:integration
```
