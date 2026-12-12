import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../config/env.js';
import bcrypt from 'bcryptjs';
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

const SEED_USERS = [
  {
    name: 'Det. Elena Vance',
    badgeNumber: 'OFF-1042',
    email: 'officer@chaincustody.local',
    role: 'Officer',
  },
  {
    name: 'Dr. Marcus Chen',
    badgeNumber: 'LAB-2088',
    email: 'labtech@chaincustody.local',
    role: 'LabTech',
  },
  {
    name: 'Hon. Patricia Sterling',
    badgeNumber: 'JDG-3005',
    email: 'judge@chaincustody.local',
    role: 'Judge',
  },
  {
    name: 'Alex Rivera',
    badgeNumber: 'ADM-0001',
    email: 'admin@chaincustody.local',
    role: 'Admin',
  },
];

async function upsertUser(profile, passwordHash) {
  return User.findOneAndUpdate(
    { email: profile.email },
    {
      $setOnInsert: {
        name: profile.name,
        badgeNumber: profile.badgeNumber,
        email: profile.email,
        passwordHash,
        role: profile.role,
        createdAt: new Date('2026-11-01T09:00:00Z'),
      },
    },
    { upsert: true, new: true }
  );
}

async function upsertCase(data) {
  return Case.findOneAndUpdate(
    { caseNumber: data.caseNumber },
    { $setOnInsert: data },
    { upsert: true, new: true }
  );
}

async function upsertEvidence(data) {
  return EvidenceItem.findOneAndUpdate(
    { barcodeId: data.barcodeId },
    { $setOnInsert: data },
    { upsert: true, new: true }
  );
}

async function ensureTransfer(data) {
  const existing = await CustodyTransfer.findOne({
    evidenceId: data.evidenceId,
    purpose: data.purpose,
    locationTransfer: data.locationTransfer,
    timestamp: data.timestamp,
  }).lean();

  if (existing) return existing;
  return CustodyTransfer.create(data);
}

async function ensureLabAnalysis(data) {
  const existing = await LabAnalysis.findOne({
    evidenceId: data.evidenceId,
    testType: data.testType,
  }).lean();

  if (existing) return existing;
  return LabAnalysis.create(data);
}

async function ensureCourtExhibit(data) {
  const existing = await CourtExhibit.findOne({
    caseId: data.caseId,
    evidenceId: data.evidenceId,
    exhibitNumber: data.exhibitNumber,
  }).lean();

  if (existing) return existing;
  return CourtExhibit.create(data);
}

async function ensureAuditLog(data) {
  const existing = await AuditLog.findOne({
    action: data.action,
    targetCollection: data.targetCollection,
    documentId: data.documentId,
    timestamp: data.timestamp,
  }).lean();

  if (existing) return existing;
  return AuditLog.create(data);
}

