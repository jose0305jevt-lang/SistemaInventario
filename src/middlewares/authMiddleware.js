/**
 * @file  src/middlewares/authMiddleware.js
 * @brief Middlewares de autenticación, sesión y variables globales para vistas EJS.
 * @description Protege las rutas privadas redirigiendo a `/login` (HTTP 302) cuando no
 *              existe sesión activa e inyecta `currentUser`, `currentPath` y `flash`
 *              en `res.locals` para todas las plantillas.
 * @module middlewares/authMiddleware
 */

/**
 * Almacena un mensaje flash de un solo uso en la sesión del usuario.
 *
 * @param {import('express').Request} req - Petición HTTP con sesión activa.
 * @param {'success'|'danger'|'warning'|'info'} type - Tipo visual de alerta Bootstrap.
 * @param {string} message - Texto legible para el usuario.
 * @returns {void}
 */
export function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

/**
 * Inyecta variables comunes (`currentUser`, `currentPath`, `flash`) en `res.locals`.
 *
 * Efecto sobre la sesión: consume y elimina `req.session.flash` tras copiarlo
 * para que la alerta se muestre una sola vez.
 *
 * @param {import('express').Request} req - Petición HTTP entrante.
 * @param {import('express').Response} res - Respuesta HTTP saliente.
 * @param {import('express').NextFunction} next - Siguiente middleware.
 * @returns {void}
 */
export function attachLocals(req, res, next) {
  res.locals.currentUser = req.session?.user ?? null;
  res.locals.currentPath = req.path;
  res.locals.flash = req.session?.flash ?? null;

  if (req.session && req.session.flash) {
    delete req.session.flash;
  }

  next();
}

/**
 * Exige una sesión autenticada para acceder a rutas protegidas del panel.
 *
 * Validación: comprueba `req.session.user`.
 * Respuesta: si no hay sesión, guarda un mensaje flash de advertencia y responde
 * `302 Found` redirigiendo a `/login`.
 *
 * @param {import('express').Request} req - Petición HTTP entrante.
 * @param {import('express').Response} res - Respuesta HTTP saliente.
 * @param {import('express').NextFunction} next - Siguiente middleware o controlador.
 * @returns {void}
 */
export function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    setFlash(req, 'warning', 'Debe iniciar sesión para acceder al panel.');
    return res.redirect('/login');
  }
  return next();
}

/**
 * Redirige al dashboard si el usuario ya cuenta con una sesión iniciada.
 *
 * Respuesta: `302 Found` hacia `/dashboard` cuando ya existe `req.session.user`.
 *
 * @param {import('express').Request} req - Petición HTTP entrante.
 * @param {import('express').Response} res - Respuesta HTTP saliente.
 * @param {import('express').NextFunction} next - Siguiente middleware.
 * @returns {void}
 */
export function redirectIfAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return res.redirect('/dashboard');
  }
  return next();
}
