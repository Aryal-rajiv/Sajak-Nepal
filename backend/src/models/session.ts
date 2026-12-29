import { type HydratedDocument, type InferSchemaType, Schema, model } from 'mongoose';

/** One signed-in device. Refresh tokens rotate; only hashes of their ids are stored. */
const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    currentTokenHash: { type: String, required: true },
    previousTokenHash: String,
    rotatedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    userAgent: String,
    ip: String,
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type SessionDocument = HydratedDocument<InferSchemaType<typeof sessionSchema>>;
export const Session = model('Session', sessionSchema, 'sessions');
