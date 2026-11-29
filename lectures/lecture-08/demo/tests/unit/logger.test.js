import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createLogger, requestLogger } from '../../src/logger.js';

// Контролируемые зависимости: output собирает строки в массив, clock фиксирован.
function captureOutput() {
  const lines = [];
  return { log: (s) => lines.push(s), lines };
}

const fixedClock = {
  nowIso: () => '2026-11-29T12:00:00.000Z',
  nowMs: () => 100,
};

describe('createLogger — уровни', () => {
  it('не записывает события ниже настроенного уровня', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    logger.log('debug', 'noise', { x: 1 });
    logger.log('info', 'signal', { x: 2 });
    assert.equal(out.lines.length, 1);
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.level, 'info');
    assert.equal(record.event, 'signal');
  });

  it('записывает warn и error при уровне info', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    logger.log('warn', 'w', {});
    logger.log('error', 'e', {});
    assert.equal(out.lines.length, 2);
  });

  it('каждая запись — один JSON на строку с timestamp', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'debug', output: out, clock: fixedClock });
    logger.log('info', 'evt', { method: 'GET' });
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.timestamp, '2026-11-29T12:00:00.000Z');
    assert.equal(record.method, 'GET');
  });
});

describe('createLogger — скрытие чувствительных полей', () => {
  it('скрывает password и connectionString на верхнем уровне', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    logger.log('error', 'db_error', {
      password: 's3cr3t',
      connectionString: 'postgresql://u:p@h/d',
      code: '23503',
    });
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.password, '[REDACTED]');
    assert.equal(record.connectionString, '[REDACTED]');
    assert.equal(record.code, '23503');
  });

  it('скрывает вложенные чувствительные поля независимо от регистра', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    logger.log('error', 'x', { detail: { Authorization: 'Bearer abc', Cookie: 'sid=1' } });
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.detail.Authorization, '[REDACTED]');
    assert.equal(record.detail.Cookie, '[REDACTED]');
  });
});

describe('requestLogger', () => {
  it('назначает X-Request-Id и логирует завершение запроса', async () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    let calls = 0;
    const steppingClock = { nowIso: () => 't', nowMs: () => (calls++ === 0 ? 100 : 104) };

    const middleware = requestLogger({
      logger,
      clock: steppingClock,
      createRequestId: () => 'fixed-id',
    });

    const req = { method: 'GET', url: '/api/tasks?priority=high', headers: {} };
    const handlers = [];
    const res = {
      statusCode: 200,
      setHeader() {},
      on(event, fn) {
        if (event === 'finish') handlers.push(fn);
      },
    };

    middleware(req, res, () => {});
    for (const fn of handlers) fn();

    assert.equal(out.lines.length, 1);
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.requestId, 'fixed-id');
    assert.equal(record.method, 'GET');
    // path без query string.
    assert.equal(record.path, '/api/tasks');
    assert.equal(record.status, 200);
    assert.equal(record.durationMs, 4);
  });

  it('принимает валидный X-Request-Id из заголовка', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    const middleware = requestLogger({
      logger,
      clock: fixedClock,
      createRequestId: () => 'fallback',
    });
    const handlers = [];
    const res = {
      statusCode: 200,
      setHeader() {},
      on: (e, fn) => e === 'finish' && handlers.push(fn),
    };
    const req = { method: 'GET', url: '/api/tasks', headers: { 'x-request-id': 'abc-123_def' } };
    middleware(req, res, () => {});
    for (const fn of handlers) fn();
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.requestId, 'abc-123_def');
  });

  it('отвергает небезопасный X-Request-Id и генерирует новый', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    const middleware = requestLogger({
      logger,
      clock: fixedClock,
      createRequestId: () => 'generated',
    });
    const handlers = [];
    const res = {
      statusCode: 200,
      setHeader() {},
      on: (e, fn) => e === 'finish' && handlers.push(fn),
    };
    const req = {
      method: 'GET',
      url: '/api/tasks',
      headers: { 'x-request-id': '../../etc/passwd' },
    };
    middleware(req, res, () => {});
    for (const fn of handlers) fn();
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.requestId, 'generated');
  });
});

describe('createLogger — child', () => {
  it('наследует bindings и порог уровня', () => {
    const out = captureOutput();
    const logger = createLogger({ level: 'info', output: out, clock: fixedClock });
    const child = logger.child({ service: 'api' });
    child.log('debug', 'ignored', {});
    child.log('info', 'kept', { requestId: 'r1' });
    assert.equal(out.lines.length, 1);
    const record = JSON.parse(out.lines[0]);
    assert.equal(record.service, 'api');
    assert.equal(record.requestId, 'r1');
  });
});
