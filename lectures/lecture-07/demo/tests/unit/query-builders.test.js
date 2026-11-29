import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildListTasksQuery,
  buildUpdateTaskQuery,
  escapeLikePattern,
} from '../../src/query-builders.js';

describe('escapeLikePattern', () => {
  it('экранирует процент, подчёркивание и обратную черту', () => {
    assert.equal(escapeLikePattern('скидка 50%'), 'скидка 50\\%');
    assert.equal(escapeLikePattern('a_b'), 'a\\_b');
    assert.equal(escapeLikePattern('a\\b'), 'a\\\\b');
  });

  it('не экранирует обычные буквы и цифры', () => {
    assert.equal(escapeLikePattern('привет мир 42'), 'привет мир 42');
  });
});

describe('buildListTasksQuery', () => {
  it('без фильтров возвращает SELECT без WHERE', () => {
    const { text, values } = buildListTasksQuery({});
    assert.match(text, /SELECT/);
    assert.doesNotMatch(text, /WHERE/);
    assert.deepEqual(values, []);
  });

  it('добавляет условия в порядке передачи и нумерует плейсхолдеры', () => {
    const { text, values } = buildListTasksQuery({
      completed: false,
      priority: 'high',
      categoryId: 2,
    });
    assert.match(text, /completed = \$1/);
    assert.match(text, /priority = \$2/);
    assert.match(text, /category_id = \$3/);
    assert.deepEqual(values, [false, 'high', 2]);
  });

  it('параметризует поисковый запрос и экранирует спецсимволы ILIKE', () => {
    const { text, values } = buildListTasksQuery({
      completed: null,
      priority: null,
      categoryId: null,
      q: 'скидка 50%',
    });
    assert.match(text, /title ILIKE \$1 ESCAPE '\\'/);
    assert.deepEqual(values, ['%скидка 50\\%%']);
  });
});

describe('buildUpdateTaskQuery', () => {
  it('собирает SET из переданных полей, id идёт последним в WHERE', () => {
    const { text, values } = buildUpdateTaskQuery(4, { title: 'Новое', completed: false });
    assert.match(text, /SET title = \$1, completed = \$2/);
    assert.match(text, /WHERE id = \$3/);
    assert.deepEqual(values, ['Новое', false, 4]);
  });

  it('без полей возвращает SELECT для проверки существования', () => {
    const { text, values } = buildUpdateTaskQuery(4, {});
    assert.match(text, /SELECT/);
    assert.match(text, /WHERE id = \$1/);
    assert.deepEqual(values, [4]);
  });

  it('важно: completed=false попадает в SET (проверка !== undefined)', () => {
    const { values } = buildUpdateTaskQuery(4, { completed: false });
    assert.ok(values.includes(false), 'false должен попасть в values');
  });
});
