import app from './app';
import { getJwtSecret } from './config/env';
import { connectDatabase, prisma } from './config/database';
import { logger } from './utils/logger';

async function start(): Promise<void> {
  getJwtSecret(); // fail at startup, not on the first login
  await connectDatabase();

  const port = Number(process.env.PORT) || 4000;
  const server = app.listen(port, () => {
    logger.info(`Server listening on port ${port}. API docs at /api/docs`);
  });

  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  logger.error('Failed to start server:', error);
  process.exitCode = 1;
});
