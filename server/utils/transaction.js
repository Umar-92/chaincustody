import mongoose from 'mongoose';

/**
 * Executes a multi-collection write inside a Mongoose session transaction.
 * Ensures atomic commit/abort and deterministic session cleanup.
 */
export async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
