/**
 * @file  src/public/js/adminlte.js
 * @brief Interacciones de interfaz para el panel AdminLTE (sidebar y modales CRUD).
 * @description Gestiona el colapso del menú lateral, el llenado dinámico de modales
 *              de edición mediante `data-payload` y la confirmación de eliminaciones.
 */

document.addEventListener('DOMContentLoaded', () => {
  /* ─────────────────────────────────────────────────────────────
   * 1. Botón pushmenu: colapsa o despliega el menú lateral
   * En escritorio alterna `sidebar-collapsed`; en móvil alterna `sidebar-open`.
   * ───────────────────────────────────────────────────────────── */
  const toggleBtn = document.getElementById('pushmenuToggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      if (window.innerWidth < 992) {
        document.body.classList.toggle('sidebar-open');
      } else {
        document.body.classList.toggle('sidebar-collapsed');
      }
    });
  }

  /* ─────────────────────────────────────────────────────────────
   * 2. Poblado dinámico de modales de edición desde `data-payload`
   * Cada botón editar declara `data-action` (URL POST) y `data-payload` (JSON).
   * ───────────────────────────────────────────────────────────── */
  document.querySelectorAll('.btn-edit-modal').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetSelector = btn.getAttribute('data-bs-target');
      const actionUrl = btn.getAttribute('data-action');
      const rawPayload = btn.getAttribute('data-payload');
      if (!targetSelector || !rawPayload) return;

      const modalEl = document.querySelector(targetSelector);
      if (!modalEl) return;

      const form = modalEl.querySelector('form');
      if (form && actionUrl) {
        form.setAttribute('action', actionUrl);
      }

      const payload = JSON.parse(rawPayload);
      Object.entries(payload).forEach(([clave, valor]) => {
        const field = form?.querySelector(`[name="${clave}"]`);
        if (!field) return;

        if (field.type === 'checkbox') {
          field.checked = Boolean(Number(valor));
        } else {
          field.value = valor ?? '';
        }
      });
    });
  });

  /* ─────────────────────────────────────────────────────────────
   * 3. Confirmación preventiva antes de enviar formularios de eliminación
   * ───────────────────────────────────────────────────────────── */
  document.querySelectorAll('form.form-confirm-delete').forEach((form) => {
    form.addEventListener('submit', (event) => {
      const mensaje = form.getAttribute('data-confirm') || '¿Está seguro de eliminar este registro?';
      if (!window.confirm(mensaje)) {
        event.preventDefault();
      }
    });
  });
});
