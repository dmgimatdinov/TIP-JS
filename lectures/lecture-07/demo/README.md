# Демонстрационный пример к Лекции № 7

Учебный проект с тремя уровнями автоматических проверок: unit, integration и support-утилитами. Минимальное приложение (без `pg`) и каталог `tests/`, иллюстрирующий материал лекции.

## Состав

- `src/` — `validation.js`, `query-builders.js`, `store.js` (память), `app.js` (Express).
- `tests/support/` — `fake-store.js` (тестовый двойник `store`), `http.js` (запуск на свободном порту + `request`).
- `tests/unit/` — `validation.test.js`, `query-builders.test.js`.
- `tests/integration/` — `api.test.js` (HTTP через `fake-store` и `fetch`).
- `tools/check-test-markers.mjs` — запрет `only`/`skip`/`todo`.

## Запуск

```bash
npm install
npm test                 # unit + integration
npm run test:coverage    # + покрытие
npm run quality          # format:check + lint + markers + coverage
```

## Сценарий демонстрации

1. `npm run quality` — зелёный прогон, покрытие выше порогов.
2. Сломать `escapeLikePattern` (убрать экранирование `%`) — `query-builders.test.js` падает с diff.
3. Добавить `it.only(...)` — `check:markers` краснеет и указывает файл и строку.
4. `PATCH { completed: false }` — красный тест при наивной проверке `if (changes.completed)`.
