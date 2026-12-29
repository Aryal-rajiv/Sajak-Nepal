import mongoose, { type ClientSession } from 'mongoose';
import { env } from './env.ts';

// Neutralizes query operators in filters, as a second line of defence behind Zod.
// Our own operators (e.g. $in) must be wrapped in mongoose.trusted().
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', 'throw');

export async function connectDatabase(uri = env.MONGODB_URI): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // Unique indexes enforce business rules, so they must exist before we serve traffic.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export function inTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  return mongoose.connection.withSession((session) => session.withTransaction(() => work(session)));
}
