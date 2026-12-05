import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCountRecord, isRulesCompatibleRecord } from '../js/core/count-record.js';
import { setCustomSupplyTypes } from '../js/core/units.js';

// Igual que en la app: los tipos personalizados de la familia se registran
// antes de calcular nada (el almacén lo hace en cada instantánea).
setCustomSupplyTypes([{ id: 'custom-desechables', name: 'Desechables', baseUnit: 'piece' }]);

const BASE = {
  id: 'sup-base',
  kind: 'supply',
  name: 'Base de nieve',
  type: 'base',
  baseUnit: 'g',
  purchaseUnit: 'bag',
  contentPerUnit: 5000,
  pricePerUnit: 200
};

const CUPS = {
  id: 'sup-cups',
  kind: 'supply',
  name: 'Vasos',
  type: 'custom-desechables',
  baseUnit: 'piece',
  purchaseUnit: 'bag',
  contentPerUnit: 100,
  pricePerUnit: 60
};

test('el conteo tiene la misma forma que escribe Nuvy Admin, más quien lo contó', () => {
  const record = buildCountRecord({
    input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 3000, unit: 'g', countedBy: 'María' },
    supply: BASE,
    id: 'rec-1',
    now: '2026-12-05T18:00:00.000Z'
  });

  assert.deepEqual(record, {
    id: 'rec-1',
    kind: 'count',
    date: '2026-12-05',
    supplyId: 'sup-base',
    supplyName: 'Base de nieve',
    quantity: 3000,
    enteredQuantity: 3000,
    enteredUnit: 'g',
    contentPerUnit: 5000,
    baseUnit: 'g',
    countedBy: 'María',
    createdAt: '2026-12-05T18:00:00.000Z',
    updatedAt: '2026-12-05T18:00:00.000Z',
    schemaVersion: 1
  });
});

test('lo que esta app escribe cumple las reglas de Firestore de Nuvy Admin', () => {
  const record = buildCountRecord({
    input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 1, unit: 'bag', countedBy: 'María' },
    supply: BASE
  });
  assert.ok(isRulesCompatibleRecord(record));
  assert.equal(typeof record.id, 'string');
});

test('una bolsa de 5,000 g se guarda como 5,000 g', () => {
  const record = buildCountRecord({
    input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 2, unit: 'bag', countedBy: 'María' },
    supply: BASE
  });
  assert.equal(record.quantity, 10000);
  assert.equal(record.enteredQuantity, 2);
  assert.equal(record.enteredUnit, 'bag');
  assert.equal(record.contentPerUnit, 5000);
});

test('los kilos se guardan en gramos', () => {
  const record = buildCountRecord({
    input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 1.5, unit: 'kg', countedBy: 'María' },
    supply: BASE
  });
  assert.equal(record.quantity, 1500);
  assert.equal(record.enteredUnit, 'kg');
});

test('las piezas se guardan por pieza aunque se cuenten en bolsas', () => {
  const record = buildCountRecord({
    input: { date: '2026-12-05', supplyId: 'sup-cups', quantity: 3, unit: 'bag', countedBy: 'María' },
    supply: CUPS
  });
  assert.equal(record.quantity, 300);
  assert.equal(record.baseUnit, 'pza');
});

test('se puede registrar cero (el producto se acabó)', () => {
  const record = buildCountRecord({
    input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 0, unit: 'g', countedBy: 'María' },
    supply: BASE
  });
  assert.equal(record.quantity, 0);
});

test('no acepta una cantidad negativa ni texto', () => {
  assert.throws(
    () =>
      buildCountRecord({
        input: { date: '2026-12-05', supplyId: 'sup-base', quantity: -1, unit: 'g', countedBy: 'María' },
        supply: BASE
      }),
    /mayor o igual/
  );
  assert.throws(
    () =>
      buildCountRecord({
        input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 'hola', unit: 'g', countedBy: 'María' },
        supply: BASE
      }),
    /número válido/
  );
});

test('no acepta una unidad que no sirve para el producto', () => {
  assert.throws(
    () =>
      buildCountRecord({
        input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 1, unit: 'piece', countedBy: 'María' },
        supply: BASE
      }),
    /unidad válida/
  );
});

test('exige la fecha y quién contó', () => {
  assert.throws(
    () =>
      buildCountRecord({
        input: { date: '2026-13-05', supplyId: 'sup-base', quantity: 1, unit: 'g', countedBy: 'María' },
        supply: BASE
      }),
    /fecha válida/
  );
  assert.throws(
    () =>
      buildCountRecord({
        input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 1, unit: 'g', countedBy: '   ' },
        supply: BASE
      }),
    /quién hizo el conteo/
  );
});

test('exige un producto existente', () => {
  assert.throws(
    () =>
      buildCountRecord({
        input: { date: '2026-12-05', supplyId: 'sup-base', quantity: 1, unit: 'g', countedBy: 'María' },
        supply: null
      }),
    /Elige un insumo/
  );
});

test('cada conteo recibe un id único', () => {
  const input = { date: '2026-12-05', supplyId: 'sup-base', quantity: 1, unit: 'g', countedBy: 'María' };
  const a = buildCountRecord({ input, supply: BASE });
  const b = buildCountRecord({ input, supply: BASE });
  assert.notEqual(a.id, b.id);
});
