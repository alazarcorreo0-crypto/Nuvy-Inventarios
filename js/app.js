import { APP_CONFIG } from './config.js';
import { normalizeCountedBy } from './core/counted-by.js';
import { todayInTimeZone } from './core/dates.js';
import { normalizeFamilyCode } from './core/validation.js';
import { FirestoreAdapter } from './services/firestore-adapter.js';
import { InventoryStore } from './services/store.js';
import {
  getEffectiveFirebaseConfig,
  parseSetupFromUrl,
  readCountedBy,
  readStoredFamilyCode,
  saveCountedBy,
  saveFamilyCode
} from './services/settings-store.js';
import { escapeHtml, notice, syncPill } from './ui/components.js';
import { icon } from './ui/icons.js';
import { clearFormError, setFormError } from './ui/form.js';
import * as inventario from './views/inventario.js';
import * as registrar from './views/registrar.js';

const TABS = [
  { id: 'inventario', label: 'Inventario', icon: 'list' },
  { id: 'registrar', label: 'Registrar', icon: 'clipboard' }
];

const VIEW_MODULES = { inventario, registrar };

const state = {
  tab: 'inventario',
  today: todayInTimeZone(APP_CONFIG.businessTimeZone),
  /** Código de familia con el que trabaja este teléfono. */
  familyCode: null,
  /** Nombre de quien usa la app en este teléfono (se guarda en cada conteo). */
  countedBy: '',
  store: null,
  snapshot: null,
  unsubscribeStore: null,
  installPrompt: null,
  installDismissed: false,
  renderFrame: null,
  pendingRender: false,
  focusQuantity: false,
  search: '',
  lastSaved: null,
  form: {
    supplyId: '',
    unit: '',
    quantity: ''
  }
};

let onboardingOpen = false;

const dom = {
  viewRoot: null,
  profileChip: null,
  syncWrap: null,
  tabbar: null,
  loadingScreen: null,
  loadingText: null,
  onboarding: null,
  toastContainer: null
};

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  return VIEW_MODULES[raw] ? raw : 'inventario';
}

function makeContext() {
  return {
    store: state.store,
    snapshot: state.snapshot,
    today: state.today,
    state,
    refresh,
    toast,
    installApp,
    startCount,
    editProfile
  };
}

function renderTabbar() {
  dom.tabbar.innerHTML = TABS.map(
    (tab) => `
      <a class="tab-link" href="#${tab.id}" data-tab="${tab.id}">
        ${icon(tab.icon)}
        <span>${escapeHtml(tab.label)}</span>
      </a>
    `
  ).join('');
}

function updateChrome() {
  // Arriba se ve el nombre de quien usa la app; al tocarlo se puede cambiar
  // el nombre o el código de familia.
  if (dom.profileChip) {
    dom.profileChip.classList.toggle('hidden', !state.countedBy);
    dom.profileChip.innerHTML = `${icon('user')}<span>${escapeHtml(state.countedBy)}</span>`;
    dom.profileChip.title = 'Cambiar tu nombre o el código de familia';
  }

  if (dom.syncWrap) {
    // Sin código de familia todavía no hay nada que sincronizar.
    if (!state.familyCode) {
      dom.syncWrap.innerHTML = '';
    } else {
      const status = state.snapshot?.status ?? { loading: true, mode: 'cloud' };
      dom.syncWrap.innerHTML = syncPill(status);
    }
  }

  document.querySelectorAll('[data-tab]').forEach((link) => {
    link.classList.toggle('active', link.dataset.tab === state.tab);
  });
}

function installBanner() {
  if (!state.installPrompt || state.installDismissed) return '';
  return `
    <div class="install-banner">
      <span>${icon('install')} ¿Quieres esta app en tu pantalla de inicio?</span>
      <button class="button button-small button-primary" type="button" data-install>Instalar</button>
      <button class="icon-button" type="button" data-install-dismiss aria-label="Cerrar aviso">${icon('x')}</button>
    </div>
  `;
}

function connectionNotice() {
  const status = state.snapshot?.status;
  if (!status?.error) return '';
  return notice({
    tone: 'danger',
    iconName: 'alert',
    title: 'No se pudo conectar con la nube',
    text: status.error,
    action: '<button class="button button-small" type="button" data-retry-app>Reintentar</button>'
  });
}

