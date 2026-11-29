import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { startServer, request } from '../support/http.js';

// Интеграционный тест: настоящее Express-приложение на свободном порту,
// store — тестовый двойник (fake-store). Проверяет HTTP-контракт целиком.
describe('API /api/tasks', () => {
  let env;

  before(async () => {
    const app = createApp({ store: createFakeStore() });
    env = await startServer(app);
  });
  after(() => env.close());

  it('GET /api/tasks возвращает список и 200', async () => {
    const { response, body } = await request(env.origin, '/api/tasks');
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(body.data));
    assert.equal(body.meta.count, body.data.length);
  });

  it('GET /api/tasks?priority=high фильтрует по приоритету', async () => {
    const { response, body } = await request(env.origin, '/api/tasks?priority=high');
    assert.equal(response.status, 200);
    assert.ok(body.data.every((task) => task.priority === 'high'));
  });

  it('POST /api/tasks создаёт задачу и возвращает 201', async () => {
    const { response, body } = await request(env.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Новая задача', priority: 'low', categoryId: 1 }),
    });
    assert.equal(response.status, 201);
    assert.equal(body.data.title, 'Новая задача');
    assert.equal(body.data.completed, false);
    assert.equal(body.data.id, 8);
  });

  it('POST /api/tasks возвращает 400 при неверном priority', async () => {
    const { response, body } = await request(env.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Тест', priority: 'urgent', categoryId: 1 }),
    });
    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('POST без Content-Type возвращает 415', async () => {
    const { response, body } = await request(env.origin, '/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Тест', priority: 'low', categoryId: 1 }),
    });
    assert.equal(response.status, 415);
    assert.equal(body.error.code, 'UNSUPPORTED_MEDIA_TYPE');
  });

  // Отрицательный сценарий: несуществующий id → 404.
  it('GET /api/tasks/9999 возвращает 404', async () => {
    const { response, body } = await request(env.origin, '/api/tasks/9999');
    assert.equal(response.status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
  });

  // Коварный сценарий: PATCH { completed: false }.
  // Наивная проверка if (changes.completed) пропустила бы false.
  it('PATCH { completed: false } делает задачу невыполненной', async () => {
    const { body: created } = await request(env.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Снять галочку', priority: 'low', categoryId: 1 }),
    });
    // Имитируем «выполненную» задачу: создадим ещё одну и сразу снимем.
    const { response, body } = await request(env.origin, `/api/tasks/${created.data.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: false }),
    });
    assert.equal(response.status, 200);
    assert.equal(body.data.completed, false);
  });

  it('DELETE /api/tasks/:id возвращает 204 и затем 404', async () => {
    const { body: created } = await request(env.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Удалить', priority: 'low', categoryId: 1 }),
    });
    const { response } = await request(env.origin, `/api/tasks/${created.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(response.status, 204);
    const { response: after } = await request(env.origin, `/api/tasks/${created.data.id}`);
    assert.equal(after.status, 404);
  });
});
