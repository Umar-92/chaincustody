# ChainCustody — MongoDB Database Design & Indexing Strategy

> **System:** ChainCustody (Forensic Evidence & Legal Chain of Custody System)  
> **Database:** MongoDB Atlas (M0 Free Tier — 512 MB Storage, Shared RAM/Working Set)  
> **ODM:** Mongoose (Node.js)

---

## 1. Architecture Overview & Collection Map

ChainCustody models the end-to-end lifecycle of physical and digital forensic evidence—from crime-scene seizure through storage vault management, custody handoffs, laboratory analysis, courtroom exhibit presentation, and tamper-evident compliance auditing.

The database is organized into **7 core MongoDB collections**:

| # | Collection | Mongoose Model | Purpose | Document Growth Profile |
|---|---|---|---|---|
| 1 | `users` | `User` | Investigators, evidence technicians, lab analysts, prosecutors, defense/court clerks, and admins | Low (hundreds–low thousands) |
| 2 | `cases` | `Case` | Legal/criminal cases grouping evidence, lead personnel, jurisdiction, and court docket metadata | Moderate |
| 3 | `evidenceitems` | `EvidenceItem` | Master registry & hot subset view of seized evidence items, current custodian, seal state, and QR/tag ID | Moderate–High |
| 4 | `custodytransfers` | `CustodyTransfer` | Append-only chronological handoff ledger (giver, receiver, witness, seal check, signatures, GPS/location) | High (many transfers per item) |
| 5 | `labanalyses` | `LabAnalysis` | Forensic laboratory requests, methodology, instrument telemetry, findings, and heavy report payloads | High |
| 6 | `courtexhibits` | `CourtExhibit` | Courtroom exhibit designations, admissibility rulings, chain-verification certificates, and hearing records | Low–Moderate |
| 7 | `auditlogs` | `AuditLog` | Immutable, hash-chained security and compliance audit trail of all mutations and access events | Very High (append-only) |

### Entity-Relationship & `ObjectId` Reference Diagram

```mermaid
erDiagram
    USERS ||--o{ CASES : "leadInvestigatorId / createdBy"
    USERS ||--o{ EVIDENCEITEMS : "collectedById / currentCustodianId"
    CASES ||--o{ EVIDENCEITEMS : "caseId"
    EVIDENCEITEMS ||--o{ CUSTODYTRANSFERS : "evidenceId"
    CASES ||--o{ CUSTODYTRANSFERS : "caseId"
    USERS ||--o{ CUSTODYTRANSFERS : "fromUserId / toUserId / witnessUserId"
    EVIDENCEITEMS ||--o{ LABANALYSES : "evidenceId"
    CASES ||--o{ LABANALYSES : "caseId"
    USERS ||--o{ LABANALYSES : "requestedById / assignedAnalystId"
    EVIDENCEITEMS ||--o{ COURTEXHIBITS : "evidenceId"
    CASES ||--o{ COURTEXHIBITS : "caseId"
    USERS ||--o{ COURTEXHIBITS : "submittedById / admittedByJudgeId"
    CASES ||--o{ AUDITLOGS : "caseId (optional)"
    USERS ||--o{ AUDITLOGS : "actorId"
```

---

## 2. Detailed Collection Schemas & `ObjectId` References

### 2.1 `Users` (`users`)
Stores authenticated system personnel, roles, agency affiliations, and credential hashes.

| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `fullName` | `String` | Required, trimmed |
| `email` | `String` | Required, unique, lowercase |
| `passwordHash` | `String` | Required (`bcryptjs` hash, `select: false` by default) |
| `badgeNumber` | `String` | Unique sparse/required agency identifier |
| `role` | `String` | Enum: `INVESTIGATOR`, `EVIDENCE_CUSTODIAN`, `LAB_ANALYST`, `PROSECUTOR`, `COURT_CLERK`, `ADMIN` |
| `department` | `String` | Agency / precinct / forensic unit |
| `isActive` | `Boolean` | Default `true` (soft-deactivation preserves audit integrity) |
| `lastLoginAt` | `Date` | Updated on successful authentication |
| `createdAt`, `updatedAt` | `Date` | Managed by Mongoose `timestamps: true` |

---

### 2.2 `Cases` (`cases`)
Represents criminal or civil proceedings under which evidence is collected.

