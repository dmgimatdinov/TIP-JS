// Точка входа. Читает config, создаёт logger, собирает приложение,
// слушает host/port, регистрирует однократные обработчики SIGINT/SIGTERM.
// НЕ выводит DATABASE_URL и пароль. process.exitCode вместо process.exit().
import { readConfig } from './config.js';
import { createLogger } from './logger.js';
import { createApp } from './app.js';
import { createStore } from './store.js';
import { createShutdown } from './lifecycle.js';

const config = readConfig(process.env);
const logger = createLogger({ level: config.logLevel });
const store = createStore();
const app = createApp({ store, logger, releaseVersion: config.releaseVersion });

const server = app.listen(config.port, config.host, () => {
  logger.log('info', 'server_start', {
    host: config.host,
    port: config.port,
    environment: config.environment,
    releaseVersion: config.releaseVersion,
    // DATABASE_URL и пароль НЕ логируются.
  });
});

const shutdown = createShutdown({ server, pool: null, logger, timeoutMs: 10000 });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    logger.log('warn', 'shutdown_signal', { signal });
    try {
      const result = await shutdown(signal);
      process.exitCode = result.ok ? 0 : 1;
    } catch (error) {
      logger.log('error', 'shutdown_failed', { message: error.message });
      process.exitCode = 1;
    }
  });
}

process.on('uncaughtException', (error) => {
  logger.log('error', 'uncaught_exception', { message: error.message });
  process.exitCode = 1;
});
