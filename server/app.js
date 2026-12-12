import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import usersRouter from './routes/users.js';
import casesRouter from './routes/cases.js';
import evidenceRouter from './routes/evidence.js';
import transfersRouter from './routes/transfers.js';
import labAnalysesRouter from './routes/labAnalyses.js';
import exhibitsRouter from './routes/exhibits.js';
import auditLogsRouter from './routes/auditLogs.js';
import analyticsRouter from './routes/analytics.js';

const app = express();

app.use(helmet());

const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests from this IP. Please try again later.',
  },
});

app.use('/api', apiLimiter);
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/cases', casesRouter);
app.use('/api/evidence', evidenceRouter);
app.use('/api/transfers', transfersRouter);
app.use('/api/lab-analyses', labAnalysesRouter);
app.use('/api/exhibits', exhibitsRouter);
app.use('/api/audit-logs', auditLogsRouter);
app.use('/api/analytics', analyticsRouter);

app.use((req, res) => {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, _req, res, _next) => {
  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      error: `Duplicate value for unique ${duplicateField}.`,
    });
  }

  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({
      error: err.message,
    });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error('[API] Unhandled error:', err);
  }

  return res.status(status).json({
    error: err.message || 'Internal server error',
    ...(err.code ? { code: err.code } : {}),
  });
});

export default app;
