import { ValidationError } from './validation.js';

/**
 * Cuántos caracteres puede tener el nombre de quien hizo el conteo.
 */
export const COUNTED_BY_MAX_LENGTH = 60;

/**
 * Limpia y valida el nombre de quien contó.
 * Se guarda tal cual (con mayúsculas y minúsculas) en el campo `countedBy`
 * del conteo. Nuvy Admin ignora ese campo, así que no le afecta en nada.
 */
export function normalizeCountedBy(value) {
  const clean = String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');

  if (!clean) {
    throw new ValidationError('Escribe quién hizo el conteo.', 'countedBy');
  }
  if (clean.length > COUNTED_BY_MAX_LENGTH) {
    throw new ValidationError(
      `El nombre no puede tener más de ${COUNTED_BY_MAX_LENGTH} caracteres.`,
      'countedBy'
    );
  }
  return clean;
}

/**
 * Nombres de quienes ya han hecho conteos en esta familia, del más reciente
 * al más viejo, sin repetir. Sirve para ofrecerlos como botones rápidos.
 */
export function recentCounters(counts, limit = 6) {
  const names = [];
  const seen = new Set();
  const sorted = (Array.isArray(counts) ? counts : [])
    .slice()
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));

  for (const count of sorted) {
    const name = String(count?.countedBy ?? '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
    if (names.length >= limit) break;
  }
  return names;
}

/**
 * Une los nombres recordados en este teléfono con los que ya vienen en los
 * conteos. Los de este teléfono van primero porque son los más recientes.
 */
export function mergeCounterNames(remembered, fromCounts, limit = 6) {
  const merged = [];
  const seen = new Set();
  for (const name of [...(remembered ?? []), ...(fromCounts ?? [])]) {
    const clean = String(name ?? '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    merged.push(clean);
    if (merged.length >= limit) break;
  }
  return merged;
}
