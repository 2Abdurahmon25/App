import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_PROFILE,
  getAvatarStyle,
  getInitials,
  getProfile,
} from "./profile.js";

test("getProfile falls back to defaults for missing or unsafe values", () => {
  assert.deepEqual(getProfile(null), DEFAULT_PROFILE);
  assert.deepEqual(getProfile({}), DEFAULT_PROFILE);
  assert.deepEqual(getProfile({
    profile: {
      avatarColor: "expression(alert(1))",
      avatarIcon: "<svg>",
      avatarUrl: "javascript:alert(1)",
      bio: 7,
      theme: "auto",
      language: "de",
    },
  }), DEFAULT_PROFILE);
});

test("getProfile preserves valid customization values", () => {
  const sampleDataUrl = "data:image/png;base64,iVBORw0KGgo=";
  assert.deepEqual(getProfile({
    profile: {
      avatarColor: "ocean",
      avatarIcon: "♟️",
      avatarUrl: sampleDataUrl,
      bio: "Chess learner",
      theme: "dark",
      language: "ru",
    },
  }), {
    avatarColor: "ocean",
    avatarIcon: "♟️",
    avatarUrl: sampleDataUrl,
    bio: "Chess learner",
    theme: "dark",
    language: "ru",
  });
});

test("getInitials handles empty, single, and multi-word names", () => {
  assert.equal(getInitials(""), "?");
  assert.equal(getInitials("  "), "?");
  assert.equal(getInitials("Ada"), "AD");
  assert.equal(getInitials("Ada Lovelace"), "AL");
});

test("getAvatarStyle maps whitelisted colors to safe inline styles", () => {
  assert.deepEqual(getAvatarStyle("violet"), {
    backgroundColor: "#eee8fb",
    color: "#5b3a9c",
  });
  assert.deepEqual(getAvatarStyle("unknown"), {
    backgroundColor: "#e4f0e7",
    color: "#245c45",
  });
});
