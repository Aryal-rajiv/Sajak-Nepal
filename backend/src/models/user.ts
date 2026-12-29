import { ACCOUNT_STATUSES, ROLES } from '@sajag/shared';
import { type HydratedDocument, type InferSchemaType, Schema, model } from 'mongoose';

const userSchema = new Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    // Not unique: families often share one phone.
    phone: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    // Self-declared home area. Never use it to decide what someone may access.
    district: { type: String, required: true },
    municipality: { type: String, required: true },
    role: { type: String, enum: ROLES, required: true, default: 'citizen' },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization' },
    emailVerifiedAt: Date,
    accountStatus: { type: String, enum: ACCOUNT_STATUSES, required: true, default: 'active' },
    consent: {
      policyVersion: { type: String, required: true },
      acceptedAt: { type: Date, required: true },
    },
  },
  { timestamps: true },
);
userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ accountStatus: 1, createdAt: -1 });
userSchema.index({ organizationId: 1 });
userSchema.index({ createdAt: -1 });

export type UserDocument = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const User = model('User', userSchema, 'users');
