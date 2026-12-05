import { icon } from './icons.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Traduce el estado de la sincronización a una etiqueta corta.
 * Igual que en Nuvy Admin para que la familia vea lo mismo en ambas apps.
 */
export function statusInfo(status) {
  if (status?.loading) {
    return { tone: 'info', iconName: 'refresh', label: 'Conectando…', detail: 'Buscando datos' };
  }
  if (status?.error) {
    return { tone: 'danger', iconName: 'alert', label: 'Error de conexión', detail: status.error };
  }
  if (!status?.online) {
    return {
      tone: 'warning',
      iconName: 'wifiOff',
      label: 'Sin internet',
      detail: 'Se sincronizará al volver la conexión'
    };
  }
  if (status?.pending || status?.fromCache) {
    return {
      tone: 'warning',
      iconName: 'cloud',
      label: 'Subiendo…',
      detail: 'Guardado en este teléfono, esperando a la nube'
    };
  }
  return { tone: 'success', iconName: 'check', label: 'Sincronizado', detail: 'Todo al día' };
}

export function syncPill(status) {
  const info = statusInfo(status);
  return `
    <span class="sync-pill sync-${info.tone}" title="${escapeHtml(info.detail)}">
      ${icon(info.iconName)}
      <span class="sync-label">${escapeHtml(info.label)}</span>
    </span>
  `;
}

export function notice({ tone = 'info', iconName = 'info', title = '', text = '', action = '' }) {
  return `
    <div class="notice notice-${tone}">
      <div class="notice-icon">${icon(iconName)}</div>
      <div class="notice-body">
        ${title ? `<strong>${escapeHtml(title)}</strong>` : ''}
        ${text ? `<p>${escapeHtml(text)}</p>` : ''}
        ${action ? `<div class="notice-action">${action}</div>` : ''}
      </div>
    </div>
  `;
}

export function emptyState({ iconName = 'box', title, text = '', action = '' }) {
  return `
    <div class="empty-state">
      <div class="empty-icon">${icon(iconName)}</div>
      <h2>${escapeHtml(title)}</h2>
      ${text ? `<p>${escapeHtml(text)}</p>` : ''}
      ${action ? `<div class="empty-action">${action}</div>` : ''}
    </div>
  `;
}
