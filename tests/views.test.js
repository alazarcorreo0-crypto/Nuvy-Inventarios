import test from 'node:test';
import assert from 'node:assert/strict';
import { InventoryStore } from '../js/services/store.js';
import * as inventario from '../js/views/inventario.js';
import * as registrar from '../js/views/registrar.js';

const NOW = '2026-12-05T10:00:00.000Z';
const TODAY = '2026-12-05';

function rec(id, kind, extra = {}) {
  return { id, kind, createdAt: NOW, updatedAt: NOW, schemaVersion: 1, ...extra };
}

const RECORDS = [
  // Igual que en los datos reales: los tipos personalizados son registros.
  rec('type-desc', 'supplyType', { name: 'Desechables', baseUnit: 'piece', purchaseUnits: ['piece', 'bag'], defaultUnit: 'bag' }),
  rec('sup-base', 'supply', { name: 'Base de nieve', type: 'base', baseUnit: 'g', purchaseUnit: 'bag', contentPerUnit: 5000 }),
  rec('sup-oreo', 'supply', { name: 'Galleta Oreo', type: 'dry', baseUnit: 'g', purchaseUnit: 'kg', contentPerUnit: 1000 }),
  rec('sup-vasos', 'supply', { name: 'Vasos', type: 'type-desc', baseUnit: 'piece', purchaseUnit: 'bag', contentPerUnit: 100 }),
  rec('c1', 'count', {
    date: '2026-11-28',
    supplyId: 'sup-base',
    supplyName: 'Base de nieve',
    quantity: 3000,
    enteredQuantity: 3,
    enteredUnit: 'bag',
    baseUnit: 'g'
  }),
  rec('c2', 'count', {
    date: TODAY,
    supplyId: 'sup-oreo',
    supplyName: 'Galleta Oreo',
    quantity: 1500,
    enteredQuantity: 1.5,
    enteredUnit: 'kg',
    baseUnit: 'g',
    countedBy: 'María',
    createdAt: '2026-12-05T16:30:00.000Z'
  }),
  rec('p1', 'purchase', { date: '2026-12-01', supplyId: 'sup-base', quantity: 1, unit: 'bag', contentPerUnit: 5000 })
];

/**
 * Un almacén con datos de prueba, sin pasar por el constructor (que revisa
 * si hay internet y eso no existe fuera del navegador).
 */
function makeCtx(form = {}, records = RECORDS) {
  const store = Object.create(InventoryStore.prototype);
  // Copia fresca: cada prueba puede agregar registros sin afectar a las demás.
  store.records = records.slice();
  store.familyCode = 'NUVY-TEST-0001';
  const snapshot = store.getSnapshot();
  const state = {
    search: '',
    lastSaved: null,
    countedBy: 'María',
    focusQuantity: false,
    form: { supplyId: '', unit: '', quantity: '', ...form }
  };
  return { store, snapshot, today: TODAY, state };
}

function textOf(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

test('Inventario muestra cuánto debería haber de cada producto', () => {
  const html = textOf(inventario.render(makeCtx()));
  assert.match(html, /Contados hoy: 1 de 3/);
  assert.match(html, /Base de nieve Contado el 28 nov 2026/);
  assert.match(html, /8,000 g/); // 3,000 del conteo + 5,000 de la compra posterior
  assert.match(html, /Galleta Oreo Contado hoy Contado hoy por María 1,500 g/);
  assert.match(html, /Vasos Todavía nadie lo ha contado/);
});

test('Inventario ofrece contar los productos que faltan', () => {
  const ctx = makeCtx();
  assert.deepEqual(
    inventario.pendingSupplies(ctx).map((supply) => supply.id),
    ['sup-base', 'sup-vasos']
  );
  const html = inventario.render(ctx);
  assert.match(html, /data-count-next/);
  assert.match(html, /Contar los que faltan \(2\)/);
});

test('Inventario felicita cuando ya se contó todo', () => {
  const ctx = makeCtx();
  for (const supply of ctx.snapshot.supplies) {
    ctx.store.records.push(
      rec(`today-${supply.id}`, 'count', { date: TODAY, supplyId: supply.id, quantity: 1 })
    );
  }
  const html = textOf(inventario.render(ctx));
  assert.match(html, /¡Todos los productos están contados hoy!/);
  assert.doesNotMatch(html, /Contar los que faltan/);
});

test('Inventario avisa cuando todavía no hay productos', () => {
  const html = textOf(inventario.render(makeCtx({}, [])));
  assert.match(html, /Todavía no hay productos/);
  assert.doesNotMatch(html, /Contar los que faltan/);
});

test('Inventario agrupa los productos por tipo, incluidos los personalizados', () => {
  const html = textOf(inventario.render(makeCtx()));
  assert.match(html, /Desechables Vasos/);
});

test('Registrar propone la unidad del último conteo del producto', () => {
  const html = registrar.render(makeCtx({ supplyId: 'sup-base' }));
  assert.match(html, /<option value="bag" selected>/);
  assert.match(html, /Según el sistema debería haber <strong>8,000 g<\/strong>/);
});

test('Registrar solo pide producto, cantidad y unidad (nada de fecha ni nombre)', () => {
  const html = registrar.render(makeCtx());
  assert.match(html, /name="supplyId"/);
  assert.match(html, /name="quantity"/);
  assert.match(html, /name="unit"/);
  assert.doesNotMatch(html, /name="date"/);
  assert.doesNotMatch(html, /name="countedBy"/);
  assert.doesNotMatch(html, /Conteos de hoy/);
});

test('Registrar muestra la fecha de hoy y el nombre de quien usa la app', () => {
  const html = textOf(registrar.render(makeCtx()));
  assert.match(html, /Hoy sábado 5 de diciembre/);
  assert.match(html, /María/);
});

test('Registrar sugiere el siguiente producto que falta', () => {
  const ctx = makeCtx({ supplyId: 'sup-oreo' });
  ctx.state.lastSaved = { id: 'nuevo', supplyId: 'sup-oreo', text: 'Galleta Oreo: 1,500 g' };
  const html = textOf(registrar.render(ctx));
  assert.match(html, /Guardado: Galleta Oreo: 1,500 g/);
  assert.match(html, /Siguiente: Base de nieve/);
  assert.match(html, /Deshacer/);
});

test('Registrar avisa cuando el conteo quedó esperando internet', () => {
  const ctx = makeCtx();
  ctx.state.lastSaved = { id: 'nuevo', supplyId: 'sup-oreo', text: 'Galleta Oreo: 1,500 g', offline: true };
  const html = textOf(registrar.render(ctx));
  assert.match(html, /Guardado en este teléfono: Galleta Oreo: 1,500 g\. Se subirá cuando vuelva el internet/);
});

test('Registrar pega el botón de guardar solo cuando ya hay cantidad', () => {
  assert.doesNotMatch(registrar.render(makeCtx({ quantity: '' })), /form-actions is-sticky/);
  assert.match(registrar.render(makeCtx({ quantity: '12' })), /form-actions is-sticky/);
});

test('Registrar avisa si el producto ya se contó ese día', () => {
  const html = textOf(registrar.render(makeCtx({ supplyId: 'sup-oreo' })));
  assert.match(html, /Ya hay un conteo de este producto hoy hecho por María/);
});
