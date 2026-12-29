import { createApp } from './app.ts';
import { connectDatabase, disconnectDatabase } from './config/database.ts';
import { env } from './config/env.ts';
import { logger } from './config/logger.ts';

const app = createApp();
await connectDatabase();
const server = app.listen(env.PORT, () => logger.info(`API listening on port ${env.PORT}`));

function shutDown(signal: string): void {
  logger.info(`${signal} received, shutting down`);
  server.close(() => {
    void disconnectDatabase().then(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutDown('SIGTERM'));
process.on('SIGINT', () => shutDown('SIGINT'));
