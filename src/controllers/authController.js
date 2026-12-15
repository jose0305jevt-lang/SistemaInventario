/**
 * @file  src/controllers/authController.js
 * @brief Controlador de autenticación (login y logout por sesión HTTP).
 * @description Capa Controlador (MVC): valida credenciales contra la tabla `usuario`
 *              usando comparación criptográfica `scrypt` y administra el ciclo de vida
 *              de `req.session.user`.
 * @module controllers/authController
 */

import pool from '../config/database.js';
import { Usuario } from '../models/Usuario.js';
import { verifyPassword } from '../utils/password.js';
import { setFlash } from '../middlewares/authMiddleware.js';

const usuarioModel = new Usuario(pool);

/**
 * Renderiza el formulario de inicio de sesión.
 *
 * Ruta: `GET /login` · Respuesta: `200 OK` (vista `auth/login`).
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {void}
 */
export function mostrarLogin(req, res) {
  res.render('auth/login', { title: 'Iniciar Sesión' });
}

/**
 * Autentica al usuario contra MariaDB e inicia su sesión HTTP.
 *
 * Ruta: `POST /login` · Respuestas: `302 Found` hacia `/dashboard` si es válido
 * o hacia `/login` con mensaje flash si las credenciales fallan o la cuenta está inactiva.
 *
 * @param {import('express').Request} req - Petición HTTP con `email` y `password`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function iniciarSesion(req, res) {
  const { email = '', password = '' } = req.body;

  if (!email.trim() || !password) {
    setFlash(req, 'danger', 'Ingrese correo electrónico y contraseña.');
    return res.redirect('/login');
  }

  try {
    const usuario = await usuarioModel.buscarPorEmail(email);
    const claveValida = usuario ? verifyPassword(password, usuario.password_hash) : false;

    if (!usuario || !claveValida) {
      setFlash(req, 'danger', 'Credenciales incorrectas. Verifique su correo y contraseña.');
      return res.redirect('/login');
    }

    if (!usuario.activo) {
      setFlash(req, 'warning', 'Esta cuenta se encuentra desactivada.');
      return res.redirect('/login');
    }

    /* Se almacena únicamente información pública mínima del usuario en sesión */
    req.session.user = {
      id: usuario.id_usuario,
      nombre: usuario.nombre,
      email: usuario.email,
    };

    setFlash(req, 'success', `Bienvenido, ${usuario.nombre}.`);
    return res.redirect('/dashboard');
  } catch {
    setFlash(req, 'danger', 'No fue posible validar el inicio de sesión en este momento.');
    return res.redirect('/login');
  }
}

/**
 * Cierra la sesión activa y redirige a la pantalla de login.
 *
 * Ruta: `POST /logout` · Respuesta: `302 Found` hacia `/login`.
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {void}
 */
export function cerrarSesion(req, res) {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.redirect('/login');
  });
}
