import mongoose from 'mongoose';
import { applyImmutableHooks } from './plugins/immutablePlugin.js';

const AUDIT_ACTIONS = ['READ', 'WRITE', 'UPDATE', 'TRANSFER'];

const auditLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  action: {
    type: String,
    enum: AUDIT_ACTIONS,
    required: [true, 'Audit action is required'],
  },
  targetCollection: {
    type: String,
    required: [true, 'Target collection is required'],
    trim: true,
  },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
  },
  ipAddress: {
    type: String,
    default: null,
    trim: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    required: true,
  },
});

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ targetCollection: 1, action: 1 });
applyImmutableHooks(auditLogSchema, 'AuditLog');

const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

export { AUDIT_ACTIONS };
export default AuditLog;
