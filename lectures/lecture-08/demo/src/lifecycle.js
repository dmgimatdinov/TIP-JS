// Корректное завершение по SIGINT/SIGTERM.
// Идемпотентный обработчик: повторный вызов возвращает уже созданный Promise.
// НЕ вызывает process.exit() внутри — точка входа назначает process.exitCode.

export function createShutdown({ server, pool, logger, timeoutMs = 10000 } = {}) {
  let inFlight = null;

  return function shutdown(signal) {
    if (inFlight) return inFlight;
    inFlight = doShutdown({ server, pool, logger, timeoutMs, signal });
    return inFlight;
  };
}

async function doShutdown({ server, pool, logger, timeoutMs, signal }) {
  const startedAt = Date.now();
  const steps = [];

  // Ждём закрытия сервера с таймаутом: новые подключения отклоняются,
  // текущие запросы дорабатывают.
  if (server) {
    steps.push(
      raceWithTimeout(server.close(), timeoutMs, 'server.close').catch((error) => ({
        ok: false,
        step: 'server.close',
        error,
      })),
    );
  }

  // Закрываем пул подключений базы.
  if (pool) {
    steps.push(
      raceWithTimeout(pool.end(), timeoutMs, 'pool.end').catch((error) => ({
        ok: false,
        step: 'pool.end',
        error,
      })),
    );
  }

  const results = await Promise.all(steps);
  const durationMs = Date.now() - startedAt;

  if (logger) {
    logger.log('info', 'shutdown', {
      signal,
      durationMs,
      steps: results.map((r) => (r && r.ok === false ? `${r.step}:failed` : 'ok')),
    });
  }

  const failed = results.some((r) => r && r.ok === false);
  return { ok: !failed, durationMs };
}

function raceWithTimeout(promise, ms, step) {
  return Promise.race([
    promise.then(() => ({ ok: true, step })),
    new Promise((resolve) => setTimeout(() => resolve({ ok: false, step, reason: 'timeout' }), ms)),
  ]);
}
