# ChainCustody — Forensic Evidence & Chain-of-Custody Management System

ChainCustody is a full-stack MERN application designed to track digital and physical forensic evidence across its complete lifecycle—from initial crime-scene intake and secure storage transfers to laboratory analysis and court exhibit presentation. Built with strict role-based access control (RBAC), immutable audit logging, and Equality-Sort-Range (ESR) optimized MongoDB indexing, it ensures verifiable evidentiary integrity at every stage.

---

## Key Features

- **Role-Based Access Control (RBAC):** Distinct permissions and workflows across investigators, forensic lab technicians, legal/court officials, and system administrators using JWT authentication.
- **End-to-End Custody Tracking:** Chronological tracking of every physical or digital handoff (`CustodyTransfer`), preventing unauthorized modifications or broken custody chains.
- **Forensic Lab Analysis & Court Exhibits:** Structured recording of laboratory test findings (`LabAnalysis`) and formal legal exhibit admissions (`CourtExhibit`).
- **Immutable Audit Trail:** Automatic logging (`AuditLog`) of critical state changes, transfers, and access events for compliance and verification.
- **ESR-Optimized MongoDB Indexing:** Compound indexes engineered using the Equality-Sort-Range (ESR) rule and verified with query execution plans (`explainQueries.js`) to guarantee index scans (`IXSCAN`).

---

## Tech Stack

- **Frontend:** React, Vite, React Router, Custom Modular CSS / Bootstrap
- **Backend:** Node.js, Express.js, Mongoose ODM, JSON Web Tokens (JWT), bcrypt
- **Database:** MongoDB Atlas (7-collection relational-document hybrid schema)

---

## Database Architecture & Collections

The `chaincustody` database consists of 7 core Mongoose collections:

| Collection | Purpose |
| :--- | :--- |
| `users` | System accounts, hashed credentials, badge/ID metadata, and RBAC roles |
| `cases` | Criminal/forensic investigation case files, status, and assigned personnel |
| `evidenceitems` | Individual physical/digital items linked to cases, hashes, and current custodians |
| `custodytransfers` | Timestamped chain-of-custody handoff records between authorized personnel |
| `labanalyses` | Forensic examination reports, methodology, and analytical findings |
| `courtexhibits` | Legal exhibit tags, admissibility status, and courtroom presentation records |
| `auditlogs` | Append-only security and activity audit trail across system operations |

---

## Project Structure

```text
chaincustody/
├── client/                 # React + Vite frontend application
│   ├── src/                # Components, pages, context/auth, and stylesheets
│   └── package.json
├── server/                 # Node.js + Express + Mongoose backend API
│   ├── config/             # Database connection & index synchronization
│   ├── controllers/        # Route handlers & business logic
│   ├── middleware/         # JWT verification, RBAC guards, & audit logging
│   ├── models/             # 7 Mongoose schemas & ESR compound indexes
│   ├── routes/             # REST API endpoints
│   ├── scripts/            # Query plan verification (explainQueries.js)
│   └── seed/               # Idempotent database seeder (seed.js)
├── docs/                   # Architecture notes, schema diagrams, & query analysis
├── .env.example            # Environment variable template
├── .gitignore
└── README.md
