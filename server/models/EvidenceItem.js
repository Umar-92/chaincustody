import mongoose from 'mongoose';

const EVIDENCE_CATEGORIES = ['Weapon', 'Biological', 'Digital', 'Narcotics'];
const EVIDENCE_STATUSES = [
  'Collected',
  'TransferredToLab',
  'InAnalysis',
  'Analyzed',
  'ReadyForCourt',
  'AdmittedExhibit',
];

const latestTransferSnapshotSchema = new mongoose.Schema(
  {
    releasedByName: {
      type: String,
      default: null,
      trim: true,
    },
    receivedByName: {
      type: String,
      default: null,
      trim: true,
    },
    locationTransfer: {
      type: String,
      default: null,
      trim: true,
    },
    timestamp: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const evidenceItemSchema = new mongoose.Schema(
  {
    barcodeId: {
      type: String,
      required: [true, 'Barcode ID is required'],
      unique: true,
      trim: true,
    },
    caseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Case',
      required: [true, 'Case reference is required'],
    },
    description: {
      type: String,
      required: [true, 'Evidence description is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: EVIDENCE_CATEGORIES,
      required: [true, 'Evidence category is required'],
    },
    currentCustodianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Current custodian is required'],
    },
    itemStatus: {
      type: String,
      enum: EVIDENCE_STATUSES,
      required: true,
      default: 'Collected',
    },
    // Schema Subset Pattern: hot transfer snapshot for fast queue/table rendering without extra joins
    latestTransferSnapshot: {
      type: latestTransferSnapshotSchema,
      default: () => ({
        releasedByName: null,
        receivedByName: null,
        locationTransfer: null,
        timestamp: null,
      }),
    },
  },
  {
    timestamps: true,
  }
);

evidenceItemSchema.index({ caseId: 1, itemStatus: 1 });
evidenceItemSchema.index({ currentCustodianId: 1, itemStatus: 1 });

const EvidenceItem =
  mongoose.models.EvidenceItem || mongoose.model('EvidenceItem', evidenceItemSchema);

export { EVIDENCE_CATEGORIES, EVIDENCE_STATUSES };
export default EvidenceItem;
