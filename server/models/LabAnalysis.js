import mongoose from 'mongoose';

const labAnalysisSchema = new mongoose.Schema({
  evidenceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EvidenceItem',
    required: [true, 'EvidenceItem reference is required'],
  },
  technicianId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Lab technician is required'],
  },
  testType: {
    type: String,
    required: [true, 'Test type is required'],
    trim: true,
  },
  findings: {
    type: String,
    required: [true, 'Findings are required'],
    trim: true,
  },
  attachmentsUrl: {
    type: String,
    default: null,
    trim: true,
  },
  completedAt: {
    type: Date,
    default: Date.now,
    required: true,
  },
});

labAnalysisSchema.index({ evidenceId: 1, completedAt: -1 });

const LabAnalysis =
  mongoose.models.LabAnalysis || mongoose.model('LabAnalysis', labAnalysisSchema);

export default LabAnalysis;