| Field | Type | `ObjectId` Ref / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `caseNumber` | `String` | Required, unique (e.g., `CR-2026-04819`) |
| `title` | `String` | Required |
| `caseType` | `String` | Enum: `HOMICIDE`, `NARCOTICS`, `CYBERCRIME`, `ROBBERY`, `FRAUD`, `OTHER` |
| `status` | `String` | Enum: `OPEN`, `ACTIVE_INVESTIGATION`, `PROSECUTION`, `IN_TRIAL`, `CLOSED`, `ARCHIVED` |
| `jurisdiction` | `String` | Court/precinct jurisdiction |
| `leadInvestigatorId` | `ObjectId` | **Ref -> `Users._id`** (indexed) |
| `createdById` | `ObjectId` | **Ref -> `Users._id`** |
| `leadInvestigatorSnapshot` | `Object` | Subset: `{ fullName, badgeNumber, department }` |
| `evidenceCount` | `Number` | Denormalized counter for fast case list views |
| `openedAt` | `Date` | Case opening timestamp |
| `closedAt` | `Date` | Nullable |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

---

### 2.3 `EvidenceItems` (`evidenceitems`)
Master catalog for each physical or digital item. **Contains only the lightweight hot subset** needed for vault queues, barcode/QR lookups, and dashboards.

| Field | Type | `ObjectId` Ref / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `evidenceTagNumber` | `String` | Required, unique (barcode/QR identifier, e.g., `EV-2026-000912`) |
| `caseId` | `ObjectId` | **Ref -> `Cases._id`**, required |
| `caseNumberSnapshot` | `String` | Hot subset snapshot of `Cases.caseNumber` |
| `title` | `String` | Short item label (e.g., `"Encrypted NVMe SSD"`) |
| `category` | `String` | Enum: `BIOLOGICAL`, `FIREARM`, `DIGITAL`, `NARCOTICS`, `DOCUMENT`, `TRACE`, `OTHER` |
| `custodyStatus` | `String` | Enum: `COLLECTED`, `IN_STORAGE`, `IN_TRANSIT`, `IN_LAB`, `IN_COURT`, `DISPOSED` |
| `sealStatus` | `String` | Enum: `INTACT`, `BROKEN_FOR_LAB`, `RESEALED`, `COMPROMISED` |
| `currentSealId` | `String` | Active tamper-evident bag/seal serial |
| `storageLocation` | `String` | Vault / shelf / locker code |
| `collectedById` | `ObjectId` | **Ref -> `Users._id`**, required |
| `currentCustodianId` | `ObjectId` | **Ref -> `Users._id`**, required |
| `currentCustodianSnapshot` | `Object` | Subset: `{ fullName, badgeNumber, role }` |
| `collectedAt` | `Date` | Required |
| `lastTransferAt` | `Date` | Updated atomically on custody handoff |
| `transferCount` | `Number` | Default `0` |
| `latestLabSummary` | `Object` | Subset: `{ analysisId: ObjectId (Ref -> LabAnalyses), status, updatedAt }` |
| `exhibitSummary` | `Object` | Subset: `{ exhibitId: ObjectId (Ref -> CourtExhibits), exhibitNumber, admissibilityStatus }` |
| `initialSha256` | `String` | Digital evidence / intake manifest hash |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

---

### 2.4 `CustodyTransfers` (`custodytransfers`)
Stores the complete, unbounded, tamper-evident handoff history of each item outside the `EvidenceItems` document.

| Field | Type | `ObjectId` Ref / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `evidenceId` | `ObjectId` | **Ref -> `EvidenceItems._id`**, required |
| `caseId` | `ObjectId` | **Ref -> `Cases._id`**, required |
| `sequenceNumber` | `Number` | Monotonic per-evidence counter (`1, 2, 3...`) |
| `fromUserId` | `ObjectId` | **Ref -> `Users._id`**, required |
| `toUserId` | `ObjectId` | **Ref -> `Users._id`**, required |
| `witnessUserId` | `ObjectId` | **Ref -> `Users._id`**, optional |
| `transferStatus` | `String` | Enum: `PENDING_ACCEPTANCE`, `COMPLETED`, `REJECTED`, `CANCELLED` |
| `purpose` | `String` | Enum: `INTAKE`, `STORAGE_MOVE`, `LAB_SUBMISSION`, `LAB_RETURN`, `COURT_PRODUCTION`, `DISPOSAL` |
| `fromLocation` | `String` | Origin location |
| `toLocation` | `String` | Destination location |
| `sealIntactOnReceipt` | `Boolean` | Required upon acceptance |
| `sealSerialBefore` | `String` | Tamper-evident seal ID before transfer |
| `sealSerialAfter` | `String` | Tamper-evident seal ID after transfer |
| `signatureHash` | `String` | Cryptographic digest of transfer payload & acknowledgement |
| `previousTransferHash` | `String` | Links transfer chain (`null` for `sequenceNumber: 1`) |
| `notes` | `String` | Detailed condition & transport remarks |
| `transferredAt` | `Date` | Timestamp of handoff completion |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

