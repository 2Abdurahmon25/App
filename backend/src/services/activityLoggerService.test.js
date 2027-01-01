import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { logUserActivity, sanitizeActivityMetadata } from "./activityLoggerService.js";
import UserActivity from "../models/UserActivity.js";

describe("activityLoggerService", () => {
  it("strips sensitive keys recursively from metadata", () => {
    const clean = sanitizeActivityMetadata({
      courseId: "abc",
      password: "secret",
      token: "jwt",
      nested: {
        refreshToken: "r1",
        safe: 42,
      },
    });
    assert.deepEqual(clean, {
      courseId: "abc",
      nested: { safe: 42 },
    });
  });

  it("returns null when user or eventType is missing", async () => {
    assert.equal(await logUserActivity({ user: null, eventType: "page.view" }), null);
    assert.equal(await logUserActivity({ user: new mongoose.Types.ObjectId(), eventType: "" }), null);
  });

  it("persists sanitized activity when database is connected", async () => {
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
      await logUserActivity({
        user: userId,
        userRole: "student",
        eventType: "course.viewed",
        method: "get",
        path: "/api/courses/123",
        statusCode: 200,
        durationMs: 18.7,
        metadata: { courseId: "123", authorization: "Bearer secret" },
        ipAddress: "127.0.0.1",
        userAgent: "TestAgent/1.0",
      });

      assert.equal(captured.user, userId);
      assert.equal(captured.eventType, "course.viewed");
      assert.equal(captured.method, "GET");
      assert.equal(captured.durationMs, 19);
      assert.equal(captured.metadata.courseId, "123");
      assert.equal(captured.metadata.authorization, undefined);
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
