import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_PROFILE,
  MAX_BIO_LENGTH,
  parseProfileUpdate,
  sanitizeProfile,
} from "./profileSanitizers.js";

test("sanitizeProfile returns safe defaults for missing or invalid data", () => {
  assert.deepEqual(sanitizeProfile(undefined), DEFAULT_PROFILE);
  assert.deepEqual(sanitizeProfile(null), DEFAULT_PROFILE);
  assert.deepEqual(sanitizeProfile("malicious"), DEFAULT_PROFILE);
  assert.deepEqual(sanitizeProfile({
    avatarColor: "url(javascript:alert(1))",
    avatarIcon: "<script>",
    bio: 42,
    theme: "system",
    language: "xx",
  }), DEFAULT_PROFILE);
});

test("sanitizeProfile trims and caps bio length", () => {
  const longBio = "a".repeat(MAX_BIO_LENGTH + 40);
  const profile = sanitizeProfile({
    avatarColor: "ocean",
    avatarIcon: "♟️",
    bio: `  ${longBio}  `,
    theme: "dark",
    language: "en",
  });

  assert.equal(profile.avatarColor, "ocean");
  assert.equal(profile.avatarIcon, "♟️");
  assert.equal(profile.bio.length, MAX_BIO_LENGTH);
  assert.equal(profile.theme, "dark");
  assert.equal(profile.language, "en");
});

test("parseProfileUpdate validates allowed fields and rejects unknown ones", () => {
  assert.deepEqual(
    parseProfileUpdate({
      avatarColor: "violet",
      avatarIcon: "🚀",
      bio: "  Chess and math  ",
      theme: "dark",
      language: "ru",
    }),
    {
      update: {
        avatarColor: "violet",
        avatarIcon: "🚀",
        bio: "Chess and math",
        theme: "dark",
        language: "ru",
      },
    },
  );

  assert.ok(parseProfileUpdate({ bio: "" }).error === undefined);
  assert.ok(parseProfileUpdate({ avatarIcon: "" }).error === undefined);

  const cases = [
    {},
    null,
    [],
    { role: "admin" },
    { avatarColor: "#ff0000" },
    { avatarIcon: "😈" },
    { bio: "x".repeat(MAX_BIO_LENGTH + 1) },
    { bio: 123 },
    { theme: "auto" },
    { language: "de" },
  ];
  for (const input of cases) {
    assert.ok(parseProfileUpdate(input).error, `expected rejection for ${JSON.stringify(input)}`);
  }
});
