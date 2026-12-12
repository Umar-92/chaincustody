import mongoose from 'mongoose';

const CASE_STATUSES = ['Open', 'Under Investigation', 'Trial', 'Closed'];

const evidenceSummarySchema = new mongoose.Schema(
  {
    totalItems: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const caseSchema = new mongoose.Schema(
  {
    caseNumber: {
      type: String,
      required: [true, 'Case number is required'],
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Case title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    leadInvestigatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Lead investigator is required'],
    },
    status: {
      type: String,
      enum: CASE_STATUSES,
      required: true,
      default: 'Open',
    },
    // Schema Subset Pattern: lightweight hot summary avoids loading nested evidence arrays on case lists
    evidenceSummary: {
      type: evidenceSummarySchema,
      default: () => ({ totalItems: 0, lastUpdatedAt: new Date() }),
    },
  },
  {
    timestamps: true,
  }
);

const Case = mongoose.models.Case || mongoose.model('Case', caseSchema);

export { CASE_STATUSES };
export default Case;
