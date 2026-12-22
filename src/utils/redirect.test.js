import assert from "node:assert/strict";
import test from "node:test";
import {
  appendNextParam,
  buildAuthLink,
  getNextRedirect,
  getSafeRedirect,
} from "./redirect.js";

test("allows same-origin relative paths with query and hash", () => {
  assert.equal(getSafeRedirect("/dashboard"), "/dashboard");
  assert.equal(getSafeRedirect("/courses/123?tab=lessons#top"), "/courses/123?tab=lessons#top");
  assert.equal(getSafeRedirect("/"), "/");
});

test("rejects absolute and protocol-relative URLs", () => {
  for (const value of [
    "//evil.example/phish",
    "https://evil.example/phish",
    "http://evil.example",
    "javascript:alert(1)",
    "data:text/html,hi",
    "dashboard",
    "",
    "   ",
    null,
    undefined,
    42,
  ]) {
    assert.equal(getSafeRedirect(value), "/dashboard", String(value));
  }
});

test("rejects backslashes, whitespace, control and encoded tricks", () => {
  for (const value of [
    "/\\evil.example",
    "\\/dashboard",
    "/dash\\board",
    "/dash board",
    "/dash\nboard",
    "/%2fevil.example",
    "/%5cevil.example",
    "/%09/dashboard",
  ]) {
    assert.equal(getSafeRedirect(value), "/dashboard", JSON.stringify(value));
  }
});

test("honours a custom fallback and sanitises an unsafe fallback", () => {
  assert.equal(getSafeRedirect("//evil.example", "/courses"), "/courses");
  assert.equal(getSafeRedirect(null, "https://evil.example"), "/dashboard");
  assert.equal(getSafeRedirect("/courses", ""), "/courses");
});

test("reads ?next= from query strings and URLSearchParams", () => {
  assert.equal(getNextRedirect("?next=%2Fcourses%2F1"), "/courses/1");
  assert.equal(getNextRedirect("next=/manage/courses"), "/manage/courses");
  assert.equal(getNextRedirect(new URLSearchParams("next=//evil.example")), "/dashboard");
  assert.equal(getNextRedirect(""), "/dashboard");
});

test("appendNextParam encodes intent and skips auth loops", () => {
  assert.equal(
    appendNextParam("/login", "/courses/1?x=1"),
    "/login?next=%2Fcourses%2F1%3Fx%3D1",
  );
  assert.equal(appendNextParam("/login", "/login"), "/login");
  assert.equal(appendNextParam("/login", "//evil.example"), "/login");
  assert.equal(appendNextParam("/login?from=nav", "/courses"), "/login?from=nav&next=%2Fcourses");
});

test("buildAuthLink preserves the current page except home/auth pages", () => {
  assert.equal(
    buildAuthLink("/login", { pathname: "/courses/9", search: "?a=1", hash: "#x" }),
    "/login?next=%2Fcourses%2F9%3Fa%3D1%23x",
  );
  assert.equal(buildAuthLink("/login", { pathname: "/", search: "", hash: "" }), "/login");
  assert.equal(buildAuthLink("/login", { pathname: "/login", search: "", hash: "" }), "/login");
});
