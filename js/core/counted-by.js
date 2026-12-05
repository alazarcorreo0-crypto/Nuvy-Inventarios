import { ValidationError } from './validation.js';

/**
 * Cuántos caracteres puede tener el nombre de quien usa la app.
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
    throw new ValidationError('Escribe tu nombre.', 'countedBy');
  }
  if (clean.length > COUNTED_BY_MAX_LENGTH) {
    throw new ValidationError(
      `El nombre no puede tener más de ${COUNTED_BY_MAX_LENGTH} caracteres.`,
      'countedBy'
    );
  }
  return clean;
}
