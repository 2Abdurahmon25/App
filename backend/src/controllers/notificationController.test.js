import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { markNotificationRead } from "./notificationController.js";

describe("notificationController", () => {
  it("rejects invalid notificationId with 400", async () => {
    const req = {
      params: { notificationId: "not-an-id" },
      user: { id: new mongoose.Types.ObjectId().toString() },
    };
    let statusCode = 0;
    let body = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        body = data;
        return this;
      },
    };
    await markNotificationRead(req, res, () => {});
    assert.equal(statusCode, 400);
    assert.ok(body.message);
  });
});
