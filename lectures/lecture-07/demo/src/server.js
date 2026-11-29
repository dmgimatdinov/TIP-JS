// Точка входа. В продакшен читает DATABASE_URL; в демо использует память.
import { createApp } from './app.js';
import { createStore } from './store.js';

const store = createStore();
const app = createApp({ store });

const port = Number(process.env.API_PORT ?? 5505);
app.listen(port, '127.0.0.1', () => {
  console.log(`API слушает на http://127.0.0.1:${port}`);
});
