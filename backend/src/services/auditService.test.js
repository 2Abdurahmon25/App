import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { recordAuditLog } from "./auditService.js";
import AuditLog from "../models/AuditLog.js";

describe("auditService", () => {
  it("returns null when required fields are missing", async () => {
    const res = await recordAuditLog({ actor: null, action: "test", targetType: "course" });
    assert.equal(res, null);
  });

  it("strips sensitive keys from metadata before saving", async () => {
    const originalCreate = AuditLog.create;
    const originalReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");
    Object.defineProperty(mongoose.connection, "readyState", { value: 1, configurable: true });
    let captured = null;
    AuditLog.create = async (doc) => {
      captured = doc;
      return doc;
    };

    try {
      const actorId = new mongoose.Types.ObjectId();
      await recordAuditLog({
        actor: actorId,
        actorRole: "admin",
        action: "user.role_changed",
        targetType: "user",
        targetId: "123",
        metadata: {
          newRole: "teacher",
          password: "secret",
          token: "jwt-token",
          refreshToken: "refresh",
        },
        ipAddress: "127.0.0.1",
      });

      assert.equal(captured.action, "user.role_changed");
      assert.equal(captured.metadata.newRole, "teacher");
      assert.equal(captured.metadata.password, undefined);
      assert.equal(captured.metadata.token, undefined);
      assert.equal(captured.metadata.refreshToken, undefined);
    } finally {
      AuditLog.create = originalCreate;
      if (originalReadyState) {
        Object.defineProperty(mongoose.connection, "readyState", originalReadyState);
      } else {
        delete mongoose.connection.readyState;
      }
    }
  });
});
