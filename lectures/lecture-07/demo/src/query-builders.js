// Построители SQL: фиксированные фрагменты + параметризованные значения.
// Чистые функции — возвращают { text, values }, не обращаются к базе.

export const taskColumns = `
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"`;

export function escapeLikePattern(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

const noFilters = { completed: null, priority: null, categoryId: null, q: '' };

export function buildListTasksQuery(filters = noFilters) {
  // Нормализуем: undefined и null трактуем одинаково — «фильтр не задан».
  // parseFilters всегда возвращает null для отсутствующих полей, но построитель
  // должен быть устойчив и к partial-объекту.
  const completed = filters.completed ?? null;
  const priority = filters.priority ?? null;
  const categoryId = filters.categoryId ?? null;
  const q = filters.q ?? '';

  const conditions = [];
  const values = [];

  if (completed !== null) {
    conditions.push(`completed = $${values.length + 1}`);
    values.push(completed);
  }
  if (priority !== null) {
    conditions.push(`priority = $${values.length + 1}`);
    values.push(priority);
  }
  if (categoryId !== null) {
    conditions.push(`category_id = $${values.length + 1}`);
    values.push(categoryId);
  }
  if (q) {
    conditions.push(`title ILIKE $${values.length + 1} ESCAPE '\\'`);
    values.push(`%${escapeLikePattern(q)}%`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const text = `SELECT ${taskColumns} FROM public.tasks ${where} ORDER BY id`;
  return { text: normalize(text), values };
}

export function buildUpdateTaskQuery(id, changes = {}) {
  const sets = [];
  const values = [];

  if (changes.title !== undefined) {
    sets.push(`title = $${values.length + 1}`);
    values.push(changes.title);
  }
  // Ключевая проверка: !== undefined, а не if (changes.completed) —
  // иначе completed: false (фальсификат) не обновит поле.
  if (changes.completed !== undefined) {
    sets.push(`completed = $${values.length + 1}`);
    values.push(changes.completed);
  }
  if (changes.priority !== undefined) {
    sets.push(`priority = $${values.length + 1}`);
    values.push(changes.priority);
  }
  if (changes.categoryId !== undefined) {
    sets.push(`category_id = $${values.length + 1}`);
    values.push(changes.categoryId);
  }

  if (sets.length === 0) {
    return { text: `SELECT ${taskColumns} FROM public.tasks WHERE id = $1`, values: [id] };
  }

  values.push(id);
  const text = `
    UPDATE public.tasks
    SET ${sets.join(', ')}
    WHERE id = $${values.length}
    RETURNING ${taskColumns}`;
  return { text: normalize(text), values };
}

function normalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}
