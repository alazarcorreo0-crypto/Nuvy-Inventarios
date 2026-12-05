import { formatDateShort } from '../core/dates.js';
import { baseQuantity, number } from '../core/format.js';
import { getBaseUnitLabel, getTypeLabel } from '../core/units.js';
import { emptyState, escapeHtml } from '../ui/components.js';
import { icon } from '../ui/icons.js';

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function matchesSearch(supply, search) {
  const query = normalizeText(search);
  return !query || normalizeText(supply.name).includes(query);
}

function wasCountedOn(ctx, supply, date) {
  return ctx.store.getLastCountFor(supply)?.date === date;
}

/**
 * Productos que todavía no se contaron el día indicado, en el mismo orden
 * en que se muestran en la lista. Sirve para ir contando uno por uno.
 */
export function pendingSupplies(ctx, date = ctx.today) {
  return ctx.snapshot.supplies.filter((supply) => !wasCountedOn(ctx, supply, date));
}

/**
 * Un renglón por producto: cuánto debería haber y cuándo se contó por
 * última vez. Usa la misma cuenta que Nuvy Admin (último conteo + compras
 * registradas después de ese conteo).
 */
function renderSupplyRow(ctx, supply) {
  const estimate = ctx.store.getEstimatedInventoryFor(supply, ctx.today);
  const baseUnit = getBaseUnitLabel(supply);
  const lastCount = estimate.lastCount;

  if (!lastCount || estimate.quantity === null) {
    return `
      <div class="supply-row">
        <div class="supply-main">
          <div class="supply-name">${escapeHtml(supply.name)}</div>
          <div class="supply-meta">Todavía nadie lo ha contado.</div>
        </div>
        <button class="button button-small button-soft" type="button" data-count-supply="${escapeHtml(supply.id)}">
          ${icon('plus')} Contar
        </button>
      </div>
    `;
  }

  const quantity = Number(estimate.quantity);
  const countedToday = lastCount.date === ctx.today;
  const isEmpty = quantity <= 0;
  const who = lastCount.countedBy ? ` por ${lastCount.countedBy}` : '';
  const afterPurchases =
    estimate.purchasesAfter > 0
      ? ` · ${icon('plus')} ${baseQuantity(estimate.purchasesAfter, baseUnit)} en compras después`
      : '';

  return `
    <div class="supply-row">
      <div class="supply-main">
        <div class="supply-name">
          <span>${escapeHtml(supply.name)}</span>
          ${countedToday ? '<span class="badge badge-success">Contado hoy</span>' : ''}
          ${isEmpty ? '<span class="badge badge-danger">Se acabó</span>' : ''}
        </div>
        <div class="supply-meta">
          ${countedToday ? 'Contado hoy' : `Contado el ${formatDateShort(lastCount.date)}`}${escapeHtml(who)}${afterPurchases}
        </div>
      </div>
      <div class="supply-qty ${isEmpty ? 'supply-qty-empty' : ''}">
        <strong>${number(quantity, quantity % 1 === 0 ? 0 : 2)}</strong>
        <span>${escapeHtml(baseUnit)}</span>
      </div>
    </div>
  `;
}

/**
 * Lista agrupada por tipo de producto. Se dibuja aparte para poder
 * actualizarla mientras se escribe en el buscador sin perder el foco.
 */
export function renderList(ctx) {
  const all = ctx.snapshot.supplies;
  const supplies = all.filter((supply) => matchesSearch(supply, ctx.state.search));

  if (supplies.length === 0) {
    return all.length === 0
      ? emptyState({
          iconName: 'box',
          title: 'Todavía no hay productos',
          text: 'Pide a quien lleva Nuvy Admin que agregue los insumos. En cuanto los agregue, aparecen aquí solos.'
        })
      : emptyState({
          iconName: 'search',
          title: 'Ningún producto coincide',
          text: 'Prueba con otra palabra.'
        });
  }

  const groups = new Map();
  for (const supply of supplies) {
    if (!groups.has(supply.type)) groups.set(supply.type, []);
    groups.get(supply.type).push(supply);
  }

  return [...groups.entries()]
    .map(
      ([type, items]) => `
        <section class="group">
          <h2 class="group-title">${escapeHtml(getTypeLabel(type))}</h2>
          <div class="card list-card">
            ${items.map((supply) => renderSupplyRow(ctx, supply)).join('')}
          </div>
        </section>
      `
    )
    .join('');
}

export function render(ctx) {
  const total = ctx.snapshot.supplies.length;
  const pending = pendingSupplies(ctx);
  const countedToday = total - pending.length;
  const percent = total ? Math.round((countedToday / total) * 100) : 0;

  return `
    <div class="page">
      <div class="page-heading">
        <h1>Inventario</h1>
        <p>Lo que debería haber según el último conteo. Se actualiza solo.</p>
      </div>

      ${
        total
          ? `
            <div class="card progress-card">
              <div class="progress-text">
                <strong>Contados hoy: ${countedToday} de ${total}</strong>
                <span>${percent}%</span>
              </div>
              <div class="progress-bar" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100">
                <span style="width:${percent}%"></span>
              </div>
              ${
                pending.length
                  ? `<button class="button button-primary button-block" type="button" data-count-next>
                       ${icon('clipboard')} Contar los que faltan (${pending.length})
                     </button>`
                  : `<p class="progress-done">${icon('check')} ¡Todos los productos están contados hoy!</p>`
              }
            </div>

            <div class="search-box">
              ${icon('search')}
              <input type="search" data-search placeholder="Buscar producto" autocomplete="off"
                enterkeyhint="search" value="${escapeHtml(ctx.state.search)}" aria-label="Buscar producto">
            </div>
          `
          : ''
      }

      <div data-inventory-list>${renderList(ctx)}</div>
    </div>
  `;
}

export function bind(root, ctx) {
  const search = root.querySelector('[data-search]');
  if (search) {
    search.addEventListener('input', () => {
      ctx.state.search = search.value;
      const list = root.querySelector('[data-inventory-list]');
      if (list) list.innerHTML = renderList(ctx);
    });
  }

  root.querySelector('[data-count-next]')?.addEventListener('click', () => {
    const next = pendingSupplies(ctx)[0];
    if (next) ctx.startCount(next.id);
  });

  root.querySelector('[data-inventory-list]')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-count-supply]');
    if (button) ctx.startCount(button.dataset.countSupply);
  });
}
