import { buildApp } from './app';
import { env } from './config/env';
import { connectDatabase } from './db/prisma';

async function main(): Promise<void> {
  await connectDatabase();
  const app = await buildApp({ logger: env.nodeEnv !== 'test' });
  await app.listen({ port: env.port, host: env.host });
  app.log.info(`NoInfoAssistant API listening on http://${env.host}:${env.port}${env.apiPrefix}`);
}

main().catch((err) => {
  console.error('Failed to start NoInfoAssistant server:', err);
  process.exit(1);
});
