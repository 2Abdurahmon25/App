import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  generateLinkToken,
  hashLinkToken,
  verifyTelegramWebAppInitData,
} from "./telegramAuthService.js";

function buildSignedInitData(userObj, botToken, authDate = Math.floor(Date.now() / 1000)) {
  const params = new URLSearchParams();
  params.set("auth_date", String(authDate));
  params.set("user", JSON.stringify(userObj));
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  params.set("hash", hash);
  return params.toString();
}

describe("telegramAuthService", () => {
  it("generates and hashes link tokens deterministically", () => {
    const token = generateLinkToken();
    assert.equal(token.length, 48);
    assert.equal(hashLinkToken(token), hashLinkToken(token));
    assert.notEqual(hashLinkToken(token), token);
  });

  it("verifies valid Telegram WebApp initData and rejects tampered data", () => {
    const botToken = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";
    const initData = buildSignedInitData({ id: 998877, first_name: "Ali" }, botToken);
    const valid = verifyTelegramWebAppInitData(initData, botToken);
    assert.equal(valid.valid, true);
    assert.equal(valid.user.id, 998877);

    const tampered = initData.replace("998877", "111111");
    const invalid = verifyTelegramWebAppInitData(tampered, botToken);
    assert.equal(invalid.valid, false);
  });

  it("rejects expired Telegram WebApp initData", () => {
    const botToken = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";
    const oldDate = Math.floor(Date.now() / 1000) - 90000;
    const initData = buildSignedInitData({ id: 998877 }, botToken, oldDate);
    const res = verifyTelegramWebAppInitData(initData, botToken);
    assert.equal(res.valid, false);
  });
});