---

### 2.5 `LabAnalyses` (`labanalyses`)
Dedicated collection for heavy forensic testing requests, instrument outputs, chain notes, and lab findings.

| Field | Type | `ObjectId` Ref / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `evidenceId` | `ObjectId` | **Ref -> `EvidenceItems._id`**, required |
| `caseId` | `ObjectId` | **Ref -> `Cases._id`**, required |
| `requestedById` | `ObjectId` | **Ref -> `Users._id`**, required |
| `assignedAnalystId` | `ObjectId` | **Ref -> `Users._id`**, nullable |
| `labUnit` | `String` | Enum: `DNA_BIOLOGY`, `TOXICOLOGY`, `BALLISTICS`, `DIGITAL_FORENSICS`, `LATENT_PRINTS`, `TRACE_CHEMISTRY` |
| `analysisStatus` | `String` | Enum: `QUEUED`, `IN_PROGRESS`, `PEER_REVIEW`, `COMPLETED`, `CANCELLED` |
| `priorityScore` | `Number` | `1` (Routine) to `100` (Court-ordered urgent) |
| `dueDate` | `Date` | SLA deadline |
| `methodology` | `String` | Validated SOP / protocol identifier |
| `findingsSummary` | `String` | Concise conclusion |
| `detailedReport` | `String` | Heavy narrative forensic report |
| `rawMeasurements` | `Mixed / Object` | Heavy instrument metrics, peak tables, hash trees, EXIF/disk metadata |
| `attachments` | `[Object]` | Metadata & storage keys for lab PDFs, spectra, and photos |
| `completedAt` | `Date` | Nullable |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

---

### 2.6 `CourtExhibits` (`courtexhibits`)
Tracks legal exhibit registration, admissibility rulings, and courtroom production state.

| Field | Type | `ObjectId` Ref / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `exhibitNumber` | `String` | Required, unique within case (e.g., `State-Ex-14A`) |
| `caseId` | `ObjectId` | **Ref -> `Cases._id`**, required |
| `evidenceId` | `ObjectId` | **Ref -> `EvidenceItems._id`**, required |
| `submittedById` | `ObjectId` | **Ref -> `Users._id`**, required |
| `verifiedByClerkId` | `ObjectId` | **Ref -> `Users._id`**, nullable |
| `admissibilityStatus` | `String` | Enum: `PROPOSED`, `AUTHENTICATED`, `ADMITTED`, `EXCLUDED`, `WITHDRAWN`, `RETURNED` |
| `hearingDate` | `Date` | Scheduled/actual hearing date |
| `courtroom` | `String` | Courtroom / docket reference |
| `chainVerifiedAtSubmission` | `Boolean` | Whether full custody chain passed cryptographic verification |
| `rulingNotes` | `String` | Judicial / stipulation notes |
| `stipulationDocumentKey` | `String` | Reference to signed stipulation/certification PDF |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |

---

### 2.7 `AuditLogs` (`auditlogs`)
Append-only compliance and security ledger capturing every authentication, custody mutation, seal discrepancy, and export.

| Field | Type | `ObjectId` Ref / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `actorId` | `ObjectId` | **Ref -> `Users._id`**, nullable for failed anonymous logins |
| `caseId` | `ObjectId` | **Ref -> `Cases._id`**, nullable |
| `resourceType` | `String` | Enum: `USER`, `CASE`, `EVIDENCE`, `TRANSFER`, `LAB_ANALYSIS`, `COURT_EXHIBIT`, `AUTH` |
| `resourceId` | `ObjectId` | Target document `_id` |
| `action` | `String` | e.g., `TRANSFER_COMPLETED`, `SEAL_BROKEN`, `EXHIBIT_ADMITTED`, `LOGIN_FAILED` |
| `severity` | `String` | Enum: `INFO`, `WARNING`, `CRITICAL` |
| `occurredAt` | `Date` | Required, indexed |
| `ipAddress` | `String` | Client IP for forensic accountability |
| `userAgent` | `String` | Client metadata |
| `beforeState` | `Mixed` | Minimal delta snapshot before mutation |
| `afterState` | `Mixed` | Minimal delta snapshot after mutation |
| `entryHash` | `String` | SHA-256 tamper-detection digest chaining `prevEntryHash` |
| `prevEntryHash` | `String` | Previous audit entry digest |

