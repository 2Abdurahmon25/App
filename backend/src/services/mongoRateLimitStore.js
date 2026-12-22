import mongoose from "mongoose";

// Shared MongoDB-backed store so rate limits hold across API instances.
// Falls back to memory only when Mongoose is not connected (e.g. mocked tests).
export class MongoRateLimitStore {
  constructor() {
    this.localKeys = false;
    this.windowMs = 60_000;
    this.memory = new Map();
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
    const now = Date.now();
    const collection = this.getCollection();

    if (!collection) {
      const existing = this.memory.get(key);
      const expired = !existing || existing.expiresAt <= now;
      const record = {
        count: expired ? 1 : existing.count + 1,
        expiresAt: expired ? now + this.windowMs : existing.expiresAt,
      };
      this.memory.set(key, record);
      return { totalHits: record.count, resetTime: new Date(record.expiresAt) };
    }

    const updated = await collection.findOneAndUpdate(
      { _id: key },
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
    const collection = this.getCollection();
    if (!collection) {
      const existing = this.memory.get(key);
      if (existing && existing.count > 0) existing.count -= 1;
      return;
    }
    await collection.updateOne(
      { _id: key, count: { $gt: 0 } },
      { $inc: { count: -1 } },
    );
  }

  async resetKey(key) {
    const collection = this.getCollection();
    if (!collection) {
      this.memory.delete(key);
      return;
    }
    await collection.deleteOne({ _id: key });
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
