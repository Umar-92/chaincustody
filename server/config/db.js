import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;
let activeConnectPromise = null;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  const conn = mongoose.connection;

  conn.on('connected', () => {
    console.info(`[DB] Connected to MongoDB host: ${conn.host} (db: ${conn.name})`);
  });

  conn.on('reconnected', () => {
    console.info(`[DB] Reconnected to MongoDB host: ${conn.host} (db: ${conn.name})`);
  });

  conn.on('disconnected', () => {
    console.warn('[DB] MongoDB connection lost.');
  });

  conn.on('reconnectFailed', () => {
    console.error('[DB] MongoDB reconnection failed after exhausting retries.');
  });

  conn.on('error', (err) => {
    console.error(`[DB] MongoDB error: ${err.message}`);
  });
}

/**
 * Establishes a single pooled connection to MongoDB Atlas at application startup.
 * Uses process.env.MONGODB_URI and enforces maxPoolSize: 10 for Atlas M0 safety.
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not set.');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (mongoose.connection.readyState === 2 && activeConnectPromise) {
    return activeConnectPromise;
  }

  registerConnectionListeners();

  activeConnectPromise = mongoose
    .connect(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    })
    .then((instance) => instance.connection)
    .finally(() => {
      activeConnectPromise = null;
    });

  return activeConnectPromise;
}

/**
 * Synchronizes Mongoose schema indexes with MongoDB collections.
 * Safe to invoke after models are registered (e.g. when SYNC_INDEXES=true).
 */
export async function syncDatabaseIndexes() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error('Cannot sync indexes while MongoDB is not connected.');
  }

  const modelNames = mongoose.modelNames();
  if (modelNames.length === 0) {
    console.info('[DB] syncIndexes skipped: no Mongoose models registered.');
    return { syncedModels: [], details: {} };
  }

  const details = await mongoose.syncIndexes();
  console.info(`[DB] syncIndexes completed for models: ${modelNames.join(', ')}`);
  return { syncedModels: modelNames, details };
}

/**
 * Queries live connection state, host metadata, and admin ping latency.
 */
export async function getDatabaseHealth() {
  const readyState = mongoose.connection.readyState;
  const status = READY_STATE_LABELS[readyState] ?? 'unknown';
  const host = mongoose.connection.host || null;
  const database = mongoose.connection.name || null;

  if (readyState !== 1 || !mongoose.connection.db) {
    return {
      status,
      readyState,
      host,
      database,
      pingLatencyMs: null,
    };
  }

  const startNs = process.hrtime.bigint();
  try {
    await mongoose.connection.db.admin().ping();
    const pingLatencyMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;

    return {
      status,
      readyState,
      host,
      database,
      pingLatencyMs: Number(pingLatencyMs.toFixed(2)),
    };
  } catch (err) {
    return {
      status: 'error',
      readyState,
      host,
      database,
      pingLatencyMs: null,
      error: err.message,
    };
  }
}

/**
 * Gracefully closes the Mongoose connection pool.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.info('[DB] MongoDB connection closed cleanly.');
  }
}
