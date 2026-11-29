# Демонстрационный пример к Лекции № 8

Учебный релизный слой: конфигурация, health, структурированные логи, корректное завершение, production-образ, Docker Compose, CI и smoke. Полные рабочие реализации (не заглушки).

## Состав

- `src/config.js` — `readConfig` со всеми полями и блокировкой debug reset в production.
- `src/health.js` — `createHealthRouter`: `/health/live` (без базы), `/health/ready` (с `store.ping()`).
- `src/logger.js` — `createLogger` + `requestLogger`: JSON-логи, уровни, скрытие `password`/`connectionString`, `X-Request-Id`.
- `src/lifecycle.js` — `createShutdown`: идемпотентное закрытие сервера и пула с таймаутом, без `process.exit()`.
- `src/server.js` — точка входа: config → logger → app → listen → `process.once('SIGINT'/'SIGTERM')` → `process.exitCode`.
- `Dockerfile` — двухэтапная сборка, непривилегированный пользователь `node`, healthcheck по liveness.
- `compose.yaml` — API + PostgreSQL, named volume, `depends_on: service_healthy`.
- `.dockerignore` — исключение `.env`, тестов, `node_modules` из образа.
- `.github/workflows/quality.yml` — CI с PostgreSQL service, `npm run quality`, сборка образа.
- `tools/smoke.mjs` — проверка запущенного экземпляра.
- `tests/unit/` — `config.test.js`, `logger.test.js`, `lifecycle.test.js`.

## Локальная проверка

```bash
npm ci
npm run quality          # format:check + lint + coverage
```

## Контейнерный запуск

```bash
cp .env.example .env     # подставить POSTGRES_PASSWORD
docker compose config    # проверить (НЕ публиковать вывод — содержит пароль!)
docker compose up --build -d
docker compose ps
npm run smoke
```

## Сценарий демонстрации

1. **Health**: `curl /health/live` → 200 `{"status":"ok"}`; `curl /health/ready` → 200 `{"status":"ready","version":"1.0.0"}`.
2. **Отказ базы**: `docker compose stop db`; `/health/live` остаётся 200; `/health/ready` → 503 `{"status":"not_ready"}`; `docker compose start db` → ready восстанавливается.
3. **Логи**: ответ содержит заголовок `X-Request-Id`; `docker compose logs api` показывает JSON-записи `http_request` с тем же `requestId`.
4. **Постоянство**: создать задачу через API; `docker compose restart api`; запись осталась (named volume).
5. **Shutdown**: `docker compose down`; в логах — событие `shutdown` с `signal` и `durationMs`.

## Примечание

Demo-приложение использует хранилище в памяти, чтобы сфокусироваться на релизном слое. `compose.yaml` и `DATABASE_URL` показывают production-шаблон, который в ПР14 подключается к настоящему `pg`.
