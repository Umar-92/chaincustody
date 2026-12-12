import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';

export function extractClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || null;
}

/**
 * Writes an AuditLog entry, optionally bound to an active Mongoose transaction session.
 */
export async function recordAuditLog(
  { userId = null, action, targetCollection, documentId = null, ipAddress = null },
  session = null
) {
  const validDocId =
    documentId && mongoose.isValidObjectId(documentId) ? documentId : null;

  const entry = {
    userId: userId && mongoose.isValidObjectId(userId) ? userId : null,
    action,
    targetCollection,
    documentId: validDocId,
    ipAddress,
    timestamp: new Date(),
  };

  if (session) {
    const [created] = await AuditLog.create([entry], { session });
    return created;
  }

  return AuditLog.create(entry);
}

/**
 * Route-level middleware that automatically persists READ, WRITE, UPDATE, or TRANSFER
 * records to AuditLog upon successful response completion (unless already recorded in a transaction).
 */
export function auditLogger(action, targetCollection, resolveDocumentId = null) {
  return (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 400 || res.locals.auditRecorded) {
        return;
      }

      const documentId =
        typeof resolveDocumentId === 'function'
          ? resolveDocumentId(req, res)
          : res.locals.auditDocumentId || req.params.id || null;

      recordAuditLog({
        userId: req.user?._id || null,
        action,
        targetCollection,
        documentId,
        ipAddress: extractClientIp(req),
      }).catch((err) => {
        console.error(`[AuditLogger] Failed to write ${action} log for ${targetCollection}:`, err.message);
      });
    });

    next();
  };
}
