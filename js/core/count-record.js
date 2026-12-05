import { countToBase, getBaseUnitLabel } from './units.js';
import { validateCount } from './validation.js';
import { normalizeCountedBy } from './counted-by.js';

export const COUNT_SCHEMA_VERSION = 1;

export function newRecordId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `rec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Arma un registro de conteo con la MISMA forma que escribe Nuvy Admin
 * (js/services/store.js → addCount), más el campo `countedBy` con el nombre
 * de quien lo contó.
 *
 * Gracias a eso:
 * - Nuvy Admin lo ve al instante como un conteo más.
 * - Las reglas de Firestore lo aceptan (permiten campos extra).
 * - El respaldo de Nuvy Admin lo conserva tal cual.
 *
 * `input` trae: date, supplyId, quantity, unit y countedBy.
 * La cantidad se convierte a la unidad base del insumo (g, ml o piezas).
 */
export function buildCountRecord({
  input,
  supply,
  id = newRecordId(),
  now = new Date().toISOString()
}) {
  const data = validateCount(input, supply);
  const countedBy = normalizeCountedBy(input.countedBy);
  const base = countToBase(data.quantity, data.unit, supply);

  return {
    id,
    kind: 'count',
    date: data.date,
    supplyId: supply.id,
    supplyName: supply.name,
    quantity: base,
    enteredQuantity: data.quantity,
    enteredUnit: data.unit,
    contentPerUnit: supply.contentPerUnit,
    baseUnit: getBaseUnitLabel(supply),
    countedBy,
    createdAt: now,
    updatedAt: now,
    schemaVersion: COUNT_SCHEMA_VERSION
  };
}

/**
 * Revisa que un registro tenga lo que las reglas de Firestore exigen a
 * cualquier registro de Nuvy (campos y tipos). Se usa en las pruebas para
 * garantizar que lo que esta app escribe nunca sea rechazado por Firebase.
 */
export function isRulesCompatibleRecord(record) {
  return (
    Boolean(record) &&
    typeof record === 'object' &&
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    record.kind === 'count' &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string' &&
    Number.isInteger(record.schemaVersion)
  );
}
