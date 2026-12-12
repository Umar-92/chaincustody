import mongoose from 'mongoose';
import {
  User,
  Case,
  EvidenceItem,
  CustodyTransfer,
  LabAnalysis,
  CourtExhibit,
  AuditLog,
} from '../models/index.js';

const TRACKED_MODELS = [
  { name: 'Users', model: User },
  { name: 'Cases', model: Case },
  { name: 'EvidenceItems', model: EvidenceItem },
  { name: 'CustodyTransfers', model: CustodyTransfer },
  { name: 'LabAnalyses', model: LabAnalysis },
  { name: 'CourtExhibits', model: CourtExhibit },
  { name: 'AuditLogs', model: AuditLog },
];

async function getCollectionIndexSummary({ name, model }) {
  const schemaIndexes = model.schema.indexes().map(([spec, opts]) => ({
    keys: spec,
    unique: Boolean(opts.unique),
  }));

  let liveStats = [];
  let statsSource = 'schema';

  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    try {
      const rawStats = await mongoose.connection.db
        .collection(model.collection.collectionName)
        .aggregate([{ $indexStats: {} }])
        .toArray();

      liveStats = rawStats.map((idx) => ({
        name: idx.name,
        key: idx.key,
        ops: idx.accesses?.ops ?? 0,
        since: idx.accesses?.since ?? null,
      }));
      statsSource = 'mongodb_$indexStats';
    } catch {
      // Fallback to schema-defined index specs if $indexStats is restricted
      liveStats = schemaIndexes.map((idx) => ({
        name: Object.entries(idx.keys)
          .map(([k, v]) => `${k}_${v}`)
          .join('_'),
        key: idx.keys,
        ops: null,
        since: null,
      }));
    }
  }

  return {
    collection: name,
    dbCollectionName: model.collection.collectionName,
    indexCount: liveStats.length || schemaIndexes.length,
    statsSource,
    indexes: liveStats,
  };
}

export async function getAnalyticsOverview(_req, res, next) {
  try {
    const [
      evidenceAgg,
      caseAgg,
      auditAgg,
      totalUsers,
      totalTransfers,
      totalLabAnalyses,
      totalCourtExhibits,
      indexUsage,
    ] = await Promise.all([
      EvidenceItem.aggregate([
        {
          $facet: {
            byCategory: [
              { $group: { _id: '$category', count: { $sum: 1 } } },
              { $sort: { count: -1, _id: 1 } },
            ],
            byStatus: [
              { $group: { _id: '$itemStatus', count: { $sum: 1 } } },
              { $sort: { count: -1, _id: 1 } },
            ],
            total: [{ $count: 'count' }],
          },
        },
      ]),
      Case.aggregate([
        {
          $facet: {
            byStatus: [
              { $group: { _id: '$status', count: { $sum: 1 } } },
              { $sort: { count: -1, _id: 1 } },
            ],
            total: [{ $count: 'count' }],
          },
        },
      ]),
      AuditLog.aggregate([
        {
          $facet: {
            byAction: [
              { $group: { _id: '$action', count: { $sum: 1 } } },
              { $sort: { count: -1, _id: 1 } },
            ],
            total: [{ $count: 'count' }],
          },
        },
      ]),
      User.countDocuments(),
      CustodyTransfer.countDocuments(),
      LabAnalysis.countDocuments(),
      CourtExhibit.countDocuments(),
      Promise.all(TRACKED_MODELS.map(getCollectionIndexSummary)),
    ]);

    const evFacet = evidenceAgg[0] || {};
    const caseFacet = caseAgg[0] || {};
    const auditFacet = auditAgg[0] || {};

    return res.json({
      generatedAt: new Date().toISOString(),
      totals: {
        users: totalUsers,
        cases: caseFacet.total?.[0]?.count ?? 0,
        evidenceItems: evFacet.total?.[0]?.count ?? 0,
        custodyTransfers: totalTransfers,
        labAnalyses: totalLabAnalyses,
        courtExhibits: totalCourtExhibits,
        auditLogs: auditFacet.total?.[0]?.count ?? 0,
      },
      evidenceByCategory: (evFacet.byCategory || []).map((r) => ({
        category: r._id,
        count: r.count,
      })),
      evidenceByStatus: (evFacet.byStatus || []).map((r) => ({
        status: r._id,
        count: r.count,
      })),
      casesByStatus: (caseFacet.byStatus || []).map((r) => ({
        status: r._id,
        count: r.count,
      })),
      auditLogsByAction: (auditFacet.byAction || []).map((r) => ({
        action: r._id,
        count: r.count,
      })),
      indexSummary: indexUsage,
    });
  } catch (err) {
    return next(err);
  }
}
