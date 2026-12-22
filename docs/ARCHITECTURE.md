# Academia System Architecture

```mermaid
flowchart LR
    subgraph Client ["Frontend (React + Vite / Vercel)"]
        UI["React SPA\n(In-Memory Access JWT)"]
        API["API Client\n(fetch + credentials: include)"]
        UI --> API
    end

    subgraph Server ["Backend (Express 5 / Node.js)"]
        MW["Security & Middleware\n(Helmet, CORS, Rate Limit, Zod, Auth)"]
        RT["Routes\n(/api/auth, /api/courses, /api/enrollments,\n/api/teacher, /api/admin, /api/learning)"]
        CT["Controllers"]
        SV["Services\n(tokenService, courseSanitizers,\nlearningSanitizers, courseCoverStorage)"]
        MD["Mongoose Models"]
        MW --> RT --> CT --> SV --> MD
    end

    subgraph Data ["Data & External Services"]
        DB[("MongoDB Replica Set\n(Transactions + TTL Indexes)")]
        SMTP["SMTP / Nodemailer\n(Verification & Reset Codes)"]
        FS["Local Disk\n(/course-covers)"]
    end

    API <-->|"HTTPS JSON + HttpOnly Cookie"| MW
    MD <-->|"Mongoose"| DB
    CT -->|"Send Email"| SMTP
    SV -->|"Read/Write Covers"| FS
```