function renderView() {
  if (onboardingOpen || !state.snapshot) return;

  if (state.renderFrame !== null) {
    cancelAnimationFrame(state.renderFrame);
    state.renderFrame = null;
  }

  state.today = todayInTimeZone(APP_CONFIG.businessTimeZone);
  state.pendingRender = false;

  const module = VIEW_MODULES[state.tab] ?? VIEW_MODULES.inventario;
  const ctx = makeContext();

  try {
    dom.viewRoot.innerHTML = `${installBanner()}${connectionNotice()}${module.render(ctx)}`;
    module.bind?.(dom.viewRoot, ctx);
    bindChromeActions(dom.viewRoot, ctx);
  } catch (error) {
    console.error('No se pudo dibujar la pantalla.', error);
    dom.viewRoot.innerHTML = notice({
      tone: 'danger',
      iconName: 'alert',
      title: 'Algo salió mal al abrir esta pantalla',
      text: error?.message ?? 'Cierra y vuelve a abrir la app.'
    });
  }

  updateChrome();
}

function bindChromeActions(root, ctx) {
  root.querySelector('[data-install]')?.addEventListener('click', () => ctx.installApp());
  root.querySelector('[data-install-dismiss]')?.addEventListener('click', () => {
    state.installDismissed = true;
    refresh();
  });
  root.querySelector('[data-retry-app]')?.addEventListener('click', () => {
    window.setTimeout(() => window.location.reload(), 200);
  });
}

function refresh() {
  if (state.renderFrame !== null) {
    cancelAnimationFrame(state.renderFrame);
    state.renderFrame = null;
  }
  renderView();
}

function scheduleRender() {
  if (state.renderFrame !== null) return;
  state.renderFrame = requestAnimationFrame(() => {
    state.renderFrame = null;
    if (isEditingField()) {
      state.pendingRender = true;
      return;
    }
    renderView();
  });
}

function isEditingField() {
  const active = document.activeElement;
  if (!active || !dom.viewRoot) return false;
  if (!dom.viewRoot.contains(active)) return false;
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName);
}

function onStoreUpdate(snapshot) {
  const previous = state.snapshot;
  const recordsChanged = !previous || previous.records !== snapshot.records;
  state.snapshot = snapshot;
  updateChrome();
  if (recordsChanged && !onboardingOpen) scheduleRender();
}

function handleRoute() {
  state.tab = parseHash();
  renderView();
}

/**
 * "Contar" desde la pestaña Inventario: abre Registrar con ese producto
 * listo y el teclado en la cantidad.
 */
