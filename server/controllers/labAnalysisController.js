import mongoose from 'mongoose';
import Case from '../models/Case.js';
import EvidenceItem from '../models/EvidenceItem.js';
import LabAnalysis from '../models/LabAnalysis.js';
import { extractClientIp, recordAuditLog } from '../middleware/auditLogger.js';
import { validateEvidenceTransition } from '../utils/stateMachine.js';
import { runInTransaction } from '../utils/transaction.js';

export async function createLabAnalysis(req, res, next) {
  try {
    const { evidenceId, testType, findings, attachmentsUrl } = req.body;

    if (!evidenceId || !testType || !findings) {
      return res.status(400).json({
        error: 'evidenceId, testType, and findings are required.',
      });
    }

    if (!mongoose.isValidObjectId(evidenceId)) {
      return res.status(400).json({ error: 'Invalid evidenceId ObjectId.' });
    }

    const ipAddress = extractClientIp(req);
    const result = await runInTransaction(async (session) => {
      const item = await EvidenceItem.findById(evidenceId).session(session);
      if (!item) {
        const err = new Error('Evidence item not found.');
        err.status = 404;
        throw err;
      }

      validateEvidenceTransition(item.itemStatus, 'Analyzed', req.user.role);

      const now = new Date();
      const [analysis] = await LabAnalysis.create(
        [
          {
            evidenceId: item._id,
            technicianId: req.user._id,
            testType: testType.trim(),
            findings: findings.trim(),
            attachmentsUrl: attachmentsUrl ? attachmentsUrl.trim() : null,
            completedAt: now,
          },
        ],
        { session }
      );

      item.itemStatus = 'Analyzed';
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
          targetCollection: 'labanalyses',
          documentId: analysis._id,
          ipAddress,
        },
        session
      );

      return {
        labAnalysis: analysis.toObject(),
        evidence: item.toObject(),
      };
    });

    res.locals.auditRecorded = true;
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}
