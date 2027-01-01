import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import mongoose from "mongoose";
import activityLogger from "./activityLogger.js";
import UserActivity from "../models/UserActivity.js";

describe("activityLogger middleware", () => {
  it("skips ignored paths like /api/health", () => {
    const req = { originalUrl: "/api/health", method: "GET" };
    const res = new EventEmitter();
    let nextCalled = false;

    activityLogger(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(res.listenerCount("finish"), 0);
  });

  it("records authenticated requests when response finishes", async () => {
    const originalCreate = UserActivity.create;
    const originalReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");
    Object.defineProperty(mongoose.connection, "readyState", { value: 1, configurable: true });
    let captured = null;
    UserActivity.create = async (doc) => {
      captured = doc;
      return doc;
    };

    try {
      const userId = new mongoose.Types.ObjectId();
      const req = {
        originalUrl: "/api/courses?page=2",
        method: "GET",
        ip: "127.0.0.1",
        user: { id: userId, role: "student" },
        get: () => "UnitTest/1.0",
      };
      const res = new EventEmitter();
      res.statusCode = 200;

      activityLogger(req, res, () => {});
      res.emit("finish");
      await new Promise((resolve) => setImmediate(resolve));

      assert.equal(captured.user, userId);
      assert.equal(captured.eventType, "api.request");
      assert.equal(captured.path, "/api/courses");
      assert.equal(captured.statusCode, 200);
      assert.equal(captured.userAgent, "UnitTest/1.0");
    } finally {
      UserActivity.create = originalCreate;
      if (originalReadyState) {
        Object.defineProperty(mongoose.connection, "readyState", originalReadyState);
      } else {
        delete mongoose.connection.readyState;
      }
    }
  });
});
