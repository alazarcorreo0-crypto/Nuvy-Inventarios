import { APP_CONFIG } from '../config.js';
import { normalizeFamilyCode, validateFirebaseConfig } from '../core/validation.js';

/**
 * Ajustes guardados en este teléfono. Las llaves llevan el prefijo
 * "nuvy-inventario." para no mezclarse con las de Nuvy Admin si alguna vez
 * ambas apps viven en el mismo dominio.
 */
const KEYS = {
  familyCode: 'nuvy-inventario.familyCode',
  firebaseConfig: 'nuvy-inventario.firebaseConfig',
  names: 'nuvy-inventario.names'
};

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // El almacenamiento puede estar bloqueado en algunos navegadores.
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nada que hacer.
  }
}

/* ── Código de familia ──────────────────────────────────────────────────── */

export function readStoredFamilyCode() {
  const value = safeGet(KEYS.familyCode);
  if (!value) return null;
  try {
    return normalizeFamilyCode(value);
  } catch {
    return null;
  }
}

export function saveFamilyCode(code) {
  const normalized = normalizeFamilyCode(code);
  safeSet(KEYS.familyCode, normalized);
  return normalized;
}

/* ── Configuración de Firebase ──────────────────────────────────────────── */

export function readStoredFirebaseConfig() {
  const raw = safeGet(KEYS.firebaseConfig);
  if (!raw) return null;
  try {
    return validateFirebaseConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveFirebaseConfig(config) {
  const validated = validateFirebaseConfig(config);
  safeSet(KEYS.firebaseConfig, JSON.stringify(validated));
  return validated;
}

/**
 * La configuración escrita en js/config.js tiene prioridad. La guardada en
 * el teléfono solo se usa cuando el archivo no la trae.
 */
export function getEffectiveFirebaseConfig() {
  if (APP_CONFIG.firebase) {
    try {
      return validateFirebaseConfig(APP_CONFIG.firebase);
    } catch {
      return null;
    }
  }
  return readStoredFirebaseConfig();
}

export function hasCodeFirebaseConfig() {
  return Boolean(APP_CONFIG.firebase);
}

/* ── Nombres recordados (¿quién cuenta?) ───────────────────────────────── */

function namesKey(familyCode) {
  return `${KEYS.names}.${normalizeFamilyCode(familyCode)}`;
}

export function readRememberedNames(familyCode) {
  const raw = safeGet(namesKey(familyCode));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((name) => typeof name === 'string' && name) : [];
  } catch {
    return [];
  }
}

/**
 * Guarda el nombre usado más reciente al principio de la lista, sin repetir.
 */
export function rememberName(familyCode, name, limit = 6) {
  const clean = String(name ?? '').trim();
  if (!clean) return readRememberedNames(familyCode);
  const next = [clean, ...readRememberedNames(familyCode).filter((item) => item !== clean)];
  const limited = next.slice(0, limit);
  safeSet(namesKey(familyCode), JSON.stringify(limited));
  return limited;
}

/* ── Enlaces de configuración ──────────────────────────────────────────── */
/*
 * `?familia=CODIGO` entra directo con un código de familia.
 * `?nuvy=<base64>` es el formato del enlace de Nuvy Admin: incluye el código
 * y, si allá se pegó la configuración a mano, también la configuración.
 * Así un enlace copiado en Nuvy Admin también sirve aquí si le cambias el
 * dominio/ruta por el de Nuvy Inventario.
 */

function toBase64Url(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Enlace para configurar otro teléfono con el mismo código de familia.
 * Como la configuración de Firebase viene en js/config.js, el enlace solo
 * necesita el código.
 */
export function buildSetupLink(familyCode) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('familia', normalizeFamilyCode(familyCode));

  if (!hasCodeFirebaseConfig()) {
    const config = readStoredFirebaseConfig();
    if (config) {
      const payload = toBase64Url(JSON.stringify({ v: 1, f: normalizeFamilyCode(familyCode), c: config }));
      url.searchParams.set('nuvy', payload);
    }
  }

  return url.toString();
}

export function parseSetupFromUrl() {
  const url = new URL(window.location.href);
  let changed = false;
  let importedConfig = false;

  const payload = url.searchParams.get('nuvy');
  if (payload) {
    try {
      const data = JSON.parse(fromBase64Url(payload));
      if (data?.f) {
        saveFamilyCode(data.f);
        changed = true;
      }
      if (data?.c) {
        saveFirebaseConfig(data.c);
        importedConfig = true;
        changed = true;
      }
    } catch {
      // Un enlace dañado no debe impedir que la app abra.
    }
  }

  const family = url.searchParams.get('familia');
  if (family) {
    try {
      saveFamilyCode(family);
      changed = true;
    } catch {
      // Se ignora un código inválido.
    }
  }

  if (changed) {
    url.searchParams.delete('nuvy');
    url.searchParams.delete('familia');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }

  return { changed, importedConfig };
}
