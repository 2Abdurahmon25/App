import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.JWT_ACCESS_SECRET =
  "test-only-signing-secret-with-32-bytes-minimum";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";

const { default: RefreshSession } = await import("../models/RefreshSession.js");
const {
  hashToken,
  hashPasswordResetCode,
  getRefreshCookieOptions,
  getSessionExpiryDate,
  createRefreshSession,
  revokeSessionFamily,
  revokeAllUserSessions,
  hasActiveSessionFamily,
  REFRESH_COOKIE_NAME,
} = await import("../services/tokenService.js");

// tokenService imports the RefreshSession model object once. Mongoose models
// are singletons, so replacing the methods on that object is enough to stub
// persistence without a running MongoDB instance.
const originalMethods = {
  create: RefreshSession.create,
  findOne: RefreshSession.findOne,
  updateMany: RefreshSession.updateMany,
};

let sessions;
let calls;

function matches(document, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    const value = document[key];
    if (
      condition &&
      typeof condition === "object" &&
      !(condition instanceof Date)
    ) {
      if (Object.hasOwn(condition, "$gt")) {
        return new Date(value).getTime() > new Date(condition.$gt).getTime();
      }
      if (Object.hasOwn(condition, "$ne")) {
        return value !== condition.$ne;
      }
    }
    if (value instanceof Date && condition instanceof Date) {
      return value.getTime() === condition.getTime();
    }
    return value === condition;
  });
}

function queryResult(getter) {
  return {
    select() {
      return this;
    },
    lean() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve().then(getter).then(resolve, reject);
    },
  };
}

function resetDb() {
  sessions.length = 0;
  calls.findOne.length = 0;
  calls.create.length = 0;
  calls.updateMany.length = 0;
}

before(() => {
  sessions = [];
  calls = { findOne: [], create: [], updateMany: [] };

  RefreshSession.create = async (data) => {
    calls.create.push(data);
    const document = {
      _id: `session-${sessions.length + 1}`,
      createdAt: new Date(),
      ...data,
    };
    sessions.push(document);
    return document;
  };

  RefreshSession.findOne = (filter) => {
    calls.findOne.push(filter);
    return queryResult(() => sessions.find((session) => matches(session, filter)) || null);
  };

  RefreshSession.updateMany = async (filter, update) => {
    calls.updateMany.push({ filter, update });
    let count = 0;
    for (const session of sessions) {
      if (matches(session, filter)) {
        Object.assign(session, update.$set || {});
        count += 1;
      }
    }
    return { matchedCount: count, modifiedCount: count };
  };
});

after(() => {
  RefreshSession.create = originalMethods.create;
  RefreshSession.findOne = originalMethods.findOne;
  RefreshSession.updateMany = originalMethods.updateMany;
});

test("REFRESH_COOKIE_NAME is academia_refresh", () => {
  assert.strictEqual(REFRESH_COOKIE_NAME, "academia_refresh");
});

test("hashToken returns a SHA-256 hex digest", () => {
  const hash = hashToken("test-refresh-token");
  assert.strictEqual(typeof hash, "string");
  assert.strictEqual(hash.length, 64);
  assert.notStrictEqual(hash, "test-refresh-token");
});

test("hashToken produces the same hash for the same input", () => {
  assert.strictEqual(hashToken("abc"), hashToken("abc"));
  assert.notStrictEqual(hashToken("abc"), hashToken("abd"));
});

test("hashPasswordResetCode returns an HMAC-SHA256 hex digest", () => {
  const hash = hashPasswordResetCode("123456");
  assert.strictEqual(typeof hash, "string");
  assert.strictEqual(hash.length, 64);
});

test("hashPasswordResetCode produces the same hash for the same input", () => {
  assert.strictEqual(
    hashPasswordResetCode("123456"),
    hashPasswordResetCode("123456"),
  );
  assert.notStrictEqual(
    hashPasswordResetCode("123456"),
    hashPasswordResetCode("654321"),
  );
});

test("getRefreshCookieOptions returns httpOnly, path, and sameSite", () => {
  process.env.NODE_ENV = "test";
  const options = getRefreshCookieOptions(false);
  assert.strictEqual(options.httpOnly, true);
  assert.strictEqual(options.path, "/api/auth");
  assert.strictEqual(options.sameSite, "lax");
  assert.strictEqual(options.secure, false);
  assert.strictEqual(options.maxAge, undefined);
});

test("getRefreshCookieOptions sets maxAge when rememberMe is true", () => {
  process.env.NODE_ENV = "test";
  assert.ok(getRefreshCookieOptions(true).maxAge > 0);
});

test("getRefreshCookieOptions sets secure in production and for sameSite=none", () => {
  process.env.NODE_ENV = "production";
  assert.strictEqual(getRefreshCookieOptions(false).secure, true);
  process.env.NODE_ENV = "test";
  process.env.COOKIE_SAME_SITE = "none";
  assert.strictEqual(getRefreshCookieOptions(false).secure, true);
  delete process.env.COOKIE_SAME_SITE;
});

