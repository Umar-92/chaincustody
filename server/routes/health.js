import { Router } from 'express';
import { getDatabaseHealth } from '../config/db.js';

const router = Router();

router.get('/', async (_req, res) => {
  const db = await getDatabaseHealth();
  const isHealthy = db.status === 'connected';

  return res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    service: 'chaincustody-api',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: db.status,
      readyState: db.readyState,
      host: db.host,
      name: db.database,
      pingLatencyMs: db.pingLatencyMs,
      ...(db.error ? { error: db.error } : {}),
    },
  });
});

export default router;
