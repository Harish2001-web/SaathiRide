import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { attachAuth, rateLimit } from './server/middleware/security.ts';
import { aiRouter } from './server/routes/ai.ts';
import { mapsRouter } from './server/routes/maps.ts';
import { createMatchingRouter } from './server/routes/matching.ts';
import { PlatformStore, createPlatformRouter } from './server/routes/platform.ts';
import { pricingRouter } from './server/routes/pricing.ts';

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve('firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId ?? '';
  } catch {
    return '';
  }
}

export function createApp() {
  const app = express();
  const store = new PlatformStore();
  const firebaseProjectId = loadFirebaseProjectId();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));
  app.use(attachAuth(firebaseProjectId));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      demoMode: store.settings.demoModeEnabled,
      timestamp: new Date().toISOString(),
    });
  });

  app.use(
    '/api/ai',
    rateLimit({ windowMs: 60_000, max: 20, prefix: 'ai' }),
    aiRouter
  );
  app.use(
    '/api/matching',
    rateLimit({ windowMs: 60_000, max: 60, prefix: 'matching' }),
    createMatchingRouter(() => store.journeys)
  );
  app.use('/api/pricing', pricingRouter);
  app.use(
    '/api/maps',
    rateLimit({ windowMs: 60_000, max: 60, prefix: 'maps' }),
    mapsRouter
  );
  app.use(
    '/api',
    rateLimit({ windowMs: 60_000, max: 120, prefix: 'api' }),
    createPlatformRouter(store)
  );

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Internal server error.' });
  });

  return { app, store };
}

async function startServer() {
  const { app } = createApp();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SaathiRide server listening on http://localhost:${port}`);
  });
}

// Start HTTP server unless imported by test runner
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
