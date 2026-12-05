import { APP_CONFIG } from '../config.js';
import { formatDateShort } from '../core/dates.js';
import { baseQuantity } from '../core/format.js';
import { mergeCounterNames, recentCounters } from '../core/counted-by.js';
import {
  countToBase,
  countUnitOptions,
  getBaseUnitLabel,
  getTypeLabel
} from '../core/units.js';
import { readRememberedNames, rememberName } from '../services/settings-store.js';
import { emptyState, escapeHtml, notice } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { confirmDelete, handleSubmit, readForm, setFormError } from '../ui/form.js';
import { pendingSupplies } from './inventario.js';

/**
 * Valores que muestra el formulario. Los valores viven en ctx.state.form
 * para que no se pierdan si la pantalla se vuelve a dibujar mientras la
 * persona está escribiendo (por ejemplo, cuando llega un cambio de Nuvy Admin).
 */
function resolveForm(ctx) {
  const form = ctx.state.form;
  const supplies = ctx.snapshot.supplies;
  const supplyId = supplies.some((supply) => supply.id === form.supplyId)
    ? form.supplyId
    : (supplies[0]?.id ?? '');
  const supply = supplies.find((item) => item.id === supplyId) ?? null;
  const options = supply ? countUnitOptions(supply) : [];

  let unit = options.some((option) => option.value === form.unit) ? form.unit : '';
  if (!unit && supply) {
    // Si este producto ya se contó antes, se propone la misma unidad.
    const last = ctx.store.getLastCountFor(supply);
    unit = options.some((option) => option.value === last?.enteredUnit)
      ? last.enteredUnit
      : (options[0]?.value ?? '');
  }

  return {
    date: form.date || ctx.today,
    countedBy: form.countedBy ?? '',
    supplyId,
    supply,
    options,
    unit,
    quantity: form.quantity ?? ''
  };
}

