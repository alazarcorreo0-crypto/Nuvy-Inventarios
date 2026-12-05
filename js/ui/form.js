import { icon } from './icons.js';

export function readForm(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function setFormError(form, message = '') {
  let error = form.querySelector('[data-form-error]');
  if (!error) {
    error = document.createElement('p');
    error.className = 'form-error';
    error.dataset.formError = '';
    error.setAttribute('role', 'alert');
    form.prepend(error);
  }
  error.textContent = message;
  error.classList.toggle('hidden', !message);
}

export function clearFormError(form) {
  setFormError(form, '');
}

export function setFormBusy(form, busy) {
  const button = form.querySelector('[type="submit"]');
  if (!button) return;
  button.disabled = busy;
  if (busy) {
    button.dataset.originalText = button.innerHTML;
    button.innerHTML = '<span class="spinner spinner-small" aria-hidden="true"></span> Guardando…';
  } else if (button.dataset.originalText) {
    button.innerHTML = button.dataset.originalText;
    delete button.dataset.originalText;
  }
}

/**
 * Envía el formulario: muestra el error en el propio formulario si algo
 * falla y desactiva el botón mientras guarda para que no se duplique.
 */
export async function handleSubmit(form, handler) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormError(form);
    if (!form.reportValidity()) return;
    setFormBusy(form, true);
    try {
      await handler();
    } catch (error) {
      setFormError(form, error?.message ?? 'No se pudo guardar.');
      // En el teléfono el inicio del formulario puede quedar fuera de la
      // pantalla: llevamos el aviso a la vista para que no pase desapercibido.
      form.querySelector('[data-form-error]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } finally {
      setFormBusy(form, false);
    }
  });
}

export function confirmDelete(message = '¿Borrar este registro?') {
  return window.confirm(message);
}
