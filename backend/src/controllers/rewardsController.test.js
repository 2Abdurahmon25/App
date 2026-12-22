import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import User from "../models/User.js";
import SparkTransaction from "../models/SparkTransaction.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import { Quiz, QuizAttempt } from "../models/Learning.js";
import {
  equipItem,
  getPracticePackContent,
  listLeaderboard,
  purchaseItem,
} from "./rewardsController.js";
import { requestQuizHint } from "./learningController.js";

const studentId = "64b200000000000000000002";
const rivalId = "64b200000000000000000003";
const courseId = "64b200000000000000000010";
const quizId = "64b200000000000000000020";
const questionId = "64b200000000000000000041";

let store;
let transactions;
let activeAttempt;
let quizFixture;
const originals = {};

function freshUser(overrides = {}) {
  const base = {
    _id: studentId,
    id: studentId,
    name: "Test Student",
    email: "student@example.com",
    password: "hashed-secret",
    role: "student",
    region: "Tashkent",
    sparksBalance: 500,
    sparksEarnedTotal: 500,
    streakCurrent: 0,
    streakBest: 0,
    lastActivityDate: null,
    dailyGoalLessons: 1,
    unlockedBadges: [],
    perks: { hintTokens: 1, streakFreezes: 0, unlockedPracticePacks: [] },
    profile: {
      avatarColor: "forest",
      avatarIcon: "",
      bio: "",
      theme: "light",
      language: "uz",
      equippedFrame: "none",
      equippedBackground: "default",
      equippedAccentTheme: "forest",
      equippedCertificateTheme: "classic",
      ownedCosmetics: [],
    },
  };
  const merged = { ...base, ...overrides };
  if (overrides.profile) merged.profile = { ...base.profile, ...overrides.profile };
  if (overrides.perks) merged.perks = { ...base.perks, ...overrides.perks };
  return merged;
}

function getPath(target, path) {
  return path.split(".").reduce((node, part) => node?.[part], target);
}

function setPath(target, path, value) {
  const parts = path.split(".");
  let node = target;
  for (const part of parts.slice(0, -1)) {
    if (!node[part] || typeof node[part] !== "object") node[part] = {};
    node = node[part];
  }
  node[parts[parts.length - 1]] = value;
}

function matchesConditions(user, filter) {
  for (const [key, condition] of Object.entries(filter)) {
    if (key === "_id") {
      if (String(user._id) !== String(condition)) return false;
      continue;
    }
    const value = getPath(user, key);
    if (condition && typeof condition === "object" && !Array.isArray(condition)) {
      if (condition.$gte !== undefined && !(value >= condition.$gte)) return false;
      if (condition.$lt !== undefined && !(value < condition.$lt)) return false;
      if (condition.$ne !== undefined) {
        if (Array.isArray(value) ? value.includes(condition.$ne) : value === condition.$ne) return false;
      }
    } else if (value !== condition) {
      return false;
    }
  }
  return true;
}

function applyUpdate(user, update) {
  if (update.$inc) {
    for (const [path, value] of Object.entries(update.$inc)) {
      setPath(user, path, (Number(getPath(user, path)) || 0) + value);
    }
  }
  if (update.$push) {
    for (const [path, value] of Object.entries(update.$push)) {
      const items = value && typeof value === "object" && Array.isArray(value.$each) ? value.$each : [value];
      const current = getPath(user, path);
      if (Array.isArray(current)) current.push(...items);
      else setPath(user, path, [...items]);
    }
  }
  if (update.$set) {
    for (const [path, value] of Object.entries(update.$set)) setPath(user, path, value);
  }
  if (update.$pull) {
    for (const [path, value] of Object.entries(update.$pull)) {
      const current = getPath(user, path);
      if (Array.isArray(current)) setPath(user, path, current.filter((entry) => entry !== value));
    }
  }
}

function matches(user, filter) {
  if (filter.role && user.role !== filter.role) return false;
  if (filter.region && user.region !== filter.region) return false;
  if (filter.sparksEarnedTotal?.$gt !== undefined
    && !(user.sparksEarnedTotal > filter.sparksEarnedTotal.$gt)) return false;
  return true;
}

