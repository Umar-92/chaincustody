import mongoose from 'mongoose';
import Case from '../models/Case.js';
import CustodyTransfer from '../models/CustodyTransfer.js';
import EvidenceItem from '../models/EvidenceItem.js';
import User from '../models/User.js';
import { extractClientIp, recordAuditLog } from '../middleware/auditLogger.js';
import {
  resolveTransferTargetStatus,
  validateEvidenceTransition,
} from '../utils/stateMachine.js';
import { runInTransaction } from '../utils/transaction.js';

export async function createTransfer(req, res, next) {
  try {
    const { evidenceId, receivedBy, purpose, locationTransfer, nextStatus } = req.body;

    if (!evidenceId || !receivedBy || !purpose || !locationTransfer) {
      return res.status(400).json({
        error: 'evidenceId, receivedBy, purpose, and locationTransfer are required.',
      });
    }

    if (!mongoose.isValidObjectId(evidenceId) || !mongoose.isValidObjectId(receivedBy)) {
      return res.status(400).json({ error: 'Invalid evidenceId or receivedBy ObjectId.' });
    }

    const ipAddress = extractClientIp(req);
    const result = await runInTransaction(async (session) => {
      const [item, receiver] = await Promise.all([
        EvidenceItem.findById(evidenceId).session(session),
        User.findById(receivedBy).select('name badgeNumber role').session(session),
      ]);

      if (!item) {
        const err = new Error('Evidence item not found.');
        err.status = 404;
        throw err;
      }

      if (!receiver) {
        const err = new Error('Receiving user not found.');
        err.status = 404;
        throw err;
      }

      const targetStatus = resolveTransferTargetStatus(item.itemStatus, nextStatus);
      validateEvidenceTransition(item.itemStatus, targetStatus, req.user.role);

      const now = new Date();
      const [transfer] = await CustodyTransfer.create(
        [
          {
            evidenceId: item._id,
            releasedBy: req.user._id,
            receivedBy: receiver._id,
            purpose: purpose.trim(),
            locationTransfer: locationTransfer.trim(),
            timestamp: now,
          },
        ],
        { session }
      );

      item.currentCustodianId = receiver._id;
      item.itemStatus = targetStatus;
      item.latestTransferSnapshot = {
        releasedByName: req.user.name,
        receivedByName: receiver.name,
        locationTransfer: locationTransfer.trim(),
        timestamp: now,
      };
      await item.save({ session });

      await Case.updateOne(
        { _id: item.caseId },
        { $set: { 'evidenceSummary.lastUpdatedAt': now } },
        { session }
      );

      await recordAuditLog(
        {
          userId: req.user._id,
          action: 'TRANSFER',
          targetCollection: 'custodytransfers',
          documentId: transfer._id,
          ipAddress,
        },
        session
      );

      return {
        transfer: transfer.toObject(),
        evidence: item.toObject(),
      };
    });

    res.locals.auditRecorded = true;
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function updateTransfer(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid transfer ID format.' });
    }
    await CustodyTransfer.findOneAndUpdate({ _id: id }, { $set: req.body });
    return res.status(200).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTransfer(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid transfer ID format.' });
    }
    await CustodyTransfer.deleteOne({ _id: id });
    return res.status(200).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
