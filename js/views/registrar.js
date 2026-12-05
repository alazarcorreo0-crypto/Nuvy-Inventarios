import { baseQuantity } from '../core/format.js';
import {
  countToBase,
  countUnitOptions,
  getBaseUnitLabel,
  getTypeLabel
} from '../core/units.js';
import { emptyState, escapeHtml, notice } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { handleSubmit, readForm } from '../ui/form.js';
import { pendingSupplies } from './inventario.js';

/**
 * Valores que muestra el formulario. Viven en ctx.state.form para que no se
 * pierdan si la pantalla se vuelve a dibujar mientras la persona escribe
 * (por ejemplo, cuando llega un cambio de Nuvy Admin).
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

  return { supplyId, supply, options, unit, quantity: form.quantity ?? '' };
}

/**
 * "Hoy sábado 5 de diciembre": la fecha con la que se guardará el conteo.
 * No hay que elegirla: siempre es el día de hoy.
 */
function todayLabel(today) {
  try {
    const text = new Intl.DateTimeFormat('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC'
    }).format(new Date(`${today}T12:00:00.000Z`));
    return `Hoy ${text.replace(',', '')}`;
  } catch {
    return 'Hoy';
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
 * Los que ya se contaron hoy llevan una palomita, para verlo al elegir.
 */
function supplySelect(supplies, selected, countedToday) {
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
            .map((supply) => {
              const done = countedToday.has(supply.id) ? '✓ ' : '';
              return `<option value="${escapeHtml(supply.id)}" ${supply.id === selected ? 'selected' : ''}>${done}${escapeHtml(supply.name)}</option>`;
            })
            .join('')}
        </optgroup>
      `
    )
    .join('');
}

/**
 * Aviso verde después de guardar, con "Deshacer" por si se equivocó y un
 * botón para pasar directo al siguiente producto que falte contar hoy.
 */
function renderSavedBanner(ctx) {
  const saved = ctx.state.lastSaved;
  if (!saved) return '';

  const next = pendingSupplies(ctx).find((supply) => supply.id !== ctx.state.form.supplyId);

  return `
    <div class="saved-banner" role="status">
      ${icon('check')}
      <span>
        <strong>${saved.offline ? 'Guardado en este teléfono:' : 'Guardado:'}</strong>
        ${escapeHtml(saved.text)}${saved.offline ? '. Se subirá cuando vuelva el internet.' : ''}
      </span>
      <button class="button button-small" type="button" data-undo-count>Deshacer</button>
      ${
        next
          ? `<button class="button button-small button-primary" type="button" data-count-next>
               Siguiente: ${escapeHtml(next.name)} ${icon('arrowRight')}
             </button>`
          : '<strong>¡Ya contaste todo hoy!</strong>'
      }
    </div>
  `;
}

export function render(ctx) {
  const supplies = ctx.snapshot.supplies;

  if (supplies.length === 0) {
    return `
      <div class="page">
        <div class="page-heading">
          <h1>Registrar conteo</h1>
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
    ? ctx.store.getEstimatedInventoryFor(view.supply, ctx.today)
    : null;
  const hasEstimate = estimate?.quantity !== null && estimate?.quantity !== undefined;

  const todaysCounts = ctx.snapshot.counts.filter((count) => count.date === ctx.today);
  const countedToday = new Set(todaysCounts.map((count) => count.supplyId));
  const sameDay = todaysCounts.find((count) => count.supplyId === view.supplyId);

  return `
    <div class="page">
      <div class="page-heading">
        <h1>Registrar conteo</h1>
        <p class="count-context">${escapeHtml(todayLabel(ctx.today))} · ${escapeHtml(ctx.state.countedBy)}</p>
      </div>

      ${renderSavedBanner(ctx)}

      <form class="card form-card" id="count-form" novalidate>
        <div class="field">
          <label for="count-supply">Producto</label>
          <select id="count-supply" name="supplyId" required>
            ${supplySelect(supplies, view.supplyId, countedToday)}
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
                text: `Ya hay un conteo de este producto hoy${sameDay.countedBy ? ` hecho por ${sameDay.countedBy}` : ''}. Si guardas otro, se usará el número nuevo.`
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

  root.querySelector('[data-count-next]')?.addEventListener('click', () => {
    const next = pendingSupplies(ctx).find((supply) => supply.id !== ctx.state.form.supplyId);
    if (next) ctx.startCount(next.id);
  });

  root.querySelector('[data-undo-count]')?.addEventListener('click', async () => {
    const saved = ctx.state.lastSaved;
    if (!saved?.id) return;
    try {
      await ctx.store.deleteRecord(saved.id);
      ctx.state.form.supplyId = saved.supplyId;
      ctx.state.form.unit = '';
      ctx.state.form.quantity = '';
      ctx.state.lastSaved = null;
      ctx.toast('Conteo deshecho. Si quieres, vuelve a contar ese producto.', 'info');
      ctx.refresh();
    } catch (error) {
      ctx.toast(error?.message ?? 'No se pudo deshacer.', 'danger');
    }
  });

  updatePreview(form, ctx);

  handleSubmit(form, async () => {
    const values = readForm(form);
    // La fecha es siempre el día de hoy y el nombre es el que se escribió
    // al iniciar la app: aquí solo se eligen producto y cantidad.
    const record = await ctx.store.addCount({
      date: ctx.today,
      supplyId: values.supplyId,
      quantity: values.quantity,
      unit: values.unit,
      countedBy: ctx.state.countedBy
    });

    // La fecha y el nombre no cambian; la cantidad se limpia para que no se
    // guarde dos veces.
    remember('quantity', '');
    ctx.state.lastSaved = {
      id: record.id,
      supplyId: record.supplyId,
      text: `${record.supplyName}: ${baseQuantity(record.quantity, record.baseUnit)}`,
      offline: !navigator.onLine
    };
    ctx.refresh();
  });

  if (ctx.state.focusQuantity) {
    ctx.state.focusQuantity = false;
    field('quantity')?.focus();
  }
}
