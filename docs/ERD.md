# Academia Database Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ RefreshSession : "has sessions"
    User ||--o{ Course : "teaches"
    User ||--o{ Enrollment : "enrolls in"
    Course ||--o{ Enrollment : "has enrollments"
    Course ||--o{ Quiz : "contains"
    Course ||--o{ Announcement : "has"
    Course ||--o{ Discussion : "has"
    Course ||--o{ CourseReview : "receives"
    Course ||--o{ LessonNote : "has"
    Course ||--o{ LessonBookmark : "has"
    Quiz ||--o{ QuizAttempt : "has attempts"
    User ||--o{ QuizAttempt : "submits"
    User ||--o{ CourseReview : "writes"
    User ||--o{ LessonNote : "writes"
    User ||--o{ LessonBookmark : "bookmarks"

    User {
        ObjectId _id PK
        string name
        string email UK
        string password
        string role
        boolean emailVerified
        string passwordResetCodeHash
        date passwordResetExpiresAt
        date passwordResetSentAt
        number passwordResetAttempts
        object profile "avatarColor, avatarIcon, bio, theme, language"
    }

    RefreshSession {
        ObjectId _id PK
        ObjectId user FK
        string tokenHash UK
        string familyId
        boolean rememberMe
        date expiresAt "TTL index (expireAfterSeconds: 0)"
        date revokedAt
        date createdAt
    }

    Course {
        ObjectId _id PK
        string title
        string description
        string category
        string difficulty
        string coverImage
        string status "Index: {status, category, difficulty}; {teacher, updatedAt}"
        string difficulty "default: beginner"
        ObjectId teacher FK
        array curriculum "Embedded modules & lessons"
    }

    Enrollment {
        ObjectId _id PK
        ObjectId student FK
        ObjectId course FK "Unique: {student, course}"
        string status
        number progressPercent
        array completedLessons
        array activityLog "Capped at 200 latest entries"
    }

    Quiz {
        ObjectId _id PK
        ObjectId course FK
        ObjectId lesson
        ObjectId teacher FK
        string title
        number timeLimitMinutes
        number maxAttempts
        boolean allowRetry
    }

    QuizAttempt {
        ObjectId _id PK
        ObjectId quiz FK
        ObjectId course FK
        ObjectId student FK
        string status
        number scorePercent
        date submittedAt
    }

    Announcement {
        ObjectId _id PK
        ObjectId course FK
        ObjectId teacher FK
        string title
        string message
        boolean pinned "Index: {course, pinned, createdAt}"
    }

    Discussion {
        ObjectId _id PK
        ObjectId course FK
        ObjectId lesson
        ObjectId author FK
        string message "Index: {course, lesson, createdAt}"
    }

    CourseReview {
        ObjectId _id PK
        ObjectId course FK
        ObjectId student FK "Unique: {course, student}"
        number rating
        string comment
    }

    LessonNote {
        ObjectId _id PK
        ObjectId student FK
        ObjectId course FK
        ObjectId lesson
        string content
    }

    LessonBookmark {
        ObjectId _id PK
        ObjectId student FK
        ObjectId course FK
        ObjectId lesson "Unique: {student, course, lesson}"
    }
```

## Integrity notes

- `User.init()` is awaited at startup so the unique email index is ready before requests are served.
- `QuizAttempt` enforces one active attempt per student/quiz with a partial unique index (`{ student: 1, quiz: 1 }`, `partialFilterExpression: { status: "active" }`); startup reconciliation repairs conflicting legacy indexes.
- `RefreshSession.expiresAt` uses a TTL index (`expireAfterSeconds: 0`).
- Multi-document transactions (course deletion, teacher reassignment, unenrollment) require a MongoDB replica set, including a single-node replica set for local development.
