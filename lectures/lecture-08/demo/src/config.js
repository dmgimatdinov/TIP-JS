// Конфигурация среды. readConfig принимает env параметром (тестируемость),
// не читает process.env напрямую. Production блокирует опасный debug reset.

export function readConfig(env = {}) {
  const host = readHost(env.API_HOST);
  const port = readPort(env.API_PORT);
  const connectionString = readConnectionString(env.DATABASE_URL);
  const enableDebugReset = readBool(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET', false);
  const environment = readEnvironment(env.NODE_ENV);
  const logLevel = readLogLevel(env.LOG_LEVEL);
  const releaseVersion = readReleaseVersion(env.RELEASE_VERSION);

  // Безопасность по умолчанию: опасный маршрут сброса не включается в production.
  if (environment === 'production' && enableDebugReset) {
    throw new ConfigError(
      'ENABLE_DEBUG_RESET=true запрещён в production. Отключите перед запуском.',
    );
  }

  return {
    host,
    port,
    connectionString,
    enableDebugReset,
    environment,
    logLevel,
    releaseVersion,
  };
}

function readHost(value) {
  const v = (value ?? '127.0.0.1').trim();
  if (!v || v.includes(' ') || v.length > 255) {
    throw new ConfigError('API_HOST: непустая строка без пробелов, не длиннее 255');
  }
  return v;
}

function readPort(value) {
  const n = Number(value ?? 5505);
  if (!Number.isInteger(n) || n < 1024 || n > 65535) {
    throw new ConfigError('API_PORT: целое от 1024 до 65535');
  }
  return n;
}

function readConnectionString(value) {
  const v = (value ?? '').trim();
  if (!v) throw new ConfigError('DATABASE_URL: обязательная непустая строка');
  return v;
}

function readBool(value, name, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  throw new ConfigError(`${name}: ожидается true или false`);
}

function readEnvironment(value) {
  const v = (value ?? 'development').toLowerCase();
  if (!['development', 'test', 'production'].includes(v)) {
    throw new ConfigError('NODE_ENV: development | test | production');
  }
  return v;
}

function readLogLevel(value) {
  const v = (value ?? 'info').toLowerCase();
  if (!['debug', 'info', 'warn', 'error'].includes(v)) {
    throw new ConfigError('LOG_LEVEL: debug | info | warn | error');
  }
  return v;
}

function readReleaseVersion(value) {
  const v = (value ?? '0.0.0-local').trim();
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(v)) {
    throw new ConfigError('RELEASE_VERSION: 1–64 символа (буквы, цифры, . _ -)');
  }
  return v;
}

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
    this.code = 'CONFIG_ERROR';
    this.status = 500;
  }
}
