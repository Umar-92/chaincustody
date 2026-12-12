import mongoose from 'mongoose';

const courtExhibitSchema = new mongoose.Schema({
  caseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Case',
    required: [true, 'Case reference is required'],
  },
  evidenceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EvidenceItem',
    required: [true, 'EvidenceItem reference is required'],
  },
  exhibitNumber: {
    type: String,
    required: [true, 'Exhibit number is required'],
    trim: true,
  },
  presentedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Presenting user is required'],
  },
  courtDate: {
    type: Date,
    required: [true, 'Court date is required'],
  },
});

courtExhibitSchema.index({ caseId: 1, courtDate: -1 });

const CourtExhibit =
  mongoose.models.CourtExhibit || mongoose.model('CourtExhibit', courtExhibitSchema);

export default CourtExhibit;
