import mongoose from "mongoose";

// Shared MongoDB-backed store so rate limits hold across API instances.
// Falls back to memory only when Mongoose is not connected (e.g. mocked tests).
export class MongoRateLimitStore {
  constructor(prefix = "") {
    this.localKeys = false;
    this.prefix = prefix ? `${prefix}:` : "";
    this.windowMs = 60_000;
    this.memory = new Map();
  }

  storageKey(key) {
    return `${this.prefix}${key}`;
  }

  init(options) {
    this.windowMs = options?.windowMs || 60_000;
  }

  getCollection() {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      return mongoose.connection.db.collection("ratelimits");
    }
    return null;
  }

  async increment(key) {
    const scopedKey = this.storageKey(key);
    const now = Date.now();
    const collection = this.getCollection();
    if (!collection) {
      const existing = this.memory.get(scopedKey);
      const expired = !existing || existing.expiresAt <= now;
      const record = {
        count: expired ? 1 : existing.count + 1,
        expiresAt: expired ? now + this.windowMs : existing.expiresAt,
      };
      this.memory.set(scopedKey, record);
      return { totalHits: record.count, resetTime: new Date(record.expiresAt) };
    }
    const updated = await collection.findOneAndUpdate(
      { _id: scopedKey },
      [{
        $set: {
          count: {
            $cond: [
              { $lte: [{ $ifNull: ["$expiresAt", 0] }, now] },
              1,
              { $add: ["$count", 1] },
            ],
          },
          expiresAt: {
            $cond: [
              { $lte: [{ $ifNull: ["$expiresAt", 0] }, now] },
              now + this.windowMs,
              "$expiresAt",
            ],
          },
        },
      }],
      { upsert: true, returnDocument: "after" },
    );
    return {
      totalHits: updated.count,
      resetTime: new Date(updated.expiresAt),
    };
  }

  async decrement(key) {
    const scopedKey = this.storageKey(key);
    const collection = this.getCollection();
    if (!collection) {
      const existing = this.memory.get(scopedKey);
      if (existing && existing.count > 0) existing.count -= 1;
      return;
    }
    await collection.updateOne(
      { _id: scopedKey, count: { $gt: 0 } },
      { $inc: { count: -1 } },
    );
  }

  async resetKey(key) {
    const scopedKey = this.storageKey(key);
    const collection = this.getCollection();
    if (!collection) {
      this.memory.delete(scopedKey);
      return;
    }
    await collection.deleteOne({ _id: scopedKey });
  }

  async resetAll() {
    const collection = this.getCollection();
    if (!collection) {
      this.memory.clear();
      return;
    }
    await collection.deleteMany({});
  }
}