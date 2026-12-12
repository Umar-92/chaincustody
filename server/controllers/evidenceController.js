import mongoose from 'mongoose';
import Case from '../models/Case.js';
import EvidenceItem from '../models/EvidenceItem.js';
import CustodyTransfer from '../models/CustodyTransfer.js';
import LabAnalysis from '../models/LabAnalysis.js';
import CourtExhibit from '../models/CourtExhibit.js';
import { extractClientIp, recordAuditLog } from '../middleware/auditLogger.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { validateEvidenceTransition } from '../utils/stateMachine.js';
import { runInTransaction } from '../utils/transaction.js';

const EVIDENCE_SUBSET_PROJECTION =
  'barcodeId caseId description category currentCustodianId itemStatus latestTransferSnapshot createdAt updatedAt';

/**
 * Transactional intake: creates EvidenceItem, increments Case.evidenceSummary, and writes AuditLog.
 */
export async function createEvidence(req, res, next) {
  try {
    const { barcodeId, caseId, description, category, initialLocation } = req.body;

    if (!barcodeId || !caseId || !description || !category) {
      return res.status(400).json({
        error: 'barcodeId, caseId, description, and category are required.',
      });
    }

    if (!mongoose.isValidObjectId(caseId)) {
      return res.status(400).json({ error: 'Invalid caseId ObjectId.' });
    }

    validateEvidenceTransition(null, 'Collected', req.user.role);

    const ipAddress = extractClientIp(req);
    const createdItem = await runInTransaction(async (session) => {
      const targetCase = await Case.findById(caseId).session(session);
      if (!targetCase) {
        const err = new Error('Referenced Case not found.');
        err.status = 404;
        throw err;
      }

      const now = new Date();
      const [item] = await EvidenceItem.create(
        [
          {
            barcodeId: barcodeId.trim(),
            caseId,
            description: description.trim(),
            category,
            currentCustodianId: req.user._id,
            itemStatus: 'Collected',
            latestTransferSnapshot: {
              releasedByName: req.user.name,
              receivedByName: req.user.name,
              locationTransfer: initialLocation?.trim() || 'Scene Seizure / Intake',
              timestamp: now,
            },
          },
        ],
        { session }
      );

      await Case.updateOne(
        { _id: caseId },
        {
          $inc: { 'evidenceSummary.totalItems': 1 },
          $set: { 'evidenceSummary.lastUpdatedAt': now },
        },
        { session }
      );

      await recordAuditLog(
        {
          userId: req.user._id,
          action: 'WRITE',
          targetCollection: 'evidenceitems',
          documentId: item._id,
          ipAddress,
        },
        session
      );

      return item;
    });

    res.locals.auditRecorded = true;
    return res.status(201).json({ evidence: createdItem.toObject() });
  } catch (err) {
    return next(err);
  }
}

/**
 * Query 1: Fast indexed barcode lookup with .lean() and subset projection.
 */
export async function getEvidenceByBarcode(req, res, next) {
  try {
    const { barcodeId } = req.params;
    const item = await EvidenceItem.findOne({ barcodeId: barcodeId.trim() })
      .select(EVIDENCE_SUBSET_PROJECTION)
      .populate('caseId', 'caseNumber title status')
      .populate('currentCustodianId', 'name badgeNumber role')
      .lean();

    if (!item) {
      return res.status(404).json({ error: `Evidence item '${barcodeId}' not found.` });
    }

    res.locals.auditDocumentId = item._id;
    return res.json({ evidence: item });
  } catch (err) {
    return next(err);
  }
}

/**
 * Query 3: Active custodian holdings queue using { currentCustodianId: 1, itemStatus: 1 } index.
 */
export async function getMyEvidenceQueue(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { currentCustodianId: req.user._id };

    if (req.query.itemStatus) {
      filter.itemStatus = req.query.itemStatus;
    }

    const [items, total] = await Promise.all([
      EvidenceItem.find(filter)
        .select(EVIDENCE_SUBSET_PROJECTION)
        .populate('caseId', 'caseNumber title status')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      EvidenceItem.countDocuments(filter),
    ]);

    return res.json({
      items,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Query 4: Full chronological chain combining CustodyTransfers, LabAnalyses, and CourtExhibits.
 */
export async function getEvidenceTimeline(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid evidence ID format.' });
    }

    const evidence = await EvidenceItem.findById(id)
      .select(EVIDENCE_SUBSET_PROJECTION)
      .populate('caseId', 'caseNumber title status')
      .populate('currentCustodianId', 'name badgeNumber role')
      .lean();

    if (!evidence) {
      return res.status(404).json({ error: 'Evidence item not found.' });
    }

    const [transfers, labAnalyses, courtExhibits] = await Promise.all([
      CustodyTransfer.find({ evidenceId: id })
        .select('evidenceId releasedBy receivedBy purpose locationTransfer timestamp')
        .populate('releasedBy receivedBy', 'name badgeNumber role')
        .sort({ timestamp: -1 })
        .lean(),
      LabAnalysis.find({ evidenceId: id })
        .select('evidenceId technicianId testType findings attachmentsUrl completedAt')
        .populate('technicianId', 'name badgeNumber role')
        .sort({ completedAt: -1 })
        .lean(),
      CourtExhibit.find({ evidenceId: id })
        .select('caseId evidenceId exhibitNumber presentedBy courtDate')
        .populate('presentedBy', 'name badgeNumber role')
        .sort({ courtDate: -1 })
        .lean(),
    ]);

    const timeline = [
      ...transfers.map((t) => ({
        eventType: 'CUSTODY_TRANSFER',
        eventAt: t.timestamp,
        record: t,
      })),
      ...labAnalyses.map((l) => ({
        eventType: 'LAB_ANALYSIS',
        eventAt: l.completedAt,
        record: l,
      })),
      ...courtExhibits.map((c) => ({
        eventType: 'COURT_EXHIBIT',
        eventAt: c.courtDate,
        record: c,
      })),
    ].sort((a, b) => new Date(a.eventAt) - new Date(b.eventAt));

    res.locals.auditDocumentId = evidence._id;
    return res.json({
      evidence,
      counts: {
        transfers: transfers.length,
        labAnalyses: labAnalyses.length,
        courtExhibits: courtExhibits.length,
      },
      timeline,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Paginated evidence list with optional itemStatus, category, and caseId filters.
 */
export async function listEvidence(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.query.itemStatus) {
      filter.itemStatus = req.query.itemStatus;
    }
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.caseId) {
      if (!mongoose.isValidObjectId(req.query.caseId)) {
        return res.status(400).json({ error: 'Invalid caseId filter.' });
      }
      filter.caseId = req.query.caseId;
    }

    const [items, total] = await Promise.all([
      EvidenceItem.find(filter)
        .select(EVIDENCE_SUBSET_PROJECTION)
        .populate('caseId', 'caseNumber title status')
        .populate('currentCustodianId', 'name badgeNumber role')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      EvidenceItem.countDocuments(filter),
    ]);

    return res.json({
      items,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    return next(err);
  }
}