---

## 3. Application of the Schema Subset Pattern

Running on **MongoDB Atlas M0 (512 MB storage, constrained RAM/working set)** makes unbounded embedded arrays and bloated hot documents an immediate performance and scalability hazard. ChainCustody applies the **Schema Subset Pattern** across two complementary mechanisms:

### 3.1 Separating Hot Working-Set Documents from Heavy Historical Payloads
Instead of embedding `custodyHistory[]`, `labReports[]`, `courtRulings[]`, and `auditTrail[]` inside `EvidenceItems` or `Cases`:
- **Heavy & unbounded collections live independently:**
  - `CustodyTransfers` stores every handoff, witness sign-off, seal verification, and cryptographic link. An evidence item transferred 40 times does not bloat its `EvidenceItems` document or risk hitting MongoDB's 16 MB BSON limit.
  - `LabAnalyses` isolates verbose forensic narratives, raw instrument JSON (`rawMeasurements`), and attachment manifests from routine vault/custody lookups.
  - `CourtExhibits` isolates hearing transcripts, judicial rulings, and exhibit stipulation metadata.
  - `AuditLogs` isolates high-volume append-only security telemetry.
- **Hot summary subsets remain embedded:**
  - `EvidenceItems` caches lightweight, fixed-size snapshots:
    - `caseNumberSnapshot` (avoids `$lookup` on `Cases` for queue tables)
    - `currentCustodianSnapshot: { fullName, badgeNumber, role }` (avoids `$lookup` on `Users` for custody lists)
    - `latestLabSummary: { analysisId, status, updatedAt }`
    - `exhibitSummary: { exhibitId, exhibitNumber, admissibilityStatus }`
  - `Cases` caches `leadInvestigatorSnapshot` and `evidenceCount`, keeping case dashboard list queries single-collection operations.

### 3.2 Projection-Driven Hot Subsets for List, Queue, and Lookup Views
Every list, queue, and barcode/QR lookup endpoint applies explicit MongoDB projections (`.select(...)` / `.lean()`) so only the hot subset travels over the wire and enters Node.js memory:
- **Evidence Queue View:** Projects `_id`, `evidenceTagNumber`, `caseNumberSnapshot`, `title`, `category`, `custodyStatus`, `sealStatus`, `currentCustodianSnapshot`, `collectedAt`, and `lastTransferAt`—excluding `initialSha256`, `latestLabSummary`, and `exhibitSummary` unless needed.
- **Lab Worklist View:** Projects `_id`, `evidenceId`, `caseId`, `labUnit`, `analysisStatus`, `priorityScore`, `dueDate`, and `assignedAnalystId`—explicitly excluding heavy `detailedReport`, `rawMeasurements`, and `attachments` until an analyst opens the specific analysis detail view.
- **Audit Log Stream View:** Projects `_id`, `actorId`, `action`, `severity`, `resourceType`, `resourceId`, and `occurredAt`, deferring `beforeState`, `afterState`, and `userAgent` to drill-down inspection.

**Net Benefit:** Hot queries remain small enough to fit comfortably inside WiredTiger's free-tier cache, avoid expensive `$lookup` joins on list pages, and preserve fast response times under concurrent access.

---

## 4. Top 5 Frequently Accessed Queries & ESR Indexing Strategy

All compound indexes strictly follow MongoDB's **ESR Rule**:
1. **E**quality predicates first (exact-match fields narrow the B-tree scan immediately)
2. **S**ort fields next (provides pre-sorted index order and eliminates blocking in-memory `SORT` stages)
3. **R**ange predicates last (`$gte`, `$lte`, `$gt`, `$lt`, `$ne` scan contiguous index leaves)

---

### Query 1 — Case Evidence Queue (Filtered by Case & Custody Status, Sorted by Collection Date)
- **Endpoint / View:** Case Detail -> Evidence Inventory Table (`GET /api/cases/:caseId/evidence?status=IN_STORAGE`)
- **Query Pattern:**
  ```js
  db.evidenceitems
    .find({ caseId: ObjectId("..."), custodyStatus: "IN_STORAGE" })
    .sort({ collectedAt: -1 })
    .limit(25);
  ```
- **Supporting Compound Index:**
  ```js
  { caseId: 1, custodyStatus: 1, collectedAt: -1 }
  ```
- **ESR Breakdown:**
  - **E:** `caseId` (exact case scope), `custodyStatus` (exact status filter)
  - **S:** `collectedAt: -1` (pre-sorted newest-first without a blocking `SORT` stage)
  - **R:** None (optional pagination via `collectedAt < cursor` still aligns with the trailing key)

