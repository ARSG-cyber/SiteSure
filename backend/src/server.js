import { env } from './config/env.js';
import { pool } from './config/database.js';
import { runMigrations } from './db/migrate.js';
import { createApp } from './app.js';

async function start() {
  await runMigrations();
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`SiteSure API running on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start SiteSure server:', err);
  process.exit(1);
});