export async function runSeed() {
  const passwordHash = await bcrypt.hash('DemoChainCustody!2026', 10);

  const usersByRole = {};
  for (const profile of SEED_USERS) {
    usersByRole[profile.role] = await upsertUser(profile, passwordHash);
  }

  const officer = usersByRole.Officer;
  const labTech = usersByRole.LabTech;
  const judge = usersByRole.Judge;
  const admin = usersByRole.Admin;

  // 3 Criminal Cases
  const caseSpecs = [
    {
      caseNumber: 'CR-2026-0412',
      title: 'State v. Mercer — Harbor District Armed Robbery',
      description: 'Ballistics, firearm recovery, and surveillance DVR seizure from Pier 14 warehouse.',
      leadInvestigatorId: officer._id,
      status: 'Trial',
      evidenceSummary: { totalItems: 3, lastUpdatedAt: new Date('2026-12-08T15:30:00Z') },
    },
    {
      caseNumber: 'CR-2026-0589',
      title: 'State v. Kovalenko — Metro Lab Narcotics Distribution',
      description: 'Controlled substance seizure, encrypted mobile extraction, and chemical purity testing.',
      leadInvestigatorId: officer._id,
      status: 'Under Investigation',
      evidenceSummary: { totalItems: 3, lastUpdatedAt: new Date('2026-12-09T11:20:00Z') },
    },
    {
      caseNumber: 'CR-2026-0731',
      title: 'State v. Halstead — Northside Corporate Intrusion & Assault',
      description: 'Biological trace swabs, severed fiber-optic hardware, and workstation NVMe imaging.',
      leadInvestigatorId: officer._id,
      status: 'Open',
      evidenceSummary: { totalItems: 2, lastUpdatedAt: new Date('2026-12-10T09:15:00Z') },
    },
  ];

  const cases = {};
  for (const spec of caseSpecs) {
    cases[spec.caseNumber] = await upsertCase(spec);
  }

  // 8 Evidence Items across Weapon, Biological, Digital, and Narcotics in varied workflow stages
  const evidenceSpecs = [
    {
      barcodeId: 'EV-2026-1001',
      caseId: cases['CR-2026-0412']._id,
      description: '9mm semi-automatic pistol (serial partially obliterated, cleared & zipped)',
      category: 'Weapon',
      currentCustodianId: judge._id,
      itemStatus: 'AdmittedExhibit',
      latestTransferSnapshot: {
        releasedByName: officer.name,
        receivedByName: judge.name,
        locationTransfer: 'Superior Court Dept. 4 Evidence Clerk Desk',
        timestamp: new Date('2026-12-07T09:30:00Z'),
      },
    },
    {
      barcodeId: 'EV-2026-1002',
      caseId: cases['CR-2026-0412']._id,
      description: 'H.264 Warehouse NVR 4TB SATA Drive (write-blocked clone verified)',
      category: 'Digital',
      currentCustodianId: officer._id,
      itemStatus: 'ReadyForCourt',
      latestTransferSnapshot: {
        releasedByName: labTech.name,
        receivedByName: officer.name,
        locationTransfer: 'Precinct Vault B -> Court Prep Locker 12',
        timestamp: new Date('2026-12-08T15:30:00Z'),
      },
    },
    {
      barcodeId: 'EV-2026-1003',
      caseId: cases['CR-2026-0412']._id,
      description: 'Swab kit #A4 — bloodstain collected from east stairwell handrail',
      category: 'Biological',
      currentCustodianId: labTech._id,
      itemStatus: 'Analyzed',
      latestTransferSnapshot: {
        releasedByName: officer.name,
        receivedByName: labTech.name,
        locationTransfer: 'Forensic DNA & Serology Lab Bench 3',
        timestamp: new Date('2026-12-05T13:10:00Z'),
      },
    },
    {
      barcodeId: 'EV-2026-1004',
      caseId: cases['CR-2026-0589']._id,
      description: 'Heat-sealed brick (412g) white crystalline powder — field test positive',
      category: 'Narcotics',
      currentCustodianId: labTech._id,
      itemStatus: 'InAnalysis',
      latestTransferSnapshot: {
        releasedByName: officer.name,
        receivedByName: labTech.name,
        locationTransfer: 'Toxicology & Controlled Substances Intake',
        timestamp: new Date('2026-12-08T10:05:00Z'),
      },
    },
    {
      barcodeId: 'EV-2026-1005',
      caseId: cases['CR-2026-0589']._id,
      description: 'Encrypted smartphone (Faraday bag #FB-92, airplane mode active)',
      category: 'Digital',
      currentCustodianId: labTech._id,
      itemStatus: 'TransferredToLab',
      latestTransferSnapshot: {
        releasedByName: officer.name,
        receivedByName: labTech.name,
        locationTransfer: 'Digital Forensics Queue Locker 2',
        timestamp: new Date('2026-12-09T11:20:00Z'),
      },
    },
    {
      barcodeId: 'EV-2026-1006',
      caseId: cases['CR-2026-0589']._id,
      description: '32 glassine envelopes stamped "APEX" recovered from vehicle console',
      category: 'Narcotics',
      currentCustodianId: officer._id,
      itemStatus: 'Collected',
      latestTransferSnapshot: {
        releasedByName: officer.name,
        receivedByName: officer.name,
        locationTransfer: 'Central Property Vault — Bay C-14',
        timestamp: new Date('2026-12-09T08:45:00Z'),
      },
    },
    {
      barcodeId: 'EV-2026-1007',
      caseId: cases['CR-2026-0731']._id,
      description: '12-inch serrated tactical knife recovered from loading dock dumpster',
      category: 'Weapon',
      currentCustodianId: labTech._id,
      itemStatus: 'InAnalysis',
      latestTransferSnapshot: {
        releasedByName: officer.name,
        receivedByName: labTech.name,
        locationTransfer: 'Trace & Latent Print Examination Room 1',
        timestamp: new Date('2026-12-10T08:15:00Z'),
      },
    },
    {
      barcodeId: 'EV-2026-1008',
      caseId: cases['CR-2026-0731']._id,
      description: 'Buccal & fingernail scraping kit from victim intake examination',
      category: 'Biological',
      currentCustodianId: officer._id,
      itemStatus: 'Collected',
      latestTransferSnapshot: {
        releasedByName: officer.name,
        receivedByName: officer.name,
        locationTransfer: 'Cold Storage Refrigerator #2',
        timestamp: new Date('2026-12-10T09:15:00Z'),
      },
    },
  ];

  const evidence = {};
  for (const spec of evidenceSpecs) {
    evidence[spec.barcodeId] = await upsertEvidence(spec);
  }

  // Custody Transfers aligned with evidence workflow progression
  const transfers = [
    // EV-2026-1001 full chain through court admission
    {
      evidenceId: evidence['EV-2026-1001']._id,
      releasedBy: officer._id,
      receivedBy: labTech._id,
      purpose: 'Ballistics & test-fire comparison',
      locationTransfer: 'Harbor Evidence Vault -> Firearms & Toolmarks Lab',
      timestamp: new Date('2026-12-02T10:00:00Z'),
    },
    {
      evidenceId: evidence['EV-2026-1001']._id,
      releasedBy: labTech._id,
      receivedBy: officer._id,
      purpose: 'Return post-ballistics for trial preparation',
      locationTransfer: 'Firearms Lab -> Court Staging Locker 4',
      timestamp: new Date('2026-12-04T16:20:00Z'),
    },
    {
      evidenceId: evidence['EV-2026-1001']._id,
      releasedBy: officer._id,
      receivedBy: judge._id,
      purpose: 'Pre-trial exhibit authentication and custody handoff',
      locationTransfer: 'Superior Court Dept. 4 Evidence Clerk Desk',
      timestamp: new Date('2026-12-07T09:30:00Z'),
    },
    // EV-2026-1002
    {
      evidenceId: evidence['EV-2026-1002']._id,
      releasedBy: officer._id,
      receivedBy: labTech._id,
      purpose: 'Bit-stream forensic acquisition and hash verification',
      locationTransfer: 'Precinct Intake -> Digital Forensics Lab',
      timestamp: new Date('2026-12-03T11:00:00Z'),
    },
    {
      evidenceId: evidence['EV-2026-1002']._id,
      releasedBy: labTech._id,
      receivedBy: officer._id,
      purpose: 'Ready for court production',
      locationTransfer: 'Precinct Vault B -> Court Prep Locker 12',
      timestamp: new Date('2026-12-08T15:30:00Z'),
    },
    // EV-2026-1003
    {
      evidenceId: evidence['EV-2026-1003']._id,
      releasedBy: officer._id,
      receivedBy: labTech._id,
      purpose: 'STR DNA profiling',
      locationTransfer: 'Forensic DNA & Serology Lab Bench 3',
      timestamp: new Date('2026-12-05T13:10:00Z'),
    },
    // EV-2026-1004
    {
      evidenceId: evidence['EV-2026-1004']._id,
      releasedBy: officer._id,
      receivedBy: labTech._id,
      purpose: 'GC-MS chemical purity & weight verification',
      locationTransfer: 'Toxicology & Controlled Substances Intake',
      timestamp: new Date('2026-12-08T10:05:00Z'),
    },
    // EV-2026-1005
    {
      evidenceId: evidence['EV-2026-1005']._id,
      releasedBy: officer._id,
      receivedBy: labTech._id,
      purpose: 'Queued for UFED logical & physical extraction',
      locationTransfer: 'Digital Forensics Queue Locker 2',
      timestamp: new Date('2026-12-09T11:20:00Z'),
    },
    // EV-2026-1007
    {
      evidenceId: evidence['EV-2026-1007']._id,
      releasedBy: officer._id,
      receivedBy: labTech._id,
      purpose: 'Latent fingerprint & trace blood screening',
      locationTransfer: 'Trace & Latent Print Examination Room 1',
      timestamp: new Date('2026-12-10T08:15:00Z'),
    },
  ];

  const createdTransfers = [];
  for (const t of transfers) {
    createdTransfers.push(await ensureTransfer(t));
  }

  // Lab Analyses
  const analyses = [
    {
      evidenceId: evidence['EV-2026-1001']._id,
      technicianId: labTech._id,
      testType: 'NIBIN Ballistics & Breech-Face Comparison',
      findings: 'Test-fired cartridge casings matched 3 spent 9mm casings recovered at Pier 14.',
      attachmentsUrl: 'https://forensics.chaincustody.local/reports/NIBIN-2026-1001.pdf',
      completedAt: new Date('2026-12-04T14:15:00Z'),
    },
    {
      evidenceId: evidence['EV-2026-1002']._id,
      technicianId: labTech._id,
      testType: 'SHA-256 Forensic Disk Imaging & Timestamp Audit',
      findings: 'SHA-256 verified (e3b0c442...98fc). Video segment 22:14–22:31 intact with zero tampering.',
      attachmentsUrl: 'https://forensics.chaincustody.local/reports/DFIR-2026-1002.pdf',
      completedAt: new Date('2026-12-06T17:00:00Z'),
    },
    {
      evidenceId: evidence['EV-2026-1003']._id,
      technicianId: labTech._id,
      testType: 'Autosomal STR DNA Profiling (24 Loci)',
      findings: 'Single-source male DNA profile obtained; CODIS search match probability 1 in 4.8 trillion.',
      attachmentsUrl: 'https://forensics.chaincustody.local/reports/DNA-2026-1003.pdf',
      completedAt: new Date('2026-12-07T16:40:00Z'),
    },
  ];

  const createdAnalyses = [];
  for (const a of analyses) {
    createdAnalyses.push(await ensureLabAnalysis(a));
  }

  // Court Exhibits
  const exhibit = await ensureCourtExhibit({
    caseId: cases['CR-2026-0412']._id,
    evidenceId: evidence['EV-2026-1001']._id,
    exhibitNumber: 'People-Ex-1A',
    presentedBy: judge._id,
    courtDate: new Date('2026-12-07T10:30:00Z'),
  });

  // Initial Audit Logs
  const auditEntries = [
    {
      userId: admin._id,
      action: 'WRITE',
      targetCollection: 'users',
      documentId: officer._id,
      ipAddress: '127.0.0.1',
      timestamp: new Date('2026-12-01T08:00:00Z'),
    },
    {
      userId: officer._id,
      action: 'WRITE',
      targetCollection: 'cases',
      documentId: cases['CR-2026-0412']._id,
      ipAddress: '10.24.8.14',
      timestamp: new Date('2026-12-01T09:15:00Z'),
    },
    {
      userId: officer._id,
      action: 'WRITE',
      targetCollection: 'evidenceitems',
      documentId: evidence['EV-2026-1001']._id,
      ipAddress: '10.24.8.14',
      timestamp: new Date('2026-12-01T10:00:00Z'),
    },
    {
      userId: officer._id,
      action: 'TRANSFER',
      targetCollection: 'custodytransfers',
      documentId: createdTransfers[0]._id,
      ipAddress: '10.24.8.14',
      timestamp: new Date('2026-12-02T10:00:00Z'),
    },
    {
      userId: labTech._id,
      action: 'WRITE',
      targetCollection: 'labanalyses',
      documentId: createdAnalyses[0]._id,
      ipAddress: '10.24.12.40',
      timestamp: new Date('2026-12-04T14:15:00Z'),
    },
    {
      userId: judge._id,
      action: 'WRITE',
      targetCollection: 'courtexhibits',
      documentId: exhibit._id,
      ipAddress: '10.24.20.5',
      timestamp: new Date('2026-12-07T10:30:00Z'),
    },
    {
      userId: admin._id,
      action: 'READ',
      targetCollection: 'auditlogs',
      documentId: null,
      ipAddress: '10.24.1.10',
      timestamp: new Date('2026-12-09T18:00:00Z'),
    },
  ];

  for (const log of auditEntries) {
    await ensureAuditLog(log);
  }

  return {
    users: Object.keys(usersByRole).length,
    cases: Object.keys(cases).length,
    evidenceItems: Object.keys(evidence).length,
    custodyTransfers: createdTransfers.length,
    labAnalyses: createdAnalyses.length,
    courtExhibits: 1,
    auditLogs: auditEntries.length,
  };
}

async function main() {
  try {
    await connectDB();
    await syncDatabaseIndexes();
    const summary = await runSeed();
    console.info('[Seed] ChainCustody idempotent seed complete:', summary);
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Failed:', err.message);
    await disconnectDB();
    process.exit(1);
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  main();
}
