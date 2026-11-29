// Структурированные JSON-логи и request id.
// Зависимости output/clock/createRequestId передаются явно — для тестируемости.
import { randomUUID } from 'node:crypto';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const REDACT_KEYS = new Set(
  ['password', 'authorization', 'cookie', 'connectionstring'].map((k) => k.toLowerCase()),
);
const REDACTED = '[REDACTED]';

export function createLogger({ level = 'info', output = console, clock = defaultClock } = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;
  return {
    log(levelName, event, fields = {}) {
      const lvl = LEVELS[levelName] ?? LEVELS.info;
      if (lvl < threshold) return;
      const record = {
        timestamp: clock.nowIso(),
        level: levelName,
        event,
        ...redact(fields),
      };
      output.log(JSON.stringify(record));
    },
    child(bindings) {
      const parent = this;
      return {
        log(levelName, event, fields = {}) {
          parent.log(levelName, event, { ...bindings, ...fields });
        },
      };
    },
  };
}

// Middleware: назначает/пробрасывает X-Request-Id, логирует завершение запроса.
export function requestLogger({
  logger,
  createRequestId = defaultRequestId,
  clock = defaultClock,
} = {}) {
  return function requestLogging(req, res, next) {
    const requestId = safeRequestId(req.headers['x-request-id'], createRequestId);
    res.setHeader('X-Request-Id', requestId);

    const start = clock.nowMs();
    res.on('finish', () => {
      const durationMs = Number((clock.nowMs() - start).toFixed(3));
      logger.log('info', 'http_request', {
        requestId,
        method: req.method,
        // path без query string — query может содержать пользовательские данные.
        path: stripQuery(req.url),
        status: res.statusCode,
        durationMs,
      });
    });

    next();
  };
}

function safeRequestId(header, createRequestId) {
  const v = String(header ?? '').trim();
  // Принимаем только безопасный шаблон и ограниченную длину (вариант 1).
  if (/^[A-Za-z0-9_-]{1,128}$/.test(v)) return v;
  return createRequestId();
}

function defaultRequestId() {
  return randomUUID();
}

const defaultClock = {
  nowIso() {
    return new Date().toISOString();
  },
  nowMs() {
    return performance.now();
  },
};

function stripQuery(url) {
  const i = url.indexOf('?');
  return i < 0 ? url : url.slice(0, i);
}

// Рекурсивное скрытие чувствительных полей — не только на верхнем уровне.
function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = REDACT_KEYS.has(key.toLowerCase()) ? REDACTED : redact(val);
    }
    return out;
  }
  return value;
}
