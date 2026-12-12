import mongoose from 'mongoose';
import AuditLog, { AUDIT_ACTIONS } from '../models/AuditLog.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

/**
 * Query 5: Admin paginated audit log lookup filtered by userId, action, targetCollection.
 */
export async function listAuditLogs(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query, {
      page: 1,
      limit: 25,
      maxLimit: 100,
    });

    const filter = {};
    if (req.query.userId) {
      if (!mongoose.isValidObjectId(req.query.userId)) {
        return res.status(400).json({ error: 'Invalid userId filter.' });
      }
      filter.userId = req.query.userId;
    }

    if (req.query.action) {
      if (!AUDIT_ACTIONS.includes(req.query.action)) {
        return res.status(400).json({
          error: `Invalid action filter. Valid actions: ${AUDIT_ACTIONS.join(', ')}.`,
        });
      }
      filter.action = req.query.action;
    }

    if (req.query.targetCollection) {
      filter.targetCollection = req.query.targetCollection.trim();
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .select('userId action targetCollection documentId ipAddress timestamp')
        .populate('userId', 'name badgeNumber role email')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.json({
      logs,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAuditLog(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid audit log ID format.' });
    }
    await AuditLog.findOneAndUpdate({ _id: id }, { $set: req.body });
    return res.status(200).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAuditLog(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid audit log ID format.' });
    }
    await AuditLog.deleteOne({ _id: id });
    return res.status(200).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
