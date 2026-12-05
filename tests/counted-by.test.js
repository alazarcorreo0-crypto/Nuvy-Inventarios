import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeCounterNames,
  normalizeCountedBy,
  recentCounters
} from '../js/core/counted-by.js';

test('limpia el nombre de quien contó', () => {
  assert.equal(normalizeCountedBy('  María   López '), 'María López');
  assert.equal(normalizeCountedBy('Ana'), 'Ana');
});

test('no acepta un nombre vacío', () => {
  assert.throws(() => normalizeCountedBy('   '), /quién hizo el conteo/);
  assert.throws(() => normalizeCountedBy(null), /quién hizo el conteo/);
});

test('no acepta nombres demasiado largos', () => {
  assert.throws(() => normalizeCountedBy('a'.repeat(61)), /demasiado largo|no puede tener más/);
  assert.equal(normalizeCountedBy('a'.repeat(60)).length, 60);
});

test('ofrece los nombres de los conteos anteriores, del más reciente al más viejo', () => {
  const counts = [
    { countedBy: 'Ana', createdAt: '2026-12-01T10:00:00.000Z' },
    { countedBy: 'María', createdAt: '2026-12-03T10:00:00.000Z' },
    { countedBy: 'Ana', createdAt: '2026-12-05T10:00:00.000Z' },
    { countedBy: '', createdAt: '2026-12-06T10:00:00.000Z' }
  ];
  assert.deepEqual(recentCounters(counts), ['Ana', 'María']);
});

test('los nombres recordados en el teléfono van primero y no se repiten', () => {
  assert.deepEqual(mergeCounterNames(['Luz'], ['María', 'Luz', 'Ana']), ['Luz', 'María', 'Ana']);
  assert.deepEqual(mergeCounterNames([], []), []);
});
