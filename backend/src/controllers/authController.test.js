import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

process.env.JWT_ACCESS_SECRET =
  "test-only-signing-secret-with-32-bytes-minimum";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.EMAIL_USER = "sender@example.com";
process.env.EMAIL_PASS = "test-email-password";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";
process.env.ENABLE_QUICK_ACCOUNT = "true";

const [
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: transporter },
] = await Promise.all([
  import("../app.js"),
  import("../models/User.js"),
  import("../models/RefreshSession.js"),
  import("../config/nodemailer.js"),
]);

const users = [];
const sessions = [];
const sentEmails = [];
const originalMethods = {
  findOne: User.findOne,
  findOneAndUpdate: User.findOneAndUpdate,
  findById: User.findById,
  create: User.create,
  updateOne: User.updateOne,
  sessionCreate: RefreshSession.create,
  sessionFindOne: RefreshSession.findOne,
  sessionFindById: RefreshSession.findById,
  sessionFindOneAndUpdate: RefreshSession.findOneAndUpdate,
  sessionUpdateMany: RefreshSession.updateMany,
  sendMail: transporter.sendMail,
};
let server;
let baseUrl;

function getPathValue(object, path) {
  return path.split(".").reduce((value, part) => {
    if (Array.isArray(value)) {
      return value.map((entry) => entry?.[part]);
    }
    return value?.[part];
  }, object);
}

function conditionMatches(value, condition) {
  if (
    condition &&
    typeof condition === "object" &&
    !(condition instanceof Date)
  ) {
    if (Object.hasOwn(condition, "$elemMatch")) {
      return (
        Array.isArray(value) &&
        value.some((entry) => matches(entry, condition.$elemMatch))
      );
    }
    if (Object.hasOwn(condition, "$gt")) {
      const actual = value instanceof Date ? value.getTime() : value;
      const expected =
        condition.$gt instanceof Date ? condition.$gt.getTime() : condition.$gt;
      return actual > expected;
    }
    if (Object.hasOwn(condition, "$lte")) {
      const actual = value instanceof Date ? value.getTime() : value;
      const expected =
        condition.$lte instanceof Date
          ? condition.$lte.getTime()
          : condition.$lte;
      return actual <= expected;
    }
    if (Object.hasOwn(condition, "$lt")) {
      const actual = value instanceof Date ? value.getTime() : value;
      const expected =
        condition.$lt instanceof Date ? condition.$lt.getTime() : condition.$lt;
      return actual < expected;
    }
    if (Object.hasOwn(condition, "$exists")) {
      return condition.$exists ? value !== undefined : value === undefined;
    }
    if (Object.hasOwn(condition, "$in")) {
      return condition.$in.includes(value);
    }
    if (Object.hasOwn(condition, "$ne")) {
      return value !== condition.$ne;
    }
  }

  if (Array.isArray(value)) {
    return value.includes(condition);
  }
  if (value instanceof Date && condition instanceof Date) {
    return value.getTime() === condition.getTime();
  }
  return value === condition;
}

function matches(document, query) {
  return Object.entries(query).every(([key, condition]) => {
    if (key === "$or") {
      return condition.some((branch) => matches(document, branch));
    }
    return conditionMatches(getPathValue(document, key), condition);
  });
}

function setPathValue(object, path, value) {
  const parts = path.split(".");
  let current = object;
  for (const part of parts.slice(0, -1)) {
    current[part] ??= {};
    current = current[part];
  }
  current[parts[parts.length - 1]] = value;
}

function evaluateUpdateExpression(expression, document, variables = {}) {
  if (typeof expression === "string") {
    if (expression.startsWith("$$")) {
      const [name, ...path] = expression.slice(2).split(".");
      return path.reduce((value, part) => value?.[part], variables[name]);
    }
    if (expression.startsWith("$")) {
      return getPathValue(document, expression.slice(1));
    }
    return expression;
  }

  if (
    expression === null ||
    typeof expression !== "object" ||
    expression instanceof Date
  ) {
    return expression;
  }
  if (Array.isArray(expression)) {
    return expression.map((item) =>
      evaluateUpdateExpression(item, document, variables),
    );
  }
  if (Object.hasOwn(expression, "$concatArrays")) {
    return expression.$concatArrays.flatMap((item) =>
      evaluateUpdateExpression(item, document, variables),
    );
  }
  if (Object.hasOwn(expression, "$map")) {
    const { input, as = "this", in: mappedExpression } = expression.$map;
    return evaluateUpdateExpression(input, document, variables).map((item) =>
      evaluateUpdateExpression(mappedExpression, document, {
        ...variables,
        [as]: item,
      }),
    );
  }
  if (Object.hasOwn(expression, "$cond")) {
    const [condition, whenTrue, whenFalse] = expression.$cond;
    return evaluateUpdateExpression(
      evaluateUpdateExpression(condition, document, variables)
        ? whenTrue
        : whenFalse,
      document,
      variables,
    );
  }
  if (Object.hasOwn(expression, "$eq")) {
    const [left, right] = expression.$eq.map((item) =>
      evaluateUpdateExpression(item, document, variables),
    );
    return left === right;
  }
  if (Object.hasOwn(expression, "$mergeObjects")) {
    return Object.assign(
      {},
      ...expression.$mergeObjects.map((item) =>
        evaluateUpdateExpression(item, document, variables),
      ),
    );
  }

  return Object.fromEntries(
    Object.entries(expression).map(([key, value]) => [
      key,
      evaluateUpdateExpression(value, document, variables),
    ]),
  );
}