test("getSessionExpiryDate returns a future date, later for rememberMe", () => {
  const short = getSessionExpiryDate(false);
  const long = getSessionExpiryDate(true);
  assert.ok(short instanceof Date && short.getTime() > Date.now());
  assert.ok(long.getTime() > short.getTime());
});

test("createRefreshSession stores a hashed token and returns token data", async () => {
  resetDb();
  const result = await createRefreshSession({
    userId: "user-1",
    familyId: "family-1",
    rememberMe: true,
  });

  assert.strictEqual(typeof result.refreshToken, "string");
  assert.ok(result.refreshToken.length > 20);
  assert.strictEqual(result.tokenHash, hashToken(result.refreshToken));
  assert.strictEqual(result.familyId, "family-1");
  assert.ok(result.expiresAt instanceof Date);
  assert.strictEqual(calls.create.length, 1);
  assert.strictEqual(calls.create[0].user, "user-1");
  assert.strictEqual(calls.create[0].familyId, "family-1");
  assert.strictEqual(calls.create[0].tokenHash, result.tokenHash);
  assert.strictEqual(calls.create[0].rememberMe, true);
  assert.strictEqual(calls.create[0].revokedAt, null);
});

test("createRefreshSession generates a random familyId when not provided", async () => {
  resetDb();
  const first = await createRefreshSession({ userId: "user-1" });
  const second = await createRefreshSession({ userId: "user-1" });
  assert.strictEqual(typeof first.familyId, "string");
  assert.ok(first.familyId.length > 0);
  assert.notStrictEqual(first.familyId, second.familyId);
});

test("revokeSessionFamily revokes only the matching unrevokeed family", async () => {
  resetDb();
  sessions.push(
    { _id: "a", user: "user-1", familyId: "family-1", revokedAt: null },
    { _id: "b", user: "user-1", familyId: "family-2", revokedAt: null },
    { _id: "c", user: "user-2", familyId: "family-1", revokedAt: null },
  );

  await revokeSessionFamily("user-1", "family-1");

  assert.strictEqual(calls.updateMany.length, 1);
  assert.deepEqual(calls.updateMany[0].filter, {
    user: "user-1",
    familyId: "family-1",
    revokedAt: null,
  });
  assert.ok(calls.updateMany[0].update.$set.revokedAt instanceof Date);
  assert.ok(sessions[0].revokedAt instanceof Date);
  assert.strictEqual(sessions[1].revokedAt, null);
  assert.strictEqual(sessions[2].revokedAt, null);
});

test("revokeAllUserSessions revokes all sessions, optionally excepting a family", async () => {
  resetDb();
  await revokeAllUserSessions("user-1");
  assert.deepEqual(calls.updateMany[0].filter, {
    user: "user-1",
    revokedAt: null,
  });

  await revokeAllUserSessions("user-1", { exceptFamilyId: "family-keep" });
  assert.strictEqual(calls.updateMany[1].filter.familyId.$ne, "family-keep");
});

test("hasActiveSessionFamily rejects missing userId or familyId without querying", async () => {
  resetDb();
  for (const args of [["", "family-1"], ["user-1", ""], [null, "family-1"], ["user-1", null]]) {
    assert.strictEqual(await hasActiveSessionFamily(...args), false);
  }
  assert.strictEqual(calls.findOne.length, 0);
});

test("hasActiveSessionFamily queries for a live, unrevoked session", async () => {
  resetDb();
  sessions.push({
    _id: "active",
    user: "user-1",
    familyId: "family-active",
    revokedAt: null,
    expiresAt: new Date(Date.now() + 100000),
  });

  assert.strictEqual(await hasActiveSessionFamily("user-1", "family-active"), true);
  assert.strictEqual(calls.findOne.length, 1);
  assert.deepEqual(calls.findOne[0], {
    user: "user-1",
    familyId: "family-active",
    revokedAt: null,
    expiresAt: { $gt: calls.findOne[0].expiresAt.$gt },
  });
  assert.ok(calls.findOne[0].expiresAt.$gt instanceof Date);
});

test("hasActiveSessionFamily returns false for missing, revoked, or expired sessions", async () => {
  resetDb();
  assert.strictEqual(await hasActiveSessionFamily("user-1", "family-nonexistent"), false);

  sessions.push(
    {
      _id: "revoked",
      user: "user-1",
      familyId: "family-revoked",
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 100000),
    },
    {
      _id: "expired",
      user: "user-1",
      familyId: "family-expired",
      revokedAt: null,
      expiresAt: new Date(Date.now() - 100000),
    },
  );

  assert.strictEqual(await hasActiveSessionFamily("user-1", "family-revoked"), false);
  assert.strictEqual(await hasActiveSessionFamily("user-1", "family-expired"), false);
});
