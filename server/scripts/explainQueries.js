import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../config/env.js';
import mongoose from 'mongoose';
import { connectDB, disconnectDB, syncDatabaseIndexes } from '../config/db.js';
import {
  User,
  Case,
  EvidenceItem,
  CustodyTransfer,
  LabAnalysis,
  CourtExhibit,
  AuditLog,
} from '../models/index.js';

function collectStages(planNode, stages = []) {
  if (!planNode || typeof planNode !== 'object') return stages;

  const label = planNode.indexName
    ? `${planNode.stage} (${planNode.indexName})`
    : planNode.stage;
  if (label) stages.push(label);

  if (planNode.inputStage) {
    collectStages(planNode.inputStage, stages);
  }
  if (Array.isArray(planNode.inputStages)) {
    for (const child of planNode.inputStages) {
      collectStages(child, stages);
    }
  }
  return stages;
}

function summarizeExplain(name, explainResult) {
  const winningPlan =
    explainResult?.queryPlanner?.winningPlan ||
    explainResult?.stages?.[0]?.$cursor?.queryPlanner?.winningPlan ||
    null;

  const stats =
    explainResult?.executionStats ||
    explainResult?.stages?.[0]?.$cursor?.executionStats ||
    {};

  const stages = collectStages(winningPlan);
  const hasIxScan = stages.some((s) => s.startsWith('IXSCAN') || s.startsWith('IDHACK'));
  const hasCollScan = stages.some((s) => s.startsWith('COLLSCAN'));
  const hasBlockingSort = stages.some((s) => s === 'SORT');

  const scanType = hasCollScan ? 'COLLSCAN' : hasIxScan ? 'IXSCAN' : stages[0] || 'UNKNOWN';

  return {
    query: name,
    scanType,
    blockingSort: hasBlockingSort ? 'YES' : 'NO',
    nReturned: stats.nReturned ?? 0,
    totalKeysExamined: stats.totalKeysExamined ?? 0,
    totalDocsExamined: stats.totalDocsExamined ?? 0,
    executionTimeMillis: stats.executionTimeMillis ?? 0,
    winningPlan: stages.join(' -> '),
  };
}

export async function runExplainReport() {
  const [sampleUser, sampleCase, sampleEvidence] = await Promise.all([
    User.findOne({ role: 'LabTech' }).select('_id').lean(),
    Case.findOne({ caseNumber: 'CR-2026-0412' }).select('_id caseNumber').lean(),
    EvidenceItem.findOne({ barcodeId: 'EV-2026-1001' }).select('_id barcodeId').lean(),
  ]);

  if (!sampleUser || !sampleCase || !sampleEvidence) {
    console.warn(
      '[Explain] Seeded records not found; running explain with placeholder IDs. Run "npm run seed" for populated metrics.'
    );
  }

  const userId = sampleUser?._id || new mongoose.Types.ObjectId();
  const caseId = sampleCase?._id || new mongoose.Types.ObjectId();
  const caseNumber = sampleCase?.caseNumber || 'CR-2026-0412';
  const evidenceId = sampleEvidence?._id || new mongoose.Types.ObjectId();
  const barcodeId = sampleEvidence?.barcodeId || 'EV-2026-1001';

  const queries = [
    {
      name: '1. Evidence Barcode Lookup (barcodeId)',
      exec: () =>
        EvidenceItem.findOne({ barcodeId })
          .select('barcodeId caseId description category currentCustodianId itemStatus latestTransferSnapshot')
          .lean()
          .explain('executionStats'),
    },
    {
      name: '2a. Case Lookup by Case Number (caseNumber)',
      exec: () =>
        Case.findOne({ caseNumber })
          .select('caseNumber title leadInvestigatorId status evidenceSummary')
          .lean()
          .explain('executionStats'),
    },
    {
      name: '2b. Case Evidence Queue (caseId + itemStatus)',
      exec: () =>
        EvidenceItem.find({ caseId, itemStatus: 'AdmittedExhibit' })
          .select('barcodeId description category currentCustodianId itemStatus latestTransferSnapshot')
          .limit(20)
          .lean()
          .explain('executionStats'),
    },
    {
      name: '3. My Custody Queue (currentCustodianId + itemStatus)',
      exec: () =>
        EvidenceItem.find({ currentCustodianId: userId, itemStatus: 'InAnalysis' })
          .select('barcodeId caseId description category itemStatus latestTransferSnapshot')
          .limit(20)
          .lean()
          .explain('executionStats'),
    },
    {
      name: '4a. Timeline: CustodyTransfers (evidenceId + timestamp)',
      exec: () =>
        CustodyTransfer.find({ evidenceId })
          .sort({ timestamp: -1 })
          .lean()
          .explain('executionStats'),
    },
    {
      name: '4b. Timeline: LabAnalyses (evidenceId + completedAt)',
      exec: () =>
        LabAnalysis.find({ evidenceId })
          .sort({ completedAt: -1 })
          .lean()
          .explain('executionStats'),
    },
    {
      name: '4c. Timeline: CourtExhibits (caseId + courtDate)',
      exec: () =>
        CourtExhibit.find({ caseId })
          .sort({ courtDate: -1 })
          .lean()
          .explain('executionStats'),
    },
    {
      name: '5a. Admin AuditLogs: Recent Stream (timestamp)',
      exec: () =>
        AuditLog.find({})
          .sort({ timestamp: -1 })
          .limit(25)
          .lean()
          .explain('executionStats'),
    },
    {
      name: '5b. Admin AuditLogs: By User (userId + timestamp)',
      exec: () =>
        AuditLog.find({ userId })
          .sort({ timestamp: -1 })
          .limit(25)
          .lean()
          .explain('executionStats'),
    },
    {
      name: '5c. Admin AuditLogs: By Collection & Action',
      exec: () =>
        AuditLog.find({ targetCollection: 'evidenceitems', action: 'WRITE' })
          .limit(25)
          .lean()
          .explain('executionStats'),
    },
  ];

  const reportRows = [];
  for (const q of queries) {
    const rawExplain = await q.exec();
    reportRows.push(summarizeExplain(q.name, rawExplain));
  }

  console.log('\n=== ChainCustody MongoDB Index Verification Report (executionStats) ===\n');
  console.table(
    reportRows.map((row) => ({
      Query: row.query,
      Scan: row.scanType,
      SortStage: row.blockingSort,
      nReturned: row.nReturned,
      KeysExamined: row.totalKeysExamined,
      DocsExamined: row.totalDocsExamined,
      TimeMs: row.executionTimeMillis,
    }))
  );

  console.log('--- Winning Plan Details ---');
  for (const row of reportRows) {
    console.log(`[${row.scanType}] ${row.query}`);
    console.log(`   Plan: ${row.winningPlan}`);
  }

  const collScans = reportRows.filter((r) => r.scanType === 'COLLSCAN');
  if (collScans.length > 0) {
    console.warn(
      `\n[WARNING] ${collScans.length} query/queries fell back to COLLSCAN: ${collScans
        .map((c) => c.query)
        .join(', ')}`
    );
  } else {
    console.log('\n[PASS] All queries executed via IXSCAN with zero COLLSCAN fallbacks.\n');
  }

  return reportRows;
}

async function main() {
  try {
    await connectDB();
    await syncDatabaseIndexes();
    await runExplainReport();
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[Explain] Failed:', err.message);
    await disconnectDB();
    process.exit(1);
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  main();
}
