import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, inject } from 'vitest';

const uri = new URL(inject('mongoUri'));
uri.pathname = `/test-${randomUUID()}`;
Object.assign(process.env, {
  NODE_ENV: 'test',
  MONGODB_URI: uri.href,
  FRONTEND_URL: 'http://localhost:5173',
  JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret',
  JWT_REFRESH_SECRET: 'test-refresh-secret-test-refresh-secret',
});

beforeAll(async () => {
  const { connectDatabase } = await import('../src/config/database.ts');
  await import('../src/app.ts');
  await connectDatabase();
});
afterAll(async () => {
  const { disconnectDatabase } = await import('../src/config/database.ts');
  await disconnectDatabase();
});