function formatTime(iso) {
  try {
    return new Intl.DateTimeFormat('es-MX', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: APP_CONFIG.businessTimeZone
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function unitOptions(options, selected) {
  return options
    .map(
      (option) =>
        `<option value="${escapeHtml(option.value)}" ${option.value === selected ? 'selected' : ''}>${escapeHtml(option.label)}</option>`
    )
    .join('');
}

/**
 * Productos agrupados por tipo (Base, Seco, Líquido, Desechables…).
 */
function supplySelect(supplies, selected) {
  const groups = new Map();
  for (const supply of supplies) {
    if (!groups.has(supply.type)) groups.set(supply.type, []);
    groups.get(supply.type).push(supply);
  }

  return [...groups.entries()]
    .map(
      ([type, items]) => `
        <optgroup label="${escapeHtml(getTypeLabel(type))}">
          ${items
            .map(
              (supply) =>
                `<option value="${escapeHtml(supply.id)}" ${supply.id === selected ? 'selected' : ''}>${escapeHtml(supply.name)}</option>`
            )
            .join('')}
        </optgroup>
      `
    )
    .join('');
}

function renderTodayItem(count) {
  return `
    <div class="count-item">
      <div class="count-main">
        <strong>${escapeHtml(count.supplyName ?? 'Producto')}</strong>
        <span>${escapeHtml(count.countedBy ? `${count.countedBy} · ` : '')}${formatTime(count.createdAt)}</span>
      </div>
      <span class="count-qty">${escapeHtml(baseQuantity(count.quantity, count.baseUnit ?? 'g'))}</span>
      <button class="icon-button" type="button" data-delete-count="${escapeHtml(count.id)}" aria-label="Borrar conteo de ${escapeHtml(count.supplyName ?? 'producto')}">
        ${icon('trash')}
      </button>
    </div>
  `;
}

/**
 * Aviso verde después de guardar, con un botón para pasar directo al
 * siguiente producto que falte contar hoy.
 */
function renderSavedBanner(ctx) {
  if (!ctx.state.lastSaved) return '';
  const current = ctx.state.form.supplyId;
  const next = pendingSupplies(ctx).find((supply) => supply.id !== current);

  return `
    <div class="saved-banner" role="status">
      ${icon('check')}
      <span><strong>Guardado:</strong> ${escapeHtml(ctx.state.lastSaved)}</span>
      ${
        next
          ? `<button class="button button-small button-primary" type="button" data-count-next>
               Siguiente: ${escapeHtml(next.name)} ${icon('arrowRight')}
             </button>`
          : `<strong>¡Ya contaste todo hoy!</strong>`
      }
    </div>
  `;
}

export function render(ctx) {
  const supplies = ctx.snapshot.supplies;
  const todays = ctx.snapshot.counts.filter((count) => count.date === ctx.today);

  if (supplies.length === 0) {
    return `
      <div class="page">
        <div class="page-heading">
          <h1>Registrar conteo</h1>
          <p>Busca el producto y escribe cuánto queda.</p>
        </div>
        ${emptyState({
          iconName: 'box',
          title: 'Todavía no hay productos',
          text: 'Pide a quien lleva Nuvy Admin que agregue los insumos. En cuanto los agregue, puedes contarlos aquí.'
        })}
      </div>
    `;
  }

  const view = resolveForm(ctx);
  const estimate = view.supply
    ? ctx.store.getEstimatedInventoryFor(view.supply, view.date)
    : null;
  const hasEstimate = estimate?.quantity !== null && estimate?.quantity !== undefined;
  const sameDay = view.supply
    ? ctx.snapshot.counts.find(
        (count) => count.supplyId === view.supply.id && count.date === view.date
      )
    : null;

  const names = mergeCounterNames(
    readRememberedNames(ctx.snapshot.familyCode),
    recentCounters(ctx.snapshot.counts)
  );

  return `
    <div class="page">
      <div class="page-heading">
        <h1>Registrar conteo</h1>
        <p>Busca el producto y escribe cuánto queda.</p>
      </div>

      ${renderSavedBanner(ctx)}

      <form class="card form-card" id="count-form" novalidate>
        <div class="field">
          <label for="count-date">Fecha</label>
          <input id="count-date" name="date" type="date" required value="${escapeHtml(view.date)}">
        </div>

        <div class="field">
          <label for="counted-by">¿Quién cuenta?</label>
          <input id="counted-by" name="countedBy" type="text" required maxlength="60" autocomplete="off"
            autocapitalize="words" spellcheck="false" enterkeyhint="next"
            placeholder="Escribe tu nombre" value="${escapeHtml(view.countedBy)}">
          ${
            names.length
              ? `<div class="chips">
                  ${names
                    .map(
                      (name) =>
                        `<button type="button" class="chip ${name === view.countedBy ? 'chip-active' : ''}" data-name="${escapeHtml(name)}">${escapeHtml(name)}</button>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div class="field">
          <label for="count-supply">Producto</label>
          <select id="count-supply" name="supplyId" required>
            ${supplySelect(supplies, view.supplyId)}
          </select>
        </div>

        <p class="hint">
          ${
            hasEstimate
              ? `Según el sistema debería haber <strong>${escapeHtml(baseQuantity(estimate.quantity, getBaseUnitLabel(view.supply)))}</strong>. Escribe lo que realmente haya, aunque sea 0.`
              : 'Este producto todavía no tiene conteo. Escribe lo que realmente haya; si no queda nada, escribe 0.'
          }
        </p>

        <div class="field-row">
          <div class="field">
            <label for="count-quantity">¿Cuánto queda?</label>
            <input id="count-quantity" name="quantity" type="number" inputmode="decimal" min="0" step="0.01"
              required enterkeyhint="done" placeholder="Ej. 3000" value="${escapeHtml(view.quantity)}">
          </div>
          <div class="field">
            <label for="count-unit">Unidad</label>
            <select id="count-unit" name="unit" required>
              ${unitOptions(view.options, view.unit)}
            </select>
          </div>
        </div>

        <p class="preview" data-preview aria-live="polite"></p>

        ${
          sameDay
            ? notice({
                tone: 'warning',
                iconName: 'alert',
                text: `Ya hay un conteo de este producto para el ${formatDateShort(view.date)}${sameDay.countedBy ? ` hecho por ${sameDay.countedBy}` : ''}. Si guardas otro, se usará el número nuevo.`
              })
            : ''
        }

        <p class="form-error hidden" data-form-error role="alert"></p>

        <div class="form-actions ${view.quantity !== '' ? 'is-sticky' : ''}">
          <button class="button button-primary button-block button-big" type="submit">
            ${icon('check')} Guardar conteo
          </button>
        </div>
      </form>

      <section class="section">
        <h2 class="section-title">Conteos de hoy <span class="section-count">${todays.length}</span></h2>
        ${
          todays.length
            ? `<div class="card list-card" data-today-list>${todays.map(renderTodayItem).join('')}</div>`
            : '<p class="muted">Todavía no hay conteos registrados hoy.</p>'
        }
      </section>
    </div>
  `;
}

/**
 * "Se guardarán 3,000 g de Base de nieve."
 */
function previewText(form, ctx) {
  const supply = ctx.store.getSupplyById(form.elements.namedItem('supplyId').value);
  if (!supply) return '';
  const raw = form.elements.namedItem('quantity').value;
  const unit = form.elements.namedItem('unit').value;
  if (raw === '') return '';
  const quantity = Number(raw);
  if (!Number.isFinite(quantity) || quantity < 0) return '';
  return `Se guardarán ${baseQuantity(countToBase(quantity, unit, supply), getBaseUnitLabel(supply))} de ${supply.name}.`;
}

function updatePreview(form, ctx) {
  const preview = form.querySelector('[data-preview]');
  if (preview) preview.textContent = previewText(form, ctx);
}

export function bind(root, ctx) {
  const form = root.querySelector('#count-form');
  if (!form) return;

  const field = (name) => form.elements.namedItem(name);
  const remember = (name, value) => {
    ctx.state.form[name] = value;
  };

  field('date').addEventListener('input', (event) => remember('date', event.target.value));
  field('date').addEventListener('change', () => ctx.refresh());

  field('countedBy').addEventListener('input', (event) => remember('countedBy', event.target.value));

  field('supplyId').addEventListener('change', () => {
    // Al cambiar de producto no se arrastra la cantidad ni la unidad anterior.
    remember('supplyId', field('supplyId').value);
    remember('unit', '');
    remember('quantity', '');
    ctx.refresh();
  });

  field('unit').addEventListener('change', () => {
    remember('unit', field('unit').value);
    updatePreview(form, ctx);
  });

  field('quantity').addEventListener('input', () => {
    remember('quantity', field('quantity').value);
    // Con una cantidad escrita, "Guardar" se pega al fondo para tenerlo a
    // un toque. Si se borra la cantidad, vuelve al final del formulario.
    form.querySelector('.form-actions')?.classList.toggle('is-sticky', field('quantity').value !== '');
    updatePreview(form, ctx);
  });

  form.querySelector('.chips')?.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-name]');
    if (!chip) return;
    remember('countedBy', chip.dataset.name);
    ctx.refresh();
  });

  root.querySelector('[data-count-next]')?.addEventListener('click', () => {
    const next = pendingSupplies(ctx).find((supply) => supply.id !== ctx.state.form.supplyId);
    if (next) ctx.startCount(next.id);
  });

  updatePreview(form, ctx);

  handleSubmit(form, async () => {
    const values = readForm(form);
    const record = await ctx.store.addCount(values);
    rememberName(ctx.snapshot.familyCode, values.countedBy);

    // La fecha y el nombre se conservan para seguir contando los demás
    // productos; la cantidad se limpia para que no se guarde dos veces.
    remember('quantity', '');
    ctx.state.lastSaved = `${record.supplyName}: ${baseQuantity(record.quantity, record.baseUnit)}`;
    ctx.toast(
      navigator.onLine
        ? 'Conteo guardado. Ya aparece en Nuvy Admin.'
        : 'Guardado en este teléfono. Se subirá solo cuando vuelva el internet.',
      'success'
    );
    ctx.refresh();
  });

  root.querySelector('[data-today-list]')?.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-delete-count]');
    if (!button) return;
    const count = ctx.snapshot.counts.find((item) => item.id === button.dataset.deleteCount);
    if (!count) return;
    if (!confirmDelete(`¿Borrar el conteo de ${count.supplyName}?`)) return;

    try {
      await ctx.store.deleteRecord(count.id);
      ctx.toast('Conteo borrado.', 'default', {
        duration: 10000,
        action: {
          label: 'Deshacer',
          onClick: async () => {
            await ctx.store.restoreRecord(count);
            ctx.toast('Listo: quedó como estaba.', 'success');
            ctx.refresh();
          }
        }
      });
      ctx.refresh();
    } catch (error) {
      ctx.toast(error?.message ?? 'No se pudo borrar el conteo.', 'danger');
    }
  });

  if (ctx.state.focusQuantity) {
    ctx.state.focusQuantity = false;
    field('quantity')?.focus();
  }
}
