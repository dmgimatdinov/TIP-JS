import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createShutdown } from '../../src/lifecycle.js';

// Тестовые двойники: server.close и pool.end возвращают управляемые Promise.
function makeServer({ closeDelay = 0 } = {}) {
  return {
    close: () =>
      new Promise((resolve) => {
        if (closeDelay) setTimeout(resolve, closeDelay);
        else resolve();
      }),
  };
}

function makePool({ endDelay = 0 } = {}) {
  return {
    end: () =>
      new Promise((resolve) => {
        if (endDelay) setTimeout(resolve, endDelay);
        else resolve();
      }),
  };
}

function noopLogger() {
  return { log() {} };
}

describe('createShutdown — идемпотентность', () => {
  it('повторный вызов возвращает тот же Promise', async () => {
    const server = makeServer();
    const shutdown = createShutdown({ server, pool: null, logger: noopLogger(), timeoutMs: 1000 });
    const first = shutdown('SIGTERM');
    const second = shutdown('SIGINT');
    assert.equal(first, second);
    await first;
  });
});

describe('createShutdown — закрытие ресурсов', () => {
  it('закрывает сервер и пул', async () => {
    const server = makeServer();
    const pool = makePool();
    const shutdown = createShutdown({ server, pool, logger: noopLogger(), timeoutMs: 1000 });
    const result = await shutdown('SIGTERM');
    assert.equal(result.ok, true);
  });

  it('логирует итоговое событие shutdown', async () => {
    const events = [];
    const logger = { log: (level, event, fields) => events.push({ level, event, fields }) };
    const shutdown = createShutdown({
      server: makeServer(),
      pool: makePool(),
      logger,
      timeoutMs: 1000,
    });
    await shutdown('SIGTERM');
    const shutdownEvent = events.find((e) => e.event === 'shutdown');
    assert.ok(shutdownEvent, 'должно быть событие shutdown');
    assert.equal(shutdownEvent.fields.signal, 'SIGTERM');
  });
});

describe('createShutdown — таймаут', () => {
  it('завершается за короткое контролируемое время при зависшем close', async () => {
    // server.close никогда не резолвится — timeoutMs ограничит операцию.
    const server = {
      close: () => new Promise(() => {}),
    };
    const shutdown = createShutdown({ server, pool: null, logger: noopLogger(), timeoutMs: 50 });
    const start = Date.now();
    const result = await shutdown('SIGTERM');
    const elapsed = Date.now() - start;
    // Ожидание ~50мс, но не 10 секунд — тест остаётся быстрым.
    assert.ok(elapsed < 500, `shutdown занял слишком долго: ${elapsed}мс`);
    assert.equal(result.ok, false);
  });
});

describe('createShutdown — отказ ресурса', () => {
  it('помечает результат как неуспешный при ошибке server.close', async () => {
    const server = {
      close: () => Promise.reject(new Error('server close failed')),
    };
    const pool = makePool();
    const shutdown = createShutdown({ server, pool, logger: noopLogger(), timeoutMs: 1000 });
    const result = await shutdown('SIGTERM');
    assert.equal(result.ok, false);
  });

  it('продолжает работу при ошибке pool.end', async () => {
    const server = makeServer();
    const pool = { end: () => Promise.reject(new Error('pool end failed')) };
    const shutdown = createShutdown({ server, pool, logger: noopLogger(), timeoutMs: 1000 });
    const result = await shutdown('SIGTERM');
    assert.equal(result.ok, false);
  });
});
