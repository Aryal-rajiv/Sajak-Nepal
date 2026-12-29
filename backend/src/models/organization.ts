import { ORGANIZATION_CATEGORIES, ORGANIZATION_STATUSES } from '@sajag/shared';
import { type HydratedDocument, type InferSchemaType, Schema, model } from 'mongoose';

const organizationSchema = new Schema(
  {
    name: { type: String, required: true },
    category: { type: String, enum: ORGANIZATION_CATEGORIES, required: true },
    registrationNumber: { type: String, required: true },
    address: { type: String, required: true },
    district: { type: String, required: true },
    municipality: { type: String, required: true },
    operatingDistricts: { type: [String], required: true },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, required: true },
    representativeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    verificationStatus: { type: String, enum: ORGANIZATION_STATUSES, required: true, default: 'pending' },
    lastDecision: {
      type: new Schema(
        {
          decision: { type: String, required: true },
          reason: String,
          decidedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
          decidedAt: { type: Date, required: true },
        },
        { _id: false },
      ),
    },
  },
  { timestamps: true },
);
organizationSchema.index({ verificationStatus: 1, createdAt: -1 });
organizationSchema.index({ district: 1, verificationStatus: 1 });
organizationSchema.index({ registrationNumber: 1 });
// A representative can only have one application waiting at a time.
organizationSchema.index(
  { representativeId: 1 },
  { unique: true, partialFilterExpression: { verificationStatus: 'pending' }, name: 'one_pending_per_representative' },
);

export type OrganizationDocument = HydratedDocument<InferSchemaType<typeof organizationSchema>>;
export const Organization = model('Organization', organizationSchema, 'organizations');
