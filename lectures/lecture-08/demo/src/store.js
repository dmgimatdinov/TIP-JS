// Минимальный store с ping() для health-check. В продакшен заменяется на
// createPostgresStore(pool) — интерфейс (включая ping) совпадает.
const categories = [
  { id: 1, name: 'Учёба' },
  { id: 2, name: 'Проект' },
];
const seed = [
  { id: 1, title: 'Подготовить релиз', completed: false, priority: 'high', categoryId: 2 },
  { id: 4, title: 'Написать OPERATIONS', completed: false, priority: 'medium', categoryId: 1 },
];

const copy = (value) => structuredClone(value);

export function createStore() {
  let tasks = copy(seed);
  let nextId = Math.max(...tasks.map((t) => t.id)) + 1;
  return {
    async ping() {
      return true;
    },
    async listCategories() {
      return copy(categories);
    },
    async listTasks() {
      return copy(tasks);
    },
    async getTask(id) {
      return copy(tasks.find((t) => t.id === id) ?? null);
    },
    async createTask(value) {
      const task = { id: nextId++, ...copy(value), completed: value.completed ?? false };
      tasks.push(task);
      return copy(task);
    },
    async reset() {
      tasks = copy(seed);
      nextId = Math.max(...tasks.map((t) => t.id)) + 1;
      return { reset: true, total: tasks.length };
    },
  };
}
