import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCountedBy } from '../js/core/counted-by.js';

test('limpia el nombre de quien usa la app', () => {
  assert.equal(normalizeCountedBy('  María   López '), 'María López');
  assert.equal(normalizeCountedBy('Ana'), 'Ana');
});

test('no acepta un nombre vacío', () => {
  assert.throws(() => normalizeCountedBy('   '), /Escribe tu nombre/);
  assert.throws(() => normalizeCountedBy(null), /Escribe tu nombre/);
});

test('no acepta nombres demasiado largos', () => {
  assert.throws(() => normalizeCountedBy('a'.repeat(61)), /no puede tener más/);
  assert.equal(normalizeCountedBy('a'.repeat(60)).length, 60);
});
