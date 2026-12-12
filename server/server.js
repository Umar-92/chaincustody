import './config/env.js';
import app from './app.js';
import { connectDB, disconnectDB, syncDatabaseIndexes } from './config/db.js';
import './models/index.js';

const PORT = Number(process.env.PORT) || 5000;
let server;

async function startServer() {
  try {
    await connectDB();

    if (process.env.SYNC_INDEXES === 'true') {
      await syncDatabaseIndexes();
    }

    server = app.listen(PORT, () => {
      console.info(`[Server] ChainCustody API listening on port ${PORT}`);
    });
  } catch (err) {
    console.error(`[Server] Startup aborted: ${err.message}`);
    process.exit(1);
  }
}

async function handleShutdown(signal) {
  console.info(`[Server] Received ${signal}. Shutting down gracefully...`);
  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error(`[Server] Error during shutdown: ${err.message}`);
    process.exit(1);
  }
}

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));

startServer();
