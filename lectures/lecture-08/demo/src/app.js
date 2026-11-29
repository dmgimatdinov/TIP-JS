// Сборка приложения: health-роутер ДО /api, requestLogger до маршрутов,
// минимальный API задач. store и releaseVersion передаются параметром.
import express from 'express';
import { createHealthRouter } from './health.js';
import { requestLogger } from './logger.js';

export function createApp({ store, logger, releaseVersion } = {}) {
  if (!store) throw new Error('createApp: required { store }');
  const app = express();

  app.use(express.json());

  if (logger) {
    app.use(requestLogger({ logger }));
  }

  // Health — до /api, чтобы платформа видела состояние даже при сбое маршрутов.
  app.use('/health', createHealthRouter({ store, releaseVersion }));

  app.get('/api/tasks', async (_req, res) => {
    const data = await store.listTasks();
    res.json({ data, meta: { count: data.length } });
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
    const value = req.body ?? {};
    if (!value.title || !['low', 'medium', 'high'].includes(value.priority)) {
      return res
        .status(400)
        .json({ error: { code: 'VALIDATION_ERROR', message: 'title и priority обязательны' } });
    }
    const created = await store.createTask(value);
    res.status(201).json({ data: created });
  });

  return app;
}
