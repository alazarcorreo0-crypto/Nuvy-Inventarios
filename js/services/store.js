import { getEstimatedInventory } from '../core/inventory.js';
import { buildCountRecord } from '../core/count-record.js';
import {
  countToBase,
  getBaseUnitLabel,
  listSupplyTypes,
  setCustomSupplyTypes,
  supplyTypeOrderIndex
} from '../core/units.js';
import { validateCount } from '../core/validation.js';

function sortByDateDesc(records) {
  return records.slice().sort((a, b) => {
    const dateCompare = String(b.date ?? '').localeCompare(String(a.date ?? ''));
    if (dateCompare !== 0) return dateCompare;
    return String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''));
  });
}

function sortSupplies(records) {
  return records.slice().sort((a, b) => {
    const typeCompare = supplyTypeOrderIndex(a.type) - supplyTypeOrderIndex(b.type);
    if (typeCompare !== 0) return typeCompare;
    return String(a.name ?? '').localeCompare(String(b.name ?? ''), 'es');
  });
}

/**
 * Almacén de solo inventario sobre los registros de la familia.
 *
 * Lee y escribe la misma colección que Nuvy Admin. Solo le interesan tres
 * tipos de registro:
 *   - supply      catálogo de insumos
 *   - supplyType  tipos personalizados (desechables, limpieza…)
 *   - count       conteos físicos
 *   - purchase    compras (para sumarlas al inventario estimado)
 * Los demás (ventas, gastos…) se ignoran: nunca se tocan desde aquí.
 */
export class InventoryStore {
  constructor({ adapter, familyCode }) {
    this.adapter = adapter;
    this.familyCode = familyCode;
    this.records = [];
    this.listeners = new Set();
    this.unsubscribeAdapter = null;
    this.status = {
      mode: adapter.mode,
      loading: true,
      online: navigator.onLine,
      error: null,
      fromCache: false,
      pending: false,
      lastSync: null
    };
  }

  init() {
    return new Promise((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        this.status = {
          ...this.status,
          loading: false,
          error:
            this.records.length === 0
              ? 'La nube tardó demasiado en responder. Revisa la conexión e intenta de nuevo.'
              : this.status.error
        };
        this.emit();
        finish();
      }, 9000);

      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.status = { ...this.status, loading: false };
        this.emit();
        resolve();
      };

      try {
        this.unsubscribeAdapter = this.adapter.subscribe({
          onData: (records) => {
            this.records = Array.isArray(records) ? records : [];
            this.status.loading = false;
            this.emit();
            finish();
          },
          onStatus: (status) => {
            this.mergeStatus(status);
            this.emit();
            if (status?.error) finish();
          }
        });
      } catch (error) {
        this.status = {
          ...this.status,
          loading: false,
          error: error?.message ?? 'No se pudo iniciar el almacenamiento.'
        };
        this.emit();
        finish();
      }
    });
  }

  mergeStatus(status = {}) {
    const clean = Object.fromEntries(
      Object.entries(status).filter(([, value]) => value !== undefined)
    );
    this.status = {
      ...this.status,
      ...clean,
      mode: this.adapter.mode,
      loading: false
    };
  }

  setNetworkStatus(online) {
    this.status = { ...this.status, online: Boolean(online) };
    this.emit();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  emit() {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) listener(snapshot);
  }

  getSnapshot() {
    // Igual que Nuvy Admin: registra los tipos personalizados antes de
    // calcular nada que dependa de ellos.
    setCustomSupplyTypes(this.getCustomSupplyTypes());
    return {
      familyCode: this.familyCode,
      status: { ...this.status },
      records: this.records,
      supplies: this.getSupplies(),
      supplyTypes: listSupplyTypes(),
      counts: this.getCounts(),
      purchases: this.getPurchases()
    };
  }

  getSupplies() {
    return sortSupplies(this.records.filter((record) => record.kind === 'supply'));
  }

  getCustomSupplyTypes() {
    return this.records
      .filter((record) => record.kind === 'supplyType')
      .sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), 'es'));
  }

  getCounts() {
    return sortByDateDesc(this.records.filter((record) => record.kind === 'count'));
  }

  getPurchases() {
    return this.records.filter((record) => record.kind === 'purchase');
  }

  getSupplyById(id) {
    return this.getSupplies().find((supply) => supply.id === id) ?? null;
  }

  getLastCountFor(supply) {
    return (
      this.getCounts().find((count) => count.supplyId === supply?.id) ?? null
    );
  }

  getEstimatedInventoryFor(supply, asOfDate) {
    return getEstimatedInventory(supply, this.getCounts(), this.getPurchases(), asOfDate);
  }

  /**
   * Registra un conteo físico. Devuelve el registro guardado.
   * `input`: { date, supplyId, quantity, unit, countedBy }
   */
  async addCount(input) {
    const supply = this.getSupplyById(input?.supplyId);
    if (!supply) throw new Error('Elige un producto.');
    const record = buildCountRecord({ input, supply });
    await this.adapter.put(record);
    return record;
  }

  /**
   * Corrige un conteo hecho aquí mismo: conserva el id y la fecha original
   * para que Nuvy Admin lo siga viendo como el mismo registro.
   */
  async updateCount(id, input) {
    const existing = this.records.find((record) => record.id === id && record.kind === 'count');
    if (!existing) throw new Error('No se encontró el conteo.');

    const supply = this.getSupplyById(input.supplyId);
    if (!supply) throw new Error('Elige un producto.');
    const data = validateCount(input, supply);

    const updated = {
      ...existing,
      date: data.date,
      supplyId: supply.id,
      supplyName: supply.name,
      quantity: countToBase(data.quantity, data.unit, supply),
      enteredQuantity: data.quantity,
      enteredUnit: data.unit,
      contentPerUnit: supply.contentPerUnit,
      baseUnit: getBaseUnitLabel(supply),
      updatedAt: new Date().toISOString(),
      schemaVersion: existing.schemaVersion ?? 1
    };
    await this.adapter.put(updated);
    return updated;
  }

  async deleteRecord(id) {
    const existing = this.records.find((record) => record.id === id);
    if (!existing) return;
    await this.adapter.remove(id);
  }

  /**
   * Devuelve un registro borrado a como estaba (para "Deshacer").
   */
  async restoreRecord(record) {
    if (!record?.id || !record?.kind) throw new Error('No hay nada que deshacer.');
    await this.adapter.put({ ...record });
    return record;
  }

  destroy() {
    this.unsubscribeAdapter?.();
    this.listeners.clear();
  }
}
