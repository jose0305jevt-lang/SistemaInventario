/**
 * @file  src/scripts/verifyViews.js
 * @brief Prueba automatizada de extremo a extremo de rutas públicas, sesión y vistas MVC.
 * @description Levanta la aplicación Express en un puerto efímero local y verifica:
 *              1) Rutas públicas (`/`, `/login` y estáticos) respondiendo `200`.
 *              2) Protección de rutas privadas sin sesión (`302` hacia `/login`).
 *              3) Inicio de sesión válido y respuesta `200` en todas las vistas del navmenu.
 * @module scripts/verifyViews
 */

import http from 'node:http';
import app from '../app.js';
import pool, { verificarConexionBd } from '../config/database.js';

/**
 * Realiza una petición HTTP sin seguir redirecciones para inspeccionar el código exacto.
 *
 * @param {string} baseUrl - URL base del servidor temporal.
 * @param {string} path - Ruta relativa a consultar.
 * @param {Object} [options={}] - Opciones adicionales de `fetch`.
 * @returns {Promise<Response>} Respuesta HTTP cruda.
 */
async function pedir(baseUrl, path, options = {}) {
  return fetch(`${baseUrl}${path}`, {
    redirect: 'manual',
    ...options,
  });
}

/**
 * Verifica que el código de estado HTTP coincida con el esperado.
 *
 * @param {string} descripcion - Nombre legible de la verificación.
 * @param {number} actual - Código HTTP recibido.
 * @param {number} esperado - Código HTTP esperado.
 * @returns {void}
 * @throws {Error} Si los códigos difieren.
 */
function assertStatus(descripcion, actual, esperado) {
  if (actual !== esperado) {
    throw new Error(`${descripcion}: se esperaba HTTP ${esperado}, se recibió ${actual}`);
  }
  process.stdout.write(`[OK] ${descripcion} -> HTTP ${actual}\n`);
}

/**
 * Ejecuta la batería completa de pruebas HTTP contra el servidor temporal.
 *
 * @returns {Promise<void>}
 */
async function main() {
  await verificarConexionBd();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    /* ── 1. Rutas públicas y archivos estáticos (200) ────────── */
    const publicas = [
      '/',
      '/login',
      '/css/adminlte.css',
      '/js/adminlte.js',
      '/vendor/bootstrap/css/bootstrap.min.css',
      '/vendor/bootstrap-icons/font/bootstrap-icons.min.css',
    ];
    for (const ruta of publicas) {
      const res = await pedir(baseUrl, ruta);
      assertStatus(`GET ${ruta} (pública)`, res.status, 200);
    }

    /* ── 2. Protección de rutas privadas sin sesión (302 -> /login) ── */
    const privadas = ['/dashboard', '/productos', '/categorias', '/movimientos', '/usuarios'];
    for (const ruta of privadas) {
      const res = await pedir(baseUrl, ruta);
      assertStatus(`GET ${ruta} sin sesión`, res.status, 302);
      const location = res.headers.get('location') || '';
      if (!location.includes('/login')) {
        throw new Error(`GET ${ruta} sin sesión no redirigió a /login (location=${location})`);
      }
    }

    /* ── 3. Inicio de sesión válido (POST /login -> 302 /dashboard) ── */
    const formBody = new URLSearchParams({
      email: 'admin@inventario.local',
      password: 'admin',
    });
    const loginRes = await pedir(baseUrl, '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formBody.toString(),
    });
    assertStatus('POST /login con credenciales válidas', loginRes.status, 302);

    const setCookie = loginRes.headers.get('set-cookie');
    if (!setCookie) {
      throw new Error('POST /login no devolvió cookie de sesión.');
    }
    const sessionCookie = setCookie.split(';')[0];

    /* ── 4. Acceso autenticado a todas las vistas del navmenu (200) ── */
    for (const ruta of privadas) {
      const res = await pedir(baseUrl, ruta, {
        headers: { Cookie: sessionCookie },
      });
      assertStatus(`GET ${ruta} autenticado`, res.status, 200);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
}

main()
  .then(() => {
    process.stdout.write('Verificación integral de vistas y sesiones completada con éxito.\n');
    process.exit(0);
  })
  .catch((error) => {
    process.stderr.write(`Error en verificación de vistas: ${error.message}\n`);
    process.exit(1);
  });
