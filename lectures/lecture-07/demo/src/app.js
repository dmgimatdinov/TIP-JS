// Сборка Express-приложения. store передаётся параметром — это позволяет
// тестам подставлять fake-store, а продакшену — настоящий store (память или pg).
import express from 'express';
import { parseFilters, validateTask, ValidationError } from './validation.js';

export function createApp({ store } = {}) {
  if (!store) throw new Error('createApp: required { store }');
  const app = express();

  app.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'DELETE') return next();
    if (req.headers['content-type'] !== 'application/json') {
      return res
        .status(415)
        .json({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Ожидается application/json' } });
    }
    next();
  });

  app.use(express.json());

  app.get('/api/categories', async (_req, res) => {
    const data = await store.listCategories();
    res.json({ data });
  });

  app.get('/api/tasks', async (req, res) => {
    try {
      const filters = parseFilters(req.query);
      const data = await store.listTasks(filters);
      res.json({ data, meta: { count: data.length } });
    } catch (error) {
      toApiError(res, error);
    }
  });

  app.get('/api/tasks/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res
        .status(400)
        .json({ error: { code: 'VALIDATION_ERROR', message: 'id: положительное целое' } });
    }
    const task = await store.getTask(id);
    if (!task)
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Задача не найдена' } });
    res.json({ data: task });
  });

  app.post('/api/tasks', async (req, res) => {
    try {
      const value = validateTask(req.body ?? {});
      const created = await store.createTask(value);
      res.status(201).json({ data: created });
    } catch (error) {
      toApiError(res, error);
    }
  });

  app.patch('/api/tasks/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res
        .status(400)
        .json({ error: { code: 'VALIDATION_ERROR', message: 'id: положительное целое' } });
    }
    const changes = req.body ?? {};
    const updated = await store.updateTask(id, changes);
    if (!updated)
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Задача не найдена' } });
    res.json({ data: updated });
  });

  app.delete('/api/tasks/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res
        .status(400)
        .json({ error: { code: 'VALIDATION_ERROR', message: 'id: положительное целое' } });
    }
    const deleted = await store.deleteTask(id);
    if (!deleted)
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Задача не найдена' } });
    res.status(204).end();
  });

  return app;
}

function toApiError(res, error) {
  if (error instanceof ValidationError) {
    res
      .status(400)
      .json({ error: { code: error.code, message: error.message, field: error.field } });
    return;
  }
  if (error instanceof SyntaxError) {
    res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'Тело запроса не является валидным JSON' } });
    return;
  }
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Внутренняя ошибка сервера' } });
}
