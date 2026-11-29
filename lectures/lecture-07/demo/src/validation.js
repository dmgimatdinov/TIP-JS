// Валидация входных данных API. Чистые функции — основа модульных тестов.

const PRIORITIES = new Set(['low', 'medium', 'high']);

export function parseFilters(query = {}) {
  const completed = parseCompleted(query.completed);
  const priority = parsePriority(query.priority);
  const categoryId = parseCategoryId(query.categoryId);
  const q = parseQuery(query.q);
  return { completed, priority, categoryId, q };
}

function parseCompleted(value) {
  if (value === undefined || value === null || value === '') return null;
  if (['true', '1', 'yes'].includes(String(value).toLowerCase())) return true;
  if (['false', '0', 'no'].includes(String(value).toLowerCase())) return false;
  throw new ValidationError('completed', 'ожидается true/false');
}

function parsePriority(value) {
  if (value === undefined || value === null || value === '') return null;
  const v = String(value).toLowerCase();
  if (!PRIORITIES.has(v)) throw new ValidationError('priority', 'ожидается low|medium|high');
  return v;
}

function parseCategoryId(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1)
    throw new ValidationError('categoryId', 'ожидается положительное целое');
  return n;
}

function parseQuery(value) {
  if (value === undefined || value === null) return '';
  return String(value);
}

export function validateTask(value = {}) {
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  if (title.length < 1 || title.length > 100) {
    throw new ValidationError('title', 'длина от 1 до 100 после обрезки пробелов');
  }
  const priority = value.priority;
  if (!PRIORITIES.has(priority)) {
    throw new ValidationError('priority', 'ожидается low|medium|high');
  }
  const categoryId = value.categoryId;
  if (!Number.isInteger(categoryId) || categoryId < 1) {
    throw new ValidationError('categoryId', 'ожидается положительное целое');
  }
  const completed = value.completed === undefined ? false : Boolean(value.completed);
  return { title, priority, categoryId, completed };
}

export class ValidationError extends Error {
  constructor(field, message) {
    super(`${field}: ${message}`);
    this.name = 'ValidationError';
    this.field = field;
    this.code = 'VALIDATION_ERROR';
    this.status = 400;
  }
}
