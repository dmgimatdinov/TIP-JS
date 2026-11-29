// Health-эндпоинты: liveness (без базы) и readiness (с store.ping()).
import { Router } from 'express';

// createHealthRouter({ store, releaseVersion }) — store нужен только для readiness.
// Liveness НЕ обращается к store: отказ базы не означает, что процесс завис.
export function createHealthRouter({ store, releaseVersion } = {}) {
  const router = Router();
  const version = String(releaseVersion ?? '0.0.0-local');

  router.get('/live', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  router.get('/ready', async (_req, res) => {
    try {
      await store.ping();
      res.status(200).json({ status: 'ready', version });
    } catch {
      // Безопасное тело: без SQLSTATE, адреса, пароля, stack trace.
      res.status(503).json({ status: 'not_ready', version });
    }
  });

  return router;
}
