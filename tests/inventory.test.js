import test from 'node:test';
import assert from 'node:assert/strict';
import { getEstimatedInventory } from '../js/core/inventory.js';

const SUPPLY = { id: 's1', name: 'Base de nieve', type: 'base', baseUnit: 'g', contentPerUnit: 5000 };

const count = (date, quantity, extra = {}) => ({
  id: extra.id ?? `c-${date}-${quantity}`,
  kind: 'count',
  date,
  supplyId: 's1',
  quantity,
  createdAt: extra.createdAt ?? `${date}T12:00:00.000Z`,
  ...extra
});

const purchase = (date, quantity, contentPerUnit) => ({
  id: `p-${date}`,
  kind: 'purchase',
  date,
  supplyId: 's1',
  quantity,
  contentPerUnit,
  createdAt: `${date}T12:00:00.000Z`
});

test('el inventario estimado es el último conteo más las compras posteriores', () => {
  const counts = [count('2026-11-28', 3000)];
  const purchases = [purchase('2026-12-01', 1, 5000)];
  const estimate = getEstimatedInventory(SUPPLY, counts, purchases, '2026-12-05');
  assert.equal(estimate.quantity, 8000);
  assert.equal(estimate.purchasesAfter, 5000);
  assert.equal(estimate.lastCount.date, '2026-11-28');
});

test('las compras anteriores al conteo no se suman dos veces', () => {
  const counts = [count('2026-11-28', 3000)];
  const purchases = [purchase('2026-11-20', 1, 5000)];
  const estimate = getEstimatedInventory(SUPPLY, counts, purchases, '2026-12-05');
  assert.equal(estimate.quantity, 3000);
  assert.equal(estimate.purchasesAfter, 0);
});

test('si hay varios conteos se usa el más reciente', () => {
  const counts = [count('2026-11-28', 3000), count('2026-12-05', 2500)];
  const estimate = getEstimatedInventory(SUPPLY, counts, [], '2026-12-05');
  assert.equal(estimate.quantity, 2500);
  assert.equal(estimate.lastCount.date, '2026-12-05');
});

test('si se registra dos veces el mismo día gana el último en guardarse', () => {
  const counts = [
    count('2026-12-05', 1000, { createdAt: '2026-12-05T10:00:00.000Z' }),
    count('2026-12-05', 1200, { createdAt: '2026-12-05T11:00:00.000Z' })
  ];
  const estimate = getEstimatedInventory(SUPPLY, counts, [], '2026-12-05');
  assert.equal(estimate.quantity, 1200);
});

test('sin ningún conteo no se inventa inventario', () => {
  const estimate = getEstimatedInventory(SUPPLY, [], [purchase('2026-12-01', 1, 5000)], '2026-12-05');
  assert.equal(estimate.quantity, null);
  assert.equal(estimate.hasCount, false);
});

test('no cuenta compras con fecha futura respecto al día consultado', () => {
  const counts = [count('2026-11-28', 3000)];
  const purchases = [purchase('2026-12-20', 1, 5000)];
  const estimate = getEstimatedInventory(SUPPLY, counts, purchases, '2026-12-05');
  assert.equal(estimate.quantity, 3000);
});