---

### Query 2 — Custodian Active Holdings Queue ("My Custody" Dashboard)
- **Endpoint / View:** Custodian / Investigator Portal -> Items Currently In My Possession (`GET /api/evidence/my-custody`)
- **Query Pattern:**
  ```js
  db.evidenceitems
    .find({ currentCustodianId: ObjectId("..."), custodyStatus: "IN_LAB" })
    .sort({ lastTransferAt: -1 })
    .limit(50);
  ```
- **Supporting Compound Index:**
  ```js
  { currentCustodianId: 1, custodyStatus: 1, lastTransferAt: -1 }
  ```
- **ESR Breakdown:**
  - **E:** `currentCustodianId` (isolates a single custodian's items), `custodyStatus` (filters active workflow stage)
  - **S:** `lastTransferAt: -1` (delivers most recently received items first via `IXSCAN` only)

---

### Query 3 — Chronological Chain-of-Custody Ledger for an Evidence Item
- **Endpoint / View:** Evidence Detail -> Chain of Custody Timeline & Verification (`GET /api/evidence/:id/transfers`)
- **Query Pattern:**
  ```js
  db.custodytransfers
    .find({
      evidenceId: ObjectId("..."),
      transferStatus: "COMPLETED",
      transferredAt: { $gte: startDate, $lte: endDate }
    })
    .sort({ sequenceNumber: -1 });
  ```
- **Supporting Compound Index:**
  ```js
  { evidenceId: 1, transferStatus: 1, sequenceNumber: -1, transferredAt: 1 }
  ```
- **ESR Breakdown:**
  - **E:** `evidenceId`, `transferStatus`
  - **S:** `sequenceNumber: -1` (placed *before* the range predicate so MongoDB streams transfers in strict reverse sequence order with zero in-memory sort)
  - **R:** `transferredAt` (`$gte`/`$lte` date window evaluated directly within the index scan)

---

### Query 4 — Forensic Lab Worklist Queue (Unit, Status, Priority Sort & SLA Window)
- **Endpoint / View:** Lab Portal -> Unit Triage Queue (`GET /api/lab-analyses?unit=TOXICOLOGY&status=QUEUED`)
- **Query Pattern:**
  ```js
  db.labanalyses
    .find({
      labUnit: "TOXICOLOGY",
      analysisStatus: "QUEUED",
      dueDate: { $lte: cutoffDate }
    })
    .sort({ priorityScore: -1 })
    .limit(30);
  ```
- **Supporting Compound Index:**
  ```js
  { labUnit: 1, analysisStatus: 1, priorityScore: -1, dueDate: 1 }
  ```
- **ESR Breakdown:**
  - **E:** `labUnit`, `analysisStatus`
  - **S:** `priorityScore: -1` (orders highest-priority court-urgent analyses first)
  - **R:** `dueDate` (`$lte` SLA cutoff filter evaluated on the trailing index key)

---

### Query 5 — Compliance Audit Trail Lookup (Case & Severity Window, Reverse Chronological)
- **Endpoint / View:** Compliance / Legal Review -> Audit Trail Inspector (`GET /api/audit-logs?caseId=...&severity=CRITICAL`)
- **Query Pattern:**
  ```js
  db.auditlogs
    .find({
      caseId: ObjectId("..."),
      severity: "CRITICAL",
      occurredAt: { $gte: fromDate, $lte: toDate }
    })
    .sort({ occurredAt: -1 })
    .limit(50);
  ```
- **Supporting Compound Index:**
  ```js
  { caseId: 1, severity: 1, occurredAt: -1 }
  ```
- **ESR Breakdown:**
  - **E:** `caseId`, `severity`
  - **S + R:** `occurredAt: -1` serves both the range predicate (`$gte`/`$lte`) and the descending chronological sort on the same field, enabling a single bounded backward index scan.

---

### Supplemental Single-Field Unique & Lookup Indexes
In addition to the 5 ESR query indexes above, the following single-field indexes support O(log N) barcode/QR scans, login authentication, and docket lookups:
- `users`: `{ email: 1 }` (`unique: true`), `{ badgeNumber: 1 }` (`unique: true, sparse: true`)
- `cases`: `{ caseNumber: 1 }` (`unique: true`)
- `evidenceitems`: `{ evidenceTagNumber: 1 }` (`unique: true`)
- `courtexhibits`: `{ caseId: 1, exhibitNumber: 1 }` (`unique: true`)
