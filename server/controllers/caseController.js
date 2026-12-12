import mongoose from 'mongoose';
import Case, { CASE_STATUSES } from '../models/Case.js';
import EvidenceItem from '../models/EvidenceItem.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';

const CASE_LIST_PROJECTION =
  'caseNumber title description leadInvestigatorId status evidenceSummary createdAt updatedAt';
const EVIDENCE_QUEUE_PROJECTION =
  'barcodeId caseId description category currentCustodianId itemStatus latestTransferSnapshot createdAt updatedAt';

export async function listCases(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (req.query.status && CASE_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const [cases, total] = await Promise.all([
      Case.find(filter)
        .select(CASE_LIST_PROJECTION)
        .populate('leadInvestigatorId', 'name badgeNumber role')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Case.countDocuments(filter),
    ]);

    return res.json({
      cases,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createCase(req, res, next) {
  try {
    const { caseNumber, title, description, leadInvestigatorId, status } = req.body;
    if (!caseNumber || !title) {
      return res.status(400).json({ error: 'caseNumber and title are required.' });
    }

    const investigatorId = leadInvestigatorId || req.user._id;
    if (!mongoose.isValidObjectId(investigatorId)) {
      return res.status(400).json({ error: 'Invalid leadInvestigatorId.' });
    }

    const created = await Case.create({
      caseNumber,
      title,
      description: description || '',
      leadInvestigatorId: investigatorId,
      status: status || 'Open',
    });

    res.locals.auditDocumentId = created._id;
    return res.status(201).json({ case: created.toObject() });
  } catch (err) {
    return next(err);
  }
}

/**
 * Query 2a: Indexed case lookup by unique caseNumber with subset projection.
 */
export async function getCaseByNumber(req, res, next) {
  try {
    const { caseNumber } = req.params;
    const caseDoc = await Case.findOne({ caseNumber: caseNumber.trim() })
      .select(CASE_LIST_PROJECTION)
      .populate('leadInvestigatorId', 'name badgeNumber role')
      .lean();

    if (!caseDoc) {
      return res.status(404).json({ error: `Case '${caseNumber}' not found.` });
    }

    res.locals.auditDocumentId = caseDoc._id;
    return res.json({ case: caseDoc });
  } catch (err) {
    return next(err);
  }
}

/**
 * Query 2b: Paginated case evidence queue using { caseId: 1, itemStatus: 1 } index & subset projection.
 */
export async function getCaseEvidence(req, res, next) {
  try {
    const { caseId } = req.params;
    if (!mongoose.isValidObjectId(caseId)) {
      return res.status(400).json({ error: 'Invalid caseId ObjectId.' });
    }

    const { page, limit, skip } = parsePagination(req.query);
    const filter = { caseId };
    if (req.query.itemStatus) {
      filter.itemStatus = req.query.itemStatus;
    }

    const [caseExists, items, total] = await Promise.all([
      Case.findById(caseId).select('_id caseNumber title status evidenceSummary').lean(),
      EvidenceItem.find(filter)
        .select(EVIDENCE_QUEUE_PROJECTION)
        .populate('currentCustodianId', 'name badgeNumber role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      EvidenceItem.countDocuments(filter),
    ]);

    if (!caseExists) {
      return res.status(404).json({ error: 'Case not found.' });
    }

    res.locals.auditDocumentId = caseExists._id;
    return res.json({
      case: caseExists,
      items,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    return next(err);
  }
}
