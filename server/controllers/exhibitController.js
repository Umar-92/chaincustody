import mongoose from 'mongoose';
import Case from '../models/Case.js';
import CourtExhibit from '../models/CourtExhibit.js';
import EvidenceItem from '../models/EvidenceItem.js';
import { extractClientIp, recordAuditLog } from '../middleware/auditLogger.js';
import { validateEvidenceTransition } from '../utils/stateMachine.js';
import { runInTransaction } from '../utils/transaction.js';

export async function createCourtExhibit(req, res, next) {
  try {
    const { evidenceId, caseId, exhibitNumber, courtDate } = req.body;

    if (!evidenceId || !exhibitNumber || !courtDate) {
      return res.status(400).json({
        error: 'evidenceId, exhibitNumber, and courtDate are required.',
      });
    }

    if (!mongoose.isValidObjectId(evidenceId)) {
      return res.status(400).json({ error: 'Invalid evidenceId ObjectId.' });
    }

    if (caseId && !mongoose.isValidObjectId(caseId)) {
      return res.status(400).json({ error: 'Invalid caseId ObjectId.' });
    }

    const ipAddress = extractClientIp(req);
    const result = await runInTransaction(async (session) => {
      const item = await EvidenceItem.findById(evidenceId).session(session);
      if (!item) {
        const err = new Error('Evidence item not found.');
        err.status = 404;
        throw err;
      }

      if (caseId && item.caseId.toString() !== caseId) {
        const err = new Error('Provided caseId does not match the evidence item case.');
        err.status = 409;
        throw err;
      }

      validateEvidenceTransition(item.itemStatus, 'AdmittedExhibit', req.user.role);

      const now = new Date();
      const [exhibit] = await CourtExhibit.create(
        [
          {
            caseId: item.caseId,
            evidenceId: item._id,
            exhibitNumber: exhibitNumber.trim(),
            presentedBy: req.user._id,
            courtDate: new Date(courtDate),
          },
        ],
        { session }
      );

      item.itemStatus = 'AdmittedExhibit';
      await item.save({ session });

      await Case.updateOne(
        { _id: item.caseId },
        { $set: { 'evidenceSummary.lastUpdatedAt': now } },
        { session }
      );

      await recordAuditLog(
        {
          userId: req.user._id,
          action: 'WRITE',
          targetCollection: 'courtexhibits',
          documentId: exhibit._id,
          ipAddress,
        },
        session
      );

      return {
        exhibit: exhibit.toObject(),
        evidence: item.toObject(),
      };
    });

    res.locals.auditRecorded = true;
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}
