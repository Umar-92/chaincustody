import mongoose from 'mongoose';
import { applyImmutableHooks } from './plugins/immutablePlugin.js';

const custodyTransferSchema = new mongoose.Schema({
  evidenceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EvidenceItem',
    required: [true, 'EvidenceItem reference is required'],
  },
  releasedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Releasing user is required'],
  },
  receivedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Receiving user is required'],
  },
  purpose: {
    type: String,
    required: [true, 'Transfer purpose is required'],
    trim: true,
  },
  locationTransfer: {
    type: String,
    required: [true, 'Transfer location is required'],
    trim: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    required: true,
  },
});

custodyTransferSchema.index({ evidenceId: 1, timestamp: -1 });
applyImmutableHooks(custodyTransferSchema, 'CustodyTransfer');

const CustodyTransfer =
  mongoose.models.CustodyTransfer || mongoose.model('CustodyTransfer', custodyTransferSchema);

export default CustodyTransfer;