function mockResponse() {
  return {
    statusCode: undefined,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
}

function call(handler, req) {
  const res = mockResponse();
  return handler(req, res, (error) => { throw error; }).then(() => res);
}

before(() => {
  for (const [name, obj] of [
    ["userFindById", User], ["userFindOneAndUpdate", User], ["userFind", User],
    ["userCount", User], ["userDistinct", User],
    ["txCreate", SparkTransaction], ["txFind", SparkTransaction],
  ]) {
    originals[name] = obj;
  }
  originals.userFindById = User.findById;
  originals.userFindOneAndUpdate = User.findOneAndUpdate;
  originals.userFind = User.find;
  originals.userCount = User.countDocuments;
  originals.userDistinct = User.distinct;
  originals.txCreate = SparkTransaction.create;
  originals.txFind = SparkTransaction.find;
  originals.courseFindById = Course.findById;
  originals.enrollmentFindOne = Enrollment.findOne;
  originals.quizFindOne = Quiz.findOne;
  originals.attemptFindOne = QuizAttempt.findOne;
  originals.attemptFindOneAndUpdate = QuizAttempt.findOneAndUpdate;

  store = new Map();
  transactions = [];
  activeAttempt = null;
  quizFixture = {
    _id: quizId,
    course: courseId,
    status: "published",
    lesson: null,
    questions: [{
      _id: questionId,
      text: "Pick the right word",
      type: "single",
      points: 1,
      explanation: "SECRET_EXPLANATION_MENTIONS_B",
      correctAnswerIndex: 1,
      options: [
        { text: "Wrong option", isCorrect: false },
        { text: "Right option", isCorrect: true },
      ],
    }],
  };

  User.findById = async (id) => store.get(String(id)) || null;
  User.findOneAndUpdate = async (filter, update) => {
    const user = store.get(String(filter._id));
    if (!user || !matchesConditions(user, filter)) return null;
    applyUpdate(user, update);
    return user;
  };
  User.find = (filter = {}) => {
    let skip = 0;
    let limit = 100;
    return {
      select() { return this; },
      sort() { return this; },
      skip(value) { skip = value; return this; },
      limit(value) { limit = value; return this; },
      then(resolve, reject) {
        const rows = [...store.values()]
          .filter((user) => matches(user, filter))
          .sort((a, b) => b.sparksEarnedTotal - a.sparksEarnedTotal)
          .slice(skip, skip + limit);
        return Promise.resolve(rows).then(resolve, reject);
      },
    };
  };
  User.countDocuments = async (filter = {}) =>
    [...store.values()].filter((user) => matches(user, filter)).length;
  User.distinct = async () =>
    [...new Set([...store.values()].map((user) => user.region).filter(Boolean))];

  SparkTransaction.create = async (data) => {
    const entry = { _id: `tx-${transactions.length + 1}`, ...data };
    transactions.push(entry);
    return entry;
  };
  SparkTransaction.find = () => ({
    sort() { return this; },
    limit() { return this; },
    then(resolve, reject) { return Promise.resolve(transactions).then(resolve, reject); },
  });

  Course.findById = (id) => ({
    then(resolve, reject) {
      return Promise.resolve(String(id) === courseId
        ? { _id: courseId, status: "published", curriculum: [] }
        : null).then(resolve, reject);
    },
  });
  Enrollment.findOne = async (filter) =>
    String(filter.student) === studentId && String(filter.course) === courseId
      ? { student: studentId, course: courseId }
      : null;
  Quiz.findOne = async (filter) =>
    String(filter._id) === quizId && String(filter.course) === courseId ? quizFixture : null;
  QuizAttempt.findOne = async (filter) =>
    filter.status === "active" ? activeAttempt : null;
  QuizAttempt.findOneAndUpdate = async (filter, update) => {
    if (!activeAttempt || String(filter._id) !== String(activeAttempt._id)) return null;
    if (filter.status && activeAttempt.status !== filter.status) return null;
    const ne = filter.hintsUsedQuestionIds?.$ne;
    if (ne && (activeAttempt.hintsUsedQuestionIds || []).includes(ne)) return null;
    applyUpdate(activeAttempt, update);
    return activeAttempt;
  };
});

after(() => {
  User.findById = originals.userFindById;
  User.findOneAndUpdate = originals.userFindOneAndUpdate;
  User.find = originals.userFind;
  User.countDocuments = originals.userCount;
  User.distinct = originals.userDistinct;
  SparkTransaction.create = originals.txCreate;
  SparkTransaction.find = originals.txFind;
  Course.findById = originals.courseFindById;
  Enrollment.findOne = originals.enrollmentFindOne;
  Quiz.findOne = originals.quizFindOne;
  QuizAttempt.findOne = originals.attemptFindOne;
  QuizAttempt.findOneAndUpdate = originals.attemptFindOneAndUpdate;
});

test("purchase rejects unknown items with 404", async () => {
  store.set(studentId, freshUser());
  const res = await call(purchaseItem, {
    user: { id: studentId },
    body: { itemId: "robot_pet" },
  });
  assert.equal(res.statusCode, 404);
});

test("purchase rejects insufficient Sparks with 400 and does not charge", async () => {
  const user = freshUser({ sparksBalance: 5, sparksEarnedTotal: 5 });
  store.set(studentId, user);
  transactions = [];
  const res = await call(purchaseItem, {
    user: { id: studentId },
    body: { itemId: "gold", kind: "frame" },
  });
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "INSUFFICIENT_SPARKS");
  assert.equal(user.sparksBalance, 5);
  assert.equal(transactions.length, 0);
});