function applyUpdate(document, query, update, options = {}) {
  if (Array.isArray(update)) {
    for (const stage of update) {
      for (const [path, expression] of Object.entries(stage.$set || {})) {
        setPathValue(
          document,
          path,
          evaluateUpdateExpression(expression, document),
        );
      }
    }
    return;
  }

  if (
    update.$set?.["refreshTokens.$.revokedAt"] &&
    update.$push?.refreshTokens
  ) {
    const error = new Error(
      "Updating the path 'refreshTokens.$.revokedAt' would create a conflict at 'refreshTokens'",
    );
    error.code = 40;
    throw error;
  }

  for (const [path, value] of Object.entries(update.$set || {})) {
    if (path.includes(".$.")) {
      const elementCondition = query.refreshTokens?.$elemMatch;
      const session = document.refreshTokens.find((entry) =>
        elementCondition ? matches(entry, elementCondition) : true,
      );
      if (session) setPathValue(session, path.split(".$.")[1], value);
    } else if (path.includes(".$[session].")) {
      const suffix = path.split(".$[session].")[1];
      const filter = options.arrayFilters?.[0] || {};
      for (const session of document.refreshTokens || []) {
        const normalizedFilter = Object.fromEntries(
          Object.entries(filter).map(([key, filterValue]) => [
            key.replace(/^session\./, ""),
            filterValue,
          ]),
        );
        if (matches(session, normalizedFilter))
          setPathValue(session, suffix, value);
      }
    } else {
      setPathValue(document, path, value);
    }
  }

  for (const path of Object.keys(update.$unset || {})) {
    const parts = path.split(".");
    const last = parts.pop();
    const parent = parts.reduce((value, part) => value?.[part], document);
    if (parent) delete parent[last];
  }

  for (const [path, value] of Object.entries(update.$push || {})) {
    const target = getPathValue(document, path);
    const array = Array.isArray(target) ? target : [];
    if (!Array.isArray(target)) setPathValue(document, path, array);
    array.push(value);
  }

  for (const [path, condition] of Object.entries(update.$pull || {})) {
    const target = getPathValue(document, path);
    if (Array.isArray(target)) {
      setPathValue(
        document,
        path,
        target.filter((entry) => !matches(entry, condition)),
      );
    }
  }

  for (const [path, value] of Object.entries(update.$inc || {})) {
    setPathValue(document, path, (getPathValue(document, path) || 0) + value);
  }
}

function queryResult(getDocument) {
  return {
    select() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve().then(getDocument).then(resolve, reject);
    },
  };
}

User.findOne = (query) =>
  queryResult(() => users.find((user) => matches(user, query)) || null);
User.findById = (id) =>
  queryResult(() => users.find((user) => user._id === String(id)) || null);
User.findOneAndUpdate = async (query, update, options) => {
  const user = users.find((entry) => matches(entry, query));
  if (!user) return null;
  applyUpdate(user, query, update, options);
  return user;
};
User.create = async (data) => {
  const user = {
    ...data,
    _id: randomUUID(),
    id: undefined,
    refreshTokens: data.refreshTokens || [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  user.id = user._id;
  users.push(user);
  return user;
};
User.updateOne = async (query, update, options) => {
  const user = users.find((entry) => matches(entry, query));
  if (!user) return { modifiedCount: 0 };
  applyUpdate(user, query, update, options);
  return { modifiedCount: 1 };
};

// Refresh sessions now live in their own collection (see tokenService.js).
let nextSessionId = 1;

function sessionMatches(session, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    const value = key === "_id" ? session._id : session[key];
    if (
      condition &&
      typeof condition === "object" &&
      !(condition instanceof Date)
    ) {
      // A filter can combine several operators (e.g. a createdAt range), so
      // every operator must match rather than returning after the first one.
      return Object.entries(condition).every(([operator, expected]) => {
        switch (operator) {
          case "$gt":
            return new Date(value).getTime() > new Date(expected).getTime();
          case "$gte":
            return new Date(value).getTime() >= new Date(expected).getTime();
          case "$lt":
            return new Date(value).getTime() < new Date(expected).getTime();
          case "$lte":
            return new Date(value).getTime() <= new Date(expected).getTime();
          case "$ne":
            return value !== expected;
          case "$in":
            return expected.includes(value);
          default:
            return false;
        }
      });
    }
    if (value instanceof Date && condition instanceof Date) {
      return value.getTime() === condition.getTime();
    }
    return String(value) === String(condition);
  });
}