function startCount(supplyId) {
  state.form.supplyId = supplyId;
  state.form.unit = '';
  state.form.quantity = '';
  state.focusQuantity = true;
  if (window.location.hash !== '#registrar') {
    window.location.hash = 'registrar';
    renderView();
  } else {
    refresh();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/**
 * Tocar el nombre de arriba abre la misma pantalla del inicio para cambiar
 * el nombre o el código de familia.
 */
function editProfile() {
  showOnboarding({ cancellable: true });
}

function showLoading(text = 'Conectando con la nube…') {
  if (!dom.loadingScreen) return;
  if (dom.loadingText) dom.loadingText.textContent = text;
  dom.loadingScreen.classList.remove('hidden');
}

function hideLoading() {
  dom.loadingScreen?.classList.add('hidden');
}

function toast(message, tone = 'default', options = {}) {
  if (!dom.toastContainer) return;
  const element = document.createElement('div');
  element.className = `toast toast-${tone}`;
  const iconName = tone === 'success' ? 'check' : tone === 'danger' || tone === 'warning' ? 'alert' : 'info';
  element.innerHTML = `${icon(iconName)}<span>${escapeHtml(message)}</span>`;
  dom.toastContainer.appendChild(element);
  window.setTimeout(() => element.remove(), options?.duration ?? 4200);
}

async function installApp() {
  if (!state.installPrompt) {
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    toast(
      isIOS
        ? 'En Safari: toca Compartir y luego “Añadir a pantalla de inicio”.'
        : 'Abre el menú del navegador y elige “Instalar aplicación”.',
      'info'
    );
    return;
  }

  state.installPrompt.prompt();
  try {
    await state.installPrompt.userChoice;
  } catch {
    // El usuario puede cerrar el cuadro del navegador.
  }
  state.installPrompt = null;
  refresh();
}

function cleanupStore() {
  state.unsubscribeStore?.();
  state.unsubscribeStore = null;
  state.store?.destroy();
  state.store = null;
}

function showFatalError(error) {
  hideLoading();
  state.snapshot = null;

  dom.viewRoot.innerHTML = notice({
    tone: 'danger',
    iconName: 'alert',
    title: 'No se pudieron cargar los datos',
    text: error?.message ?? 'Revisa la conexión y vuelve a intentarlo.',
    action: '<button class="button button-primary" type="button" data-retry-app>Reintentar</button>'
  });
  dom.viewRoot.querySelector('[data-retry-app]')?.addEventListener('click', () => {
    window.setTimeout(() => window.location.reload(), 200);
  });
  updateChrome();
}

async function startApp() {
  try {
    state.snapshot = null;
    cleanupStore();
    showLoading('Conectando con la nube…');
    updateChrome();

    const config = getEffectiveFirebaseConfig();
    if (!config) {
      throw new Error(
        'Falta la configuración de Firebase en js/config.js. Copia la misma que usa Nuvy Admin.'
      );
    }

    const store = new InventoryStore({
      adapter: new FirestoreAdapter({ firebaseConfig: config, familyCode: state.familyCode }),
      familyCode: state.familyCode
    });
    await store.init();

    state.store = store;
    state.unsubscribeStore = store.subscribe(onStoreUpdate);

    hideLoading();
    state.today = todayInTimeZone(APP_CONFIG.businessTimeZone);
    renderView();
  } catch (error) {
    console.error('No se pudo iniciar la app.', error);
    showFatalError(error);
  }
}

/**
 * Pantalla del inicio: código de familia y nombre de quien usa la app.
 * Se muestra la primera vez y cuando alguien toca su nombre arriba.
 */
function showOnboarding({ cancellable = false } = {}) {
  onboardingOpen = true;
  hideLoading();

  dom.onboarding.classList.remove('hidden');
  dom.onboarding.innerHTML = `
    <div class="onboarding-card">
      <div class="onboarding-brand">
        <span class="brand-mark">${icon('snowflake')}</span>
        <div>
          <h1>Nuvy Inventario</h1>
          <p>Conteos de inventario · conectada a Nuvy Admin</p>
        </div>
      </div>

      <p class="onboarding-copy">
        Esto solo se hace <strong>una vez</strong> en este teléfono.
        Escribe el código de familia que te dio quien lleva Nuvy Admin y tu nombre.
      </p>

      <form id="join-form" novalidate>
        <div class="field">
          <label for="family-code">Código de familia</label>
          <input id="family-code" name="familyCode" type="text" required maxlength="64"
            autocomplete="off" spellcheck="false" autocapitalize="characters" enterkeyhint="next"
            placeholder="Ej. NUVY-ABCD-2345" value="${escapeHtml(state.familyCode ?? '')}">
          <span class="field-help">Es el mismo código que aparece arriba en Nuvy Admin. No importan las mayúsculas ni los espacios.</span>
        </div>

        <div class="field">
          <label for="profile-name">Tu nombre</label>
          <input id="profile-name" name="countedBy" type="text" required maxlength="60"
            autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"
            placeholder="Escribe tu nombre" value="${escapeHtml(state.countedBy)}">
          <span class="field-help">Se guardará en cada conteo que registres.</span>
        </div>

        <p class="form-error hidden" data-form-error role="alert"></p>

        <button class="button button-primary button-block button-big" type="submit">
          ${icon('check')} Entrar
        </button>
        ${
          cancellable
            ? '<button class="button button-block button-ghost" type="button" data-cancel-profile>Cancelar</button>'
            : ''
        }
      </form>
    </div>
  `;

  const form = dom.onboarding.querySelector('#join-form');
  const codeInput = form.elements.namedItem('familyCode');
  const nameInput = form.elements.namedItem('countedBy');

  const close = () => {
    onboardingOpen = false;
    dom.onboarding.classList.add('hidden');
  };

  form.querySelector('[data-cancel-profile]')?.addEventListener('click', close);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormError(form);

    let code;
    let name;
    try {
      code = normalizeFamilyCode(codeInput.value);
    } catch (validationError) {
      setFormError(form, validationError?.message ?? 'Escribe un código válido.');
      codeInput.focus();
      return;
    }
    try {
      name = normalizeCountedBy(nameInput.value);
    } catch (validationError) {
      setFormError(form, validationError?.message ?? 'Escribe tu nombre.');
      nameInput.focus();
      return;
    }

    const familyChanged = code !== state.familyCode || !state.snapshot;
    saveFamilyCode(code);
    saveCountedBy(code, name);
    state.familyCode = code;
    state.countedBy = name;
    state.lastSaved = null;

    close();
    if (familyChanged) {
      await startApp();
    } else {
      // Solo cambió el nombre: no hace falta volver a conectar.
      updateChrome();
      refresh();
    }
  });

  // En el teléfono no se abre el teclado solo: taparía la pantalla.
  // En computadora se coloca el cursor en el primer campo vacío.
  if (!window.matchMedia('(pointer: coarse)').matches) {
    window.setTimeout(() => (!codeInput.value ? codeInput : nameInput).focus(), 50);
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || window.location.protocol === 'file:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('El modo sin conexión no se pudo activar.', error);
    });
  });
}