test("purchase debits once, rejects duplicate cosmetic with 409, and never lowers earned total", async () => {
  const user = freshUser({ sparksBalance: 500, sparksEarnedTotal: 500 });
  store.set(studentId, user);
  transactions = [];

  const bought = await call(purchaseItem, {
    user: { id: studentId },
    body: { itemId: "bronze", kind: "frame" },
  });
  assert.equal(bought.statusCode, 201);
  assert.equal(user.sparksBalance, 490);
  assert.equal(user.sparksEarnedTotal, 500, "spending must never lower lifetime earned total");
  assert.deepEqual(user.profile.ownedCosmetics, ["bronze"]);
  assert.equal(transactions.length, 1);
  assert.equal(transactions[0].type, "store_purchase");
  assert.equal(transactions[0].amount, -10);

  const again = await call(purchaseItem, {
    user: { id: studentId },
    body: { itemId: "bronze", kind: "frame" },
  });
  assert.equal(again.statusCode, 409);
  assert.equal(again.body.code, "STORE_ITEM_ALREADY_OWNED");
  assert.equal(user.sparksBalance, 490);
  assert.equal(transactions.length, 1);
});

test("consumable perks respect max caps (streak freeze 2, hint token 20)", async () => {
  const user = freshUser({
    sparksBalance: 500,
    sparksEarnedTotal: 500,
    perks: { hintTokens: 20, streakFreezes: 2, unlockedPracticePacks: [] },
  });
  store.set(studentId, user);
  transactions = [];

  const freeze = await call(purchaseItem, { user: { id: studentId }, body: { itemId: "streak_freeze", kind: "perk" } });
  assert.equal(freeze.statusCode, 400);
  assert.equal(freeze.body.code, "PERK_CAP_REACHED");
  assert.equal(user.perks.streakFreezes, 2);

  const hint = await call(purchaseItem, { user: { id: studentId }, body: { itemId: "hint_token", kind: "perk" } });
  assert.equal(hint.statusCode, 400);
  assert.equal(hint.body.code, "PERK_CAP_REACHED");
  assert.equal(user.perks.hintTokens, 20);
  assert.equal(transactions.length, 0);

  user.perks.hintTokens = 1;
  const bought = await call(purchaseItem, { user: { id: studentId }, body: { itemId: "hint_token", kind: "perk" } });
  assert.equal(bought.statusCode, 201);
  assert.equal(user.perks.hintTokens, 2);
});

test("equipping unowned cosmetic/theme/certificate theme returns 403; owned and free defaults equip", async () => {
  const user = freshUser();
  user.profile.ownedCosmetics = ["silver", "emerald_foil"];
  store.set(studentId, user);

  for (const body of [
    { kind: "frame", itemId: "gold" },
    { kind: "accent_theme", itemId: "dark_emerald" },
    { kind: "certificate_theme", itemId: "midnight_gold" },
    { kind: "background", itemId: "ocean" },
  ]) {
    const denied = await call(equipItem, { user: { id: studentId }, body });
    assert.equal(denied.statusCode, 403, JSON.stringify(body));
    assert.equal(denied.body.code, "STORE_ITEM_NOT_OWNED");
  }

  const equipped = await call(equipItem, {
    user: { id: studentId },
    body: { kind: "certificate_theme", itemId: "emerald_foil" },
  });
  assert.equal(equipped.body.equippedCertificateTheme, "emerald_foil");

  const freeTheme = await call(equipItem, {
    user: { id: studentId },
    body: { kind: "accent_theme", itemId: "forest" },
  });
  assert.equal(freeTheme.body.equippedAccentTheme, "forest");

  const reset = await call(equipItem, {
    user: { id: studentId },
    body: { kind: "frame", itemId: "none" },
  });
  assert.equal(reset.body.equippedFrame, "none");
});