function sessionQuery(getDocument) {
  return {
    select() {
      return this;
    },
    lean() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve().then(getDocument).then(resolve, reject);
    },
  };
}

RefreshSession.create = async (data) => {
  const session = { _id: `session-${nextSessionId++}`, createdAt: new Date(), ...data };
  sessions.push(session);
  return session;
};
RefreshSession.findOne = (filter) =>
  sessionQuery(() => sessions.find((session) => sessionMatches(session, filter)) || null);
RefreshSession.findById = (id) =>
  sessionQuery(() => sessions.find((session) => String(session._id) === String(id)) || null);
RefreshSession.findOneAndUpdate = async (filter, update) => {
  const session = sessions.find((candidate) => sessionMatches(candidate, filter));
  if (!session) return null;
  Object.assign(session, update.$set || {});
  return session;
};
RefreshSession.updateMany = async (filter, update) => {
  let modifiedCount = 0;
  for (const session of sessions) {
    if (sessionMatches(session, filter)) {
      Object.assign(session, update.$set || {});
      modifiedCount += 1;
    }
  }
  return { matchedCount: modifiedCount, modifiedCount };
};
transporter.sendMail = async (message) => {
  sentEmails.push(message);
  return { accepted: [message.to] };
};

function cookieFrom(response) {
  const setCookie = response.headers.get("set-cookie");
  assert.ok(setCookie, "Expected an authentication cookie.");
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  return setCookie.split(";")[0];
}