function setupChrome() {
  dom.viewRoot = document.getElementById('view-root');
  dom.profileChip = document.getElementById('profile-chip');
  dom.syncWrap = document.getElementById('sync-pill-wrap');
  dom.tabbar = document.getElementById('tabbar');
  dom.loadingScreen = document.getElementById('loading-screen');
  dom.loadingText = document.getElementById('loading-text');
  dom.onboarding = document.getElementById('onboarding');
  dom.toastContainer = document.getElementById('toast-container');

  document.getElementById('brand-mark').innerHTML = icon('snowflake');
  renderTabbar();

  dom.profileChip.addEventListener('click', editProfile);
  dom.tabbar.addEventListener('click', () => {
    // El hashchange hace el cambio; aquí solo cerramos el teclado.
    document.activeElement?.blur?.();
  });

  dom.viewRoot.addEventListener('focusout', () => {
    window.setTimeout(() => {
      if (state.pendingRender && !isEditingField()) refresh();
    }, 0);
  });

  window.addEventListener('hashchange', handleRoute);

  window.addEventListener('online', () => state.store?.setNetworkStatus(true));
  window.addEventListener('offline', () => state.store?.setNetworkStatus(false));

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installPrompt = event;
    if (!state.installDismissed) scheduleRender();
  });

  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    toast('Nuvy Inventario quedó instalada en este teléfono.', 'success');
    refresh();
  });

  window.setInterval(() => {
    const today = todayInTimeZone(APP_CONFIG.businessTimeZone);
    if (today !== state.today && !isEditingField()) {
      state.today = today;
      if (state.snapshot) refresh();
    }
  }, 60_000);
}

function boot() {
  setupChrome();
  registerServiceWorker();

  // Un enlace con ?familia=CODIGO deja el código listo; el nombre se
  // escribe en la pantalla de inicio.
  parseSetupFromUrl();

  state.tab = parseHash();
  if (!window.location.hash) {
    window.history.replaceState(null, '', '#inventario');
  }

  state.familyCode = readStoredFamilyCode();
  if (!state.familyCode && APP_CONFIG.defaultFamilyCode) {
    try {
      state.familyCode = saveFamilyCode(APP_CONFIG.defaultFamilyCode);
    } catch (error) {
      console.warn('El código de familia de config.js no es válido.', error);
      state.familyCode = null;
    }
  }

  // Para entrar hacen falta las dos cosas: el código de familia y el nombre
  // de quien usa la app en este teléfono.
  if (state.familyCode) {
    state.countedBy = readCountedBy(state.familyCode);
  }

  if (!state.familyCode || !state.countedBy) {
    showOnboarding();
    return;
  }

  startApp();
}

document.addEventListener('DOMContentLoaded', boot);
