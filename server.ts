import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/app.ts';
import { isMongoConfigured } from './server/mongo.ts';

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = createApiApp();

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProduction = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProduction) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyCircle server running on http://localhost:${PORT}`);
    console.log(
      isMongoConfigured()
        ? 'MongoDB URI configured — direct database persistence active.'
        : 'MONGODB_URI not set — configure it in Secrets or .env to enable database operations.'
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyCircle server:', err);
  process.exit(1);
});