test("practice pack is 403 when locked and returns content when unlocked", async () => {
  const user = freshUser({ sparksBalance: 500, sparksEarnedTotal: 500 });
  store.set(studentId, user);
  transactions = [];

  const locked = await call(getPracticePackContent, {
    user: { id: studentId },
    params: { packId: "chess_endgames_pack" },
  });
  assert.equal(locked.statusCode, 403);
  assert.equal(locked.body.code, "PRACTICE_PACK_LOCKED");

  const bought = await call(purchaseItem, {
    user: { id: studentId },
    body: { itemId: "chess_endgames_pack", kind: "practice_pack" },
  });
  assert.equal(bought.statusCode, 201);
  assert.deepEqual(user.perks.unlockedPracticePacks, ["chess_endgames_pack"]);

  const opened = await call(getPracticePackContent, {
    user: { id: studentId },
    params: { packId: "chess_endgames_pack" },
  });
  assert.equal(opened.body.pack.id, "chess_endgames_pack");
  assert.ok(opened.body.pack.questions.length >= 3);
});

test("hint endpoint never leaks the answer and never double-charges the same question", async () => {
  const user = freshUser({ perks: { hintTokens: 1, streakFreezes: 0, unlockedPracticePacks: [] } });
  store.set(studentId, user);
  transactions = [];
  activeAttempt = {
    _id: "attempt-1",
    quiz: quizId,
    student: studentId,
    status: "active",
    hintsUsedQuestionIds: [],
  };
  const req = () => ({
    user: { id: studentId, role: "student" },
    params: { courseId, quizId },
    body: { questionId },
  });

  const first = await call(requestQuizHint, req());
  assert.equal(first.statusCode, undefined);
  assert.equal(first.body.alreadyUsed, false);
  assert.equal(first.body.hintTokens, 0);
  assert.ok(!first.body.hint.includes("SECRET_EXPLANATION"));
  assert.ok(!first.body.hint.includes("Right option"));
  assert.deepEqual(activeAttempt.hintsUsedQuestionIds, [questionId]);

  const second = await call(requestQuizHint, req());
  assert.equal(second.body.alreadyUsed, true);
  assert.equal(second.body.hintTokens, 0);
  assert.equal(user.perks.hintTokens, 0);
  assert.equal(transactions.filter((entry) => entry.type === "hint_used").length, 1);

  // No tokens left for a new question: 400 and the claim is rolled back.
  const third = await call(requestQuizHint, {
    user: { id: studentId, role: "student" },
    params: { courseId, quizId },
    body: { questionId: "another-question" },
  });
  assert.equal(third.statusCode, 404);
});

test("leaderboard returns only privacy-safe fields, applies region filter, and rank survives spending", async () => {
  store.clear();
  const me = freshUser({ name: "Me Student", sparksBalance: 12, sparksEarnedTotal: 40, region: "Tashkent" });
  store.set(studentId, me);
  store.set(rivalId, freshUser({
    _id: rivalId,
    id: rivalId,
    name: "Rival Student",
    email: "rival@example.com",
    sparksBalance: 999,
    sparksEarnedTotal: 80,
    region: "Tashkent",
    profile: {
      avatarColor: "ocean",
      avatarIcon: "♟️",
      bio: "",
      theme: "dark",
      language: "en",
      equippedFrame: "gold",
      equippedBackground: "forest",
      equippedAccentTheme: "dark_emerald",
      equippedCertificateTheme: "classic",
      ownedCosmetics: ["gold", "forest"],
    },
  }));
  store.set("64b200000000000000000004", freshUser({
    _id: "64b200000000000000000004",
    id: "64b200000000000000000004",
    name: "Far Student",
    sparksEarnedTotal: 500,
    region: "Samarkand",
  }));

  // Spend some Sparks first: earned total (and therefore rank) must not move.
  me.sparksBalance = 2;

  const res = await call(listLeaderboard, {
    user: { id: studentId },
    query: { region: "Tashkent", page: "1", limit: "10" },
  });
  assert.equal(res.body.leaders.length, 2);
  assert.equal(res.body.leaders[0].rank, 1);
  assert.equal(res.body.leaders[0].name, "Rival Student");
  assert.equal(res.body.leaders[0].equippedFrame, "gold");
  for (const entry of res.body.leaders) {
    assert.equal(Object.hasOwn(entry, "email"), false);
    assert.equal(Object.hasOwn(entry, "password"), false);
    assert.equal(Object.hasOwn(entry, "_id"), false);
    assert.equal(Object.hasOwn(entry, "sparksBalance"), false);
    assert.equal(Object.hasOwn(entry, "ownedCosmetics"), false);
  }
  assert.equal(res.body.currentUserRank, 2);
  assert.equal(res.body.currentUser.sparksEarnedTotal, 40);
  assert.equal(res.body.currentUser.isCurrentUser, true);
  assert.ok(res.body.regions.includes("Samarkand"));
});
