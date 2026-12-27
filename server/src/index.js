import http from 'http';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { initSockets } from './sockets/index.js';
import { initWebPush } from './adapters/push.js';
import { startBackgroundJobs } from './jobs/index.js';

async function main() {
  await connectDB();
  console.log(`[DB] Connected to MongoDB: ${env.mongodbUri}`);

  initWebPush();

  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);
  startBackgroundJobs();

  server.listen(env.port, () => {
    console.log(`\n🚀 CityEase API listening on http://localhost:${env.port}`);
    console.log(`📚 OpenAPI Docs: http://localhost:${env.port}/api/docs`);
    console.log(`🌍 City Center: ${env.cityCenter.name} (${env.cityCenter.lat}, ${env.cityCenter.lng})\n`);
  });
}

main().catch((err) => {
  console.error('[FATAL] Failed to start server:', err);
  process.exit(1);
});