async function post(path, body, cookie) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function patch(path, body, accessToken) {
  return fetch(`${baseUrl}${path}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function readJson(response) {
  return response.json();
}

function emailToken(message, expectedPath) {
  const url = message.text.match(/https?:\/\/\S+/)?.[0];
  assert.ok(url, "Expected a verification/reset URL in the email.");
  const parsed = new URL(url);
  assert.equal(parsed.pathname, expectedPath);
  return parsed.searchParams.get("token");
}

function emailResetCode(message) {
  const code = message.text.match(/Parolni tiklash kodi: (\d{6})/)?.[1];
  assert.ok(code, "Expected a six-digit reset code in the email.");
  return code;
}

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  User.findOne = originalMethods.findOne;
  User.findOneAndUpdate = originalMethods.findOneAndUpdate;
  User.findById = originalMethods.findById;
  User.create = originalMethods.create;
  User.updateOne = originalMethods.updateOne;
  RefreshSession.create = originalMethods.sessionCreate;
  RefreshSession.findOne = originalMethods.sessionFindOne;
  RefreshSession.findById = originalMethods.sessionFindById;
  RefreshSession.findOneAndUpdate = originalMethods.sessionFindOneAndUpdate;
  RefreshSession.updateMany = originalMethods.sessionUpdateMany;
  transporter.sendMail = originalMethods.sendMail;
});

test("registration, email verification, and invalid/expired links work through the API", async (t) => {
  users.length = 0;
  sentEmails.length = 0;

  const missing = await post("/api/auth/register", { name: "Sam" });
  assert.equal(missing.status, 400);

  const invalidAdminRole = await post("/api/auth/register", {
    name: "Sam",
    email: " SAM@example.com ",
    password: "examplepassword",
    role: "admin",
  });
  assert.equal(invalidAdminRole.status, 400);

  const invalidTeacherRole = await post("/api/auth/register", {
    name: "Sam",
    email: " SAM@example.com ",
    password: "examplepassword",
    role: "teacher",
  });
  assert.equal(invalidTeacherRole.status, 400);

  const registration = await post("/api/auth/register", {
    name: "Sam",
    email: " SAM@example.com ",
    password: "examplepassword",
  });
  assert.equal(registration.status, 201);
  const registered = await readJson(registration);
  assert.equal(registered.emailSent, true);
  assert.equal(registered.user.role, "student");
  assert.equal(Object.hasOwn(registered.user, "password"), false);
  assert.equal(
    Object.hasOwn(registered.user, "emailVerificationTokenHash"),
    false,
  );
  assert.notEqual(users[0].password, "examplepassword");
  assert.equal(sentEmails.length, 1);

  const duplicatePendingRegistration = await post("/api/auth/register", {
    name: "Sam",
    email: "sam@example.com",
    password: "examplepassword",
  });
  // Registration deliberately returns a generic 202 to avoid account enumeration.
  assert.equal(duplicatePendingRegistration.status, 202);
  assert.match(
    (await readJson(duplicatePendingRegistration)).message,
    /tasdiqlanmagan hisob mavjud/i,
  );

  const invalid = await post("/api/auth/verify-email", {
    token: "A".repeat(43),
  });
  assert.equal(invalid.status, 400);

  const verificationToken = emailToken(sentEmails[0], "/verify-email");
  users[0].emailVerificationExpiresAt = new Date(Date.now() - 1000);
  const expired = await post("/api/auth/verify-email", {
    token: verificationToken,
  });
  assert.equal(expired.status, 400);

  const secondRegistration = await post("/api/auth/register", {
    name: "Taylor",
    email: "taylor@example.com",
    password: "examplepassword",
  });
  assert.equal(secondRegistration.status, 201);
  const validToken = emailToken(sentEmails[1], "/verify-email");
  const verified = await post("/api/auth/verify-email", { token: validToken });
  assert.equal(verified.status, 200);
  assert.equal((await readJson(verified)).email, "taylor@example.com");
  assert.equal(users[1].emailVerified, true);

  const repeated = await post("/api/auth/verify-email", { token: validToken });
  assert.equal(repeated.status, 200);
  const repeatedData = await readJson(repeated);
  assert.match(repeatedData.message, /avvaldan tasdiqlangan/i);
  assert.equal(repeatedData.email, "taylor@example.com");

  await t.test(
    "resends links with a cooldown and does not reveal account existence",
    async () => {
      const resendBeforeCooldown = await post("/api/auth/resend-verification", {
        email: "sam@example.com",
      });
      assert.equal(resendBeforeCooldown.status, 200);
      assert.equal(sentEmails.length, 2);

      users[0].lastVerificationEmailSentAt = new Date(Date.now() - 61_000);
      const resend = await post("/api/auth/resend-verification", {
        email: "sam@example.com",
      });
      assert.equal(resend.status, 200);
      assert.equal(sentEmails.length, 3);
      assert.ok(emailToken(sentEmails[2], "/verify-email"));

      const unknown = await post("/api/auth/resend-verification", {
        email: "unknown@example.com",
      });
      assert.equal(unknown.status, 200);
      assert.deepEqual(await readJson(unknown), await readJson(resend));
    },
  );
});

test("registration reports failure when SMTP rejects the recipient", async (t) => {
  users.length = 0;
  sentEmails.length = 0;
  const originalSendMail = transporter.sendMail;
  t.after(() => {
    transporter.sendMail = originalSendMail;
  });
  transporter.sendMail = async (message) => {
    sentEmails.push(message);
    return { accepted: [], rejected: [message.to], responseCode: 550 };
  };

  const registration = await post("/api/auth/register", {
    name: "Rejected Recipient",
    email: "rejected@example.com",
    password: "examplepassword",
  });
  const result = await readJson(registration);

  assert.equal(registration.status, 201);
  assert.equal(result.emailSent, false);
  assert.match(result.message, /yuborib bo‘lmadi/i);
  assert.equal(users[0].emailVerificationTokenHash, undefined);
  assert.equal(users[0].emailVerificationExpiresAt, undefined);
});

test("login, bearer authentication, refresh rotation, and logout are enforced", async () => {
  users.length = 0;
  sessions.length = 0;
  const registration = await post("/api/auth/register", {
    name: "Verified User",
    email: "verified@example.com",
    password: "examplepassword",
  });
  assert.equal(registration.status, 201);
  users[0].emailVerified = true;
  const preservedRefreshSession = {
    tokenHash: "active-session-token-hash",
    familyId: "another-active-family",
    expiresAt: new Date(Date.now() + 60_000),
    rememberMe: true,
    revokedAt: null,
    createdAt: new Date(),
  };
  sessions.push(
    {
      _id: "session-preserved",
      user: users[0]._id,
      ...preservedRefreshSession,
    },
    {
      _id: "session-expired",
      user: users[0]._id,
      tokenHash: "expired-session-token-hash",
      familyId: "expired-family",
      expiresAt: new Date(Date.now() - 60_000),
      rememberMe: true,
      revokedAt: new Date(Date.now() - 60_000),
      createdAt: new Date(Date.now() - 120_000),
    },
  );

  const unverified = await post("/api/auth/register", {
    name: "Unverified User",
    email: "pending@example.com",
    password: "examplepassword",
  });
  assert.equal(unverified.status, 201);
  const unverifiedLogin = await post("/api/auth/login", {
    email: "pending@example.com",
    password: "examplepassword",
  });
  assert.equal(unverifiedLogin.status, 403);

  const wrongPassword = await post("/api/auth/login", {
    email: "verified@example.com",
    password: "incorrect-password",
  });
  assert.equal(wrongPassword.status, 401);
  assert.equal(
    (await readJson(wrongPassword)).message,
    "Elektron pochta manzili yoki parol noto‘g‘ri.",
  );
  const roleHintLogin = await post("/api/auth/login", {
    email: "verified@example.com",
    password: "examplepassword",
    role: "teacher",
  });
  assert.equal(roleHintLogin.status, 200);
  assert.equal((await readJson(roleHintLogin)).user.role, "student");

  const missingAuth = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(missingAuth.status, 401);
  const invalidAuth = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: "Bearer not-a-jwt" },
  });
  assert.equal(invalidAuth.status, 401);
  const expiredAccessToken = jwt.sign(
    { tokenVersion: 0 },
    process.env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256",
      audience: "academia-web",
      expiresIn: -1,
      issuer: "academia-api",
      subject: users[0]._id,
    },
  );
  const expiredAuth = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${expiredAccessToken}` },
  });
  assert.equal(expiredAuth.status, 401);

  const loginResponse = await post("/api/auth/login", {
    email: "verified@example.com",
    password: "examplepassword",
    rememberMe: true,
  });
  assert.equal(loginResponse.status, 200);
  // Sessions are stored in their own collection; login adds a new family and
  // leaves pre-existing sessions untouched (expired ones are pruned by the TTL index).
  assert.ok(sessions.some((session) => session.tokenHash === "active-session-token-hash"));
  assert.ok(sessions.some((session) => session.tokenHash === "expired-session-token-hash"));
  const loginData = await readJson(loginResponse);
  assert.ok(loginData.accessToken);
  assert.equal(Object.hasOwn(loginData, "refreshToken"), false);
  assert.equal(Object.hasOwn(loginData.user, "password"), false);
  const originalCookie = cookieFrom(loginResponse);
  const meResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${loginData.accessToken}` },
  });
  assert.equal(meResponse.status, 200);
  assert.equal((await readJson(meResponse)).user.email, "verified@example.com");

  const rotated = await post("/api/auth/refresh", {}, originalCookie);
  assert.equal(rotated.status, 200);
  const rotatedData = await readJson(rotated);
  const rotatedCookie = cookieFrom(rotated);
  assert.notEqual(rotatedCookie, originalCookie);

  const replay = await post("/api/auth/refresh", {}, originalCookie);
  assert.equal(replay.status, 200);
  assert.equal(replay.headers.get("set-cookie"), null);
  const secondRotation = await post("/api/auth/refresh", {}, rotatedCookie);
  assert.equal(secondRotation.status, 200);
  const stillValidAccess = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${rotatedData.accessToken}` },
  });
  assert.equal(stillValidAccess.status, 200);

  const secondLogin = await post("/api/auth/login", {
    email: "verified@example.com",
    password: "examplepassword",
  });
  assert.match(secondLogin.headers.get("set-cookie") || "", /Max-Age=\d+/i);
  const logoutCookie = cookieFrom(secondLogin);
  const secondLoginData = await readJson(secondLogin);
  const loggedOut = await post("/api/auth/logout", {}, logoutCookie);
  assert.equal(loggedOut.status, 200);
  const refreshAfterLogout = await post("/api/auth/refresh", {}, logoutCookie);
  assert.equal(refreshAfterLogout.status, 401);
  const loggedOutAccess = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${secondLoginData.accessToken}` },
  });
  assert.equal(loggedOutAccess.status, 401);
});

test("profile updates validate and return the trimmed public user", async () => {
  users.length = 0;
  sessions.length = 0;
  const account = await post("/api/auth/quick-account", {
    name: "Profile User",
    email: "profile@example.com",
    password: "examplepassword",
    role: "student",
  });
  const { accessToken } = await readJson(account);

  assert.equal(
    (await patch("/api/auth/profile", { name: "New Name" })).status,
    401,
  );
  assert.equal(
    (await patch("/api/auth/profile", { name: "" }, accessToken)).status,
    400,
  );
  assert.equal(
    (await patch("/api/auth/profile", { name: "   " }, accessToken)).status,
    400,
  );
  assert.equal(
    (await patch("/api/auth/profile", { name: "a".repeat(81) }, accessToken))
      .status,
    400,
  );

  const response = await patch(
    "/api/auth/profile",
    { name: "  Updated Profile  " },
    accessToken,
  );
  assert.equal(response.status, 200);
  const data = await readJson(response);
  assert.equal(data.user.name, "Updated Profile");
  assert.equal(users[0].name, "Updated Profile");
  assert.equal(data.user.email, "profile@example.com");
  assert.equal(Object.hasOwn(data.user, "password"), false);
  assert.equal(Object.hasOwn(data.user, "refreshTokens"), false);
  assert.deepEqual(data.user.profile, {
    avatarColor: "forest",
    avatarIcon: "",
    avatarUrl: "",
    bio: "",
    theme: "light",
    language: "uz",
  });
});

test("profile customization validates, persists, and returns public profile settings", async () => {
  users.length = 0;
  sessions.length = 0;
  const account = await post("/api/auth/quick-account", {
    name: "Custom User",
    email: "custom@example.com",
    password: "examplepassword",
    role: "student",
  });
  const { accessToken } = await readJson(account);

  assert.equal(
    (await patch("/api/auth/profile", { profile: { role: "admin" } }, accessToken)).status,
    400,
  );
  assert.equal(
    (await patch("/api/auth/profile", { profile: { avatarColor: "#ff0000" } }, accessToken)).status,
    400,
  );
  assert.equal(
    (await patch("/api/auth/profile", { profile: { theme: "auto" } }, accessToken)).status,
    400,
  );
  assert.equal(
    (await patch("/api/auth/profile", {}, accessToken)).status,
    400,
  );

  const saved = await patch(
    "/api/auth/profile",
    {
      name: "  Chess Student  ",
      profile: {
        avatarColor: "violet",
        avatarIcon: "♟️",
        avatarUrl: "",
        bio: "  Learning chess and algebra.  ",
        theme: "dark",
        language: "en",
      },
    },
    accessToken,
  );
  assert.equal(saved.status, 200);
  const savedData = await readJson(saved);
  assert.equal(savedData.user.name, "Chess Student");
  assert.deepEqual(savedData.user.profile, {
    avatarColor: "violet",
    avatarIcon: "♟️",
    avatarUrl: "",
    bio: "Learning chess and algebra.",
    theme: "dark",
    language: "en",
  });
  assert.equal(Object.hasOwn(savedData.user, "password"), false);
  assert.deepEqual(users[0].profile, savedData.user.profile);

  const meResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assert.equal(meResponse.status, 200);
  const meData = await readJson(meResponse);
  assert.deepEqual(meData.user.profile, savedData.user.profile);

  const partial = await patch(
    "/api/auth/profile",
    { profile: { theme: "light" } },
    accessToken,
  );
  assert.equal(partial.status, 200);
  const partialData = await readJson(partial);
  assert.equal(partialData.user.profile.theme, "light");
  assert.equal(partialData.user.profile.avatarColor, "violet");
  assert.equal(partialData.user.profile.bio, "Learning chess and algebra.");
});

test("password changes verify byte limits and preserve only the current refresh family", async () => {
  users.length = 0;
  sessions.length = 0;
  const account = await post("/api/auth/quick-account", {
    name: "Password User",
    email: "password@example.com",
    password: "examplepassword",
    role: "student",
  });
  const { accessToken } = await readJson(account);
  const familyId = jwt.decode(accessToken).sid;
  const currentFamilySibling = {
    tokenHash: "same-family-token",
    familyId,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    createdAt: new Date(),
  };
  const otherSession = {
    tokenHash: "other-family-token",
    familyId: "other-family",
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    createdAt: new Date(),
  };
  sessions.push(
    {
      _id: "session-current-sibling",
      user: users[0]._id,
      ...currentFamilySibling,
    },
    { _id: "session-other-family", user: users[0]._id, ...otherSession },
  );

  assert.equal(
    (
      await patch("/api/auth/password", {
        currentPassword: "examplepassword",
        newPassword: "newpassword",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await patch(
        "/api/auth/password",
        {
          currentPassword: "",
          newPassword: "newpassword",
        },
        accessToken,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await patch(
        "/api/auth/password",
        {
          currentPassword: "é".repeat(37),
          newPassword: "newpassword",
        },
        accessToken,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await patch(
        "/api/auth/password",
        {
          currentPassword: "examplepassword",
          newPassword: "short",
        },
        accessToken,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await patch(
        "/api/auth/password",
        {
          currentPassword: "examplepassword",
          newPassword: "é".repeat(37),
        },
        accessToken,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await patch(
        "/api/auth/password",
        {
          currentPassword: "incorrect-password",
          newPassword: "newpassword",
        },
        accessToken,
      )
    ).status,
    401,
  );

  const response = await patch(
    "/api/auth/password",
    {
      currentPassword: "examplepassword",
      newPassword: "NewPassword2026!",
    },
    accessToken,
  );
  assert.equal(response.status, 200);
  assert.equal(typeof (await readJson(response)).message, "string");
  assert.equal(
    await bcrypt.compare("NewPassword2026!", users[0].password),
    true,
  );
  assert.equal(
    sessions.find(
      (session) => session.tokenHash === currentFamilySibling.tokenHash,
    ).revokedAt,
    null,
  );
  assert.ok(
    sessions.find((session) => session.tokenHash === otherSession.tokenHash)
      .revokedAt instanceof Date,
  );
});

test("simultaneous refreshes preserve the active family and do not clear its cookie", async () => {
  users.length = 0;
  sessions.length = 0;
  const account = await post("/api/auth/quick-account", {
    name: "Concurrent Refresh",
    email: "concurrent-refresh@example.com",
    password: "examplepassword",
    role: "student",
  });
  assert.equal(account.status, 201);
  const cookie = cookieFrom(account);
  const [first, second] = await Promise.all([
    post("/api/auth/refresh", {}, cookie),
    post("/api/auth/refresh", {}, cookie),
  ]);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.ok((await readJson(first)).accessToken);
  assert.ok((await readJson(second)).accessToken);
  assert.ok(
    sessions.some(
      (session) => !session.revokedAt && new Date(session.expiresAt) > new Date(),
    ),
  );
  assert.ok(
    first.headers.get("set-cookie") || second.headers.get("set-cookie"),
  );

  const originalSession = sessions.find(
    (session) =>
      session.tokenHash !== sessions.at(-1).tokenHash && session.revokedAt,
  );
  assert.ok(originalSession);
  originalSession.revokedAt = new Date(Date.now() - 11_000);
  const replay = await post("/api/auth/refresh", {}, cookie);
  assert.equal(replay.status, 401);
  assert.equal(
    sessions.some(
      (session) =>
        session.familyId === originalSession.familyId && !session.revokedAt,
    ),
    false,
  );
});

test("quick-account sessions persist across browser restarts and refresh rotations", async () => {
  users.length = 0;
  sessions.length = 0;
  const response = await post("/api/auth/quick-account", {
    name: "Quick Teacher",
    email: "quick-teacher@example.com",
    password: "examplepassword",
    role: "teacher",
  });

  assert.equal(response.status, 201);
  assert.match(response.headers.get("set-cookie") || "", /Max-Age=\d+/i);
  assert.equal(sessions[0].rememberMe, true);

  const originalCookie = cookieFrom(response);
  const refreshed = await post("/api/auth/refresh", {}, originalCookie);
  assert.equal(refreshed.status, 200);
  assert.match(refreshed.headers.get("set-cookie") || "", /Max-Age=\d+/i);
});

test("admin workspace APIs reject non-admin accounts", async () => {
  users.length = 0;
  sessions.length = 0;
  const account = await post("/api/auth/quick-account", {
    name: "Regular Teacher",
    email: "regular-teacher@example.com",
    password: "examplepassword",
    role: "teacher",
  });
  const { accessToken } = await readJson(account);
  const response = await fetch(`${baseUrl}/api/admin/dashboard`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  assert.equal(response.status, 403);
});

test("quick-account stays unavailable in production even when its flag is enabled", async () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalQuickAccountFlag = process.env.ENABLE_QUICK_ACCOUNT;
  process.env.NODE_ENV = "production";
  process.env.ENABLE_QUICK_ACCOUNT = "true";

  try {
    const response = await post("/api/auth/quick-account", {
      name: "Production Teacher",
      email: "production-teacher@example.com",
      password: "examplepassword",
      role: "teacher",
    });

    assert.equal(response.status, 404);
  } finally {
    process.env.NODE_ENV = originalNodeEnv;
    process.env.ENABLE_QUICK_ACCOUNT = originalQuickAccountFlag;
  }
});

test("quick-account requires its opt-in flag outside production too", async () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalQuickAccountFlag = process.env.ENABLE_QUICK_ACCOUNT;
  process.env.NODE_ENV = "development";
  delete process.env.ENABLE_QUICK_ACCOUNT;

  try {
    const response = await post("/api/auth/quick-account", {
      name: "Unflagged Teacher",
      email: "unflagged-teacher@example.com",
      password: "examplepassword",
      role: "teacher",
    });

    assert.equal(response.status, 404);
  } finally {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalQuickAccountFlag === undefined) {
      delete process.env.ENABLE_QUICK_ACCOUNT;
    } else {
      process.env.ENABLE_QUICK_ACCOUNT = originalQuickAccountFlag;
    }
  }
});

test("password reset emails hashed, expiring, attempt-limited codes and changes the password", async () => {
  users.length = 0;
  sessions.length = 0;
  sentEmails.length = 0;
  const registration = await post("/api/auth/register", {
    name: "Reset User",
    email: "reset@example.com",
    password: "oldpassword",
  });
  assert.equal(registration.status, 201);
  users[0].emailVerified = true;
  const existingSession = await post("/api/auth/login", {
    email: "reset@example.com",
    password: "oldpassword",
  });
  const existingCookie = cookieFrom(existingSession);
  const existingSessionData = await readJson(existingSession);

  const unknownAccount = await post("/api/auth/forgot-password", {
    email: "missing@example.com",
  });
  assert.equal(unknownAccount.status, 200);
  assert.equal(sentEmails.length, 1);
  const forgot = await post("/api/auth/forgot-password", {
    email: "reset@example.com",
  });
  assert.equal(forgot.status, 200);
  const resetCode = emailResetCode(sentEmails[sentEmails.length - 1]);
  assert.match(resetCode, /^\d{6}$/);
  assert.doesNotMatch(sentEmails[sentEmails.length - 1].text, /https?:\/\//);
  assert.notEqual(users[0].passwordResetCodeHash, resetCode);
  assert.equal(users[0].passwordResetAttempts, 0);
  assert.ok(users[0].passwordResetExpiresAt.getTime() > Date.now());

  const incorrectCode = resetCode === "000000" ? "999999" : "000000";
  const incorrect = await post("/api/auth/reset-password", {
    email: "reset@example.com",
    code: incorrectCode,
    password: "newpassword",
  });
  assert.equal(incorrect.status, 400);
  assert.equal(users[0].passwordResetAttempts, 1);

  const reset = await post("/api/auth/reset-password", {
    email: "reset@example.com",
    code: resetCode,
    password: "newpassword",
  });
  assert.equal(reset.status, 200);
  assert.equal(users[0].passwordResetCodeHash, undefined);
  assert.equal(users[0].passwordResetAttempts, undefined);
  const oldAccessTokenResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${existingSessionData.accessToken}` },
  });
  assert.equal(oldAccessTokenResponse.status, 401);
  const revokedSession = await post("/api/auth/refresh", {}, existingCookie);
  assert.equal(revokedSession.status, 401);
  const reused = await post("/api/auth/reset-password", {
    email: "reset@example.com",
    code: resetCode,
    password: "anotherpassword",
  });
  assert.equal(reused.status, 400);

  const oldLogin = await post("/api/auth/login", {
    email: "reset@example.com",
    password: "oldpassword",
  });
  assert.equal(oldLogin.status, 401);
  const newLogin = await post("/api/auth/login", {
    email: "reset@example.com",
    password: "newpassword",
  });
  assert.equal(newLogin.status, 200);

  await post("/api/auth/forgot-password", { email: "reset@example.com" });
  const expiredCode = emailResetCode(sentEmails[sentEmails.length - 1]);
  users[0].passwordResetExpiresAt = new Date(Date.now() - 1000);
  const expired = await post("/api/auth/reset-password", {
    email: "reset@example.com",
    code: expiredCode,
    password: "anotherpassword",
  });
  assert.equal(expired.status, 400);

  users[0].passwordResetSentAt = new Date(Date.now() - 61_000);
  await post("/api/auth/forgot-password", { email: "reset@example.com" });
  const lockedCode = emailResetCode(sentEmails[sentEmails.length - 1]);
  const wrongCode = lockedCode === "000000" ? "999999" : "000000";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const rejected = await post("/api/auth/reset-password", {
      email: "reset@example.com",
      code: wrongCode,
      password: "anotherpassword",
    });
    assert.equal(rejected.status, 400);
  }
  assert.equal(users[0].passwordResetAttempts, 5);
  const locked = await post("/api/auth/reset-password", {
    email: "reset@example.com",
    code: lockedCode,
    password: "anotherpassword",
  });
  assert.equal(locked.status, 400);
});

test("role middleware allows only explicitly authorized roles", async () => {
  const { default: authorizeRoles } =
    await import("../middleware/authorizeRoles.js");
  let continued = false;
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };

  authorizeRoles("teacher")({ user: { role: "student" } }, response, () => {
    continued = true;
  });
  assert.equal(response.statusCode, 403);
  assert.equal(continued, false);

  authorizeRoles("teacher")({ user: { role: "teacher" } }, response, () => {
    continued = true;
  });
  assert.equal(continued, true);
});
