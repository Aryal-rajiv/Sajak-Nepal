import { Schema, model } from 'mongoose';

/** Append-only. The hooks below stop application code from altering history. */
const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization' },
    action: { type: String, required: true },
    resourceType: { type: String, required: true },
    resourceId: { type: Schema.Types.ObjectId },
    changes: Schema.Types.Mixed,
    timestamp: { type: Date, required: true, default: Date.now },
    accessContext: { ip: String, userAgent: String, requestId: String },
  },
  { versionKey: false },
);
auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ actorId: 1, timestamp: -1 });
auditLogSchema.index({ resourceId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });

const refuse = () => {
  throw new Error('Audit logs are append-only');
};
auditLogSchema.pre(
  ['updateOne', 'updateMany', 'replaceOne', 'findOneAndUpdate', 'findOneAndReplace', 'findOneAndDelete', 'deleteMany'],
  refuse,
);
auditLogSchema.pre('deleteOne', { query: true, document: true }, refuse);
auditLogSchema.pre('save', function () {
  if (!this.isNew) refuse();
});

export const AuditLog = model('AuditLog', auditLogSchema, 'auditLogs');
