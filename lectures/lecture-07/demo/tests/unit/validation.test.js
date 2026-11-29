import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { parseFilters, validateTask, ValidationError } from '../../src/validation.js';

describe('parseFilters', () => {
  // Параметризованный сценарий: один блок кода, несколько случаев.
  const completedCases = [
    { input: 'true', expected: true },
    { input: '1', expected: true },
    { input: 'false', expected: false },
    { input: '0', expected: false },
    { input: undefined, expected: null },
    { input: '', expected: null },
  ];
  for (const { input, expected } of completedCases) {
    it(`completed=${JSON.stringify(input)} → ${expected}`, () => {
      assert.equal(parseFilters({ completed: input }).completed, expected);
    });
  }

  it('отклоняет неизвестный priority', () => {
    assert.throws(
      () => parseFilters({ priority: 'urgent' }),
      (error) => error.code === 'VALIDATION_ERROR' && error.field === 'priority',
    );
  });

  it('приводит categoryId к числу и отклоняет не-число', () => {
    assert.equal(parseFilters({ categoryId: '2' }).categoryId, 2);
    assert.throws(() => parseFilters({ categoryId: 'abc' }), ValidationError);
  });
});

describe('validateTask', () => {
  it('принимает корректную задачу и выставляет completed по умолчанию', () => {
    const value = validateTask({ title: 'Купить хлеб', priority: 'low', categoryId: 1 });
    assert.deepEqual(value, {
      title: 'Купить хлеб',
      priority: 'low',
      categoryId: 1,
      completed: false,
    });
  });

  // Граничные значения длины title.
  it('принимает title длиной ровно 100', () => {
    const value = validateTask({ title: 'а'.repeat(100), priority: 'low', categoryId: 1 });
    assert.equal(value.title.length, 100);
  });

  it('отклоняет title длиной 101', () => {
    assert.throws(
      () => validateTask({ title: 'а'.repeat(101), priority: 'low', categoryId: 1 }),
      (error) => error.field === 'title',
    );
  });

  it('отклоняет пустой title после обрезки пробелов', () => {
    assert.throws(
      () => validateTask({ title: '   ', priority: 'low', categoryId: 1 }),
      (error) => error.field === 'title',
    );
  });

  it('отклоняет неверный priority', () => {
    assert.throws(
      () => validateTask({ title: 'Тест', priority: 'urgent', categoryId: 1 }),
      (error) => error.field === 'priority',
    );
  });

  it('отклоняет неверный categoryId', () => {
    assert.throws(
      () => validateTask({ title: 'Тест', priority: 'low', categoryId: 0 }),
      (error) => error.field === 'categoryId',
    );
  });
});
