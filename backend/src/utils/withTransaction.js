import mongoose from "mongoose";
import { isTransactionsSupported } from "../config/db.js";

export class TransactionsUnsupportedError extends Error {
  constructor(message = "Database transactions require a MongoDB replica set.") {
    super(message);
    this.name = "TransactionsUnsupportedError";
    this.status = 503;
    this.code = "TRANSACTIONS_UNSUPPORTED";
  }
}

/**
 * Run a callback inside a MongoDB transaction.
 * Throws a 503 TransactionsUnsupportedError if transactions are not supported.
 * @param {(session: import("mongoose").ClientSession) => Promise<T>} fn
 * @template T
 * @returns {Promise<T>}
 */
export async function withTransaction(fn) {
  if (!isTransactionsSupported()) {
    throw new TransactionsUnsupportedError();
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
