import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { readConfig, ConfigError } from '../../src/config.js';

describe('readConfig — значения по умолчанию', () => {
  it('применяет умолчания для отсутствующих переменных', () => {
    const cfg = readConfig({ DATABASE_URL: 'postgresql://u:p@h/d' });
    assert.equal(cfg.host, '127.0.0.1');
    assert.equal(cfg.port, 5505);
    assert.equal(cfg.enableDebugReset, false);
    assert.equal(cfg.environment, 'development');
    assert.equal(cfg.logLevel, 'info');
    assert.equal(cfg.releaseVersion, '0.0.0-local');
  });
});

describe('readConfig — валидация', () => {
  it('требует DATABASE_URL', () => {
    assert.throws(() => readConfig({}), ConfigError);
  });

  it('отклоняет порт вне диапазона 1024–65535', () => {
    assert.throws(() => readConfig({ DATABASE_URL: 'x', API_PORT: '80' }), ConfigError);
    assert.throws(() => readConfig({ DATABASE_URL: 'x', API_PORT: '70000' }), ConfigError);
  });

  it('отклоняет неизвестный NODE_ENV', () => {
    assert.throws(() => readConfig({ DATABASE_URL: 'x', NODE_ENV: 'staging' }), ConfigError);
  });
});

describe('readConfig — безопасность по умолчанию', () => {
  it('блокирует ENABLE_DEBUG_RESET=true в production', () => {
    assert.throws(
      () =>
        readConfig({
          DATABASE_URL: 'x',
          NODE_ENV: 'production',
          ENABLE_DEBUG_RESET: 'true',
        }),
      (error) => error instanceof ConfigError && /production/i.test(error.message),
    );
  });

  it('разрешает ENABLE_DEBUG_RESET=false в production', () => {
    const cfg = readConfig({
      DATABASE_URL: 'x',
      NODE_ENV: 'production',
      ENABLE_DEBUG_RESET: 'false',
    });
    assert.equal(cfg.enableDebugReset, false);
    assert.equal(cfg.environment, 'production');
  });
});
