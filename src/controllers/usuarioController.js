/**
 * @file  src/controllers/usuarioController.js
 * @brief Controlador CRUD para la administración de usuarios del sistema.
 * @description Capa Controlador (MVC): gestiona cuentas de acceso, aplica hash
 *              seguro a las contraseñas nuevas e impide eliminar el propio usuario en sesión.
 * @module controllers/usuarioController
 */

import pool from '../config/database.js';
import { Usuario } from '../models/Usuario.js';
import { hashPassword } from '../utils/password.js';
import { setFlash } from '../middlewares/authMiddleware.js';
import { traducirErrorBd } from '../utils/dbErrorHelper.js';

const usuarioModel = new Usuario(pool);

/**
 * Lista todos los usuarios registrados.
 *
 * Ruta: `GET /usuarios` · Respuesta: `200 OK` (vista `usuarios/index`).
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} next - Manejador de errores.
 * @returns {Promise<void>}
 */
export async function listarUsuarios(req, res, next) {
  try {
    const usuarios = await usuarioModel.listar();
    res.render('usuarios/index', { title: 'Usuarios', usuarios });
  } catch (error) {
    next(error);
  }
}

/**
 * Crea un nuevo usuario con su contraseña hasheada mediante `scrypt`.
 *
 * Ruta: `POST /usuarios` · Respuesta: `302 Found` hacia `/usuarios`.
 *
 * @param {import('express').Request} req - Petición HTTP con `nombre`, `email`, `password`, `activo`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function crearUsuario(req, res) {
  const { nombre = '', email = '', password = '', activo } = req.body;

  if (!nombre.trim() || !email.trim() || password.length < 4) {
    setFlash(req, 'danger', 'Complete nombre, correo y una contraseña de al menos 4 caracteres.');
    return res.redirect('/usuarios');
  }

  try {
    const passwordHash = hashPassword(password);
    await usuarioModel.crear({ nombre, email, passwordHash, activo: activo ? 1 : 0 });
    setFlash(req, 'success', 'Usuario creado correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo crear el usuario.'));
  }
  return res.redirect('/usuarios');
}

/**
 * Actualiza un usuario existente; si se envía contraseña nueva, se re-hashea.
 *
 * Ruta: `POST /usuarios/:id/actualizar` · Respuesta: `302 Found` hacia `/usuarios`.
 *
 * @param {import('express').Request} req - Petición HTTP con parámetro `id` y datos editados.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function actualizarUsuario(req, res) {
  const id = Number(req.params.id);
  const { nombre = '', email = '', password = '', activo } = req.body;

  if (!Number.isInteger(id) || id <= 0 || !nombre.trim() || !email.trim()) {
    setFlash(req, 'danger', 'Datos inválidos para actualizar el usuario.');
    return res.redirect('/usuarios');
  }

  try {
    const passwordHash = password.trim() ? hashPassword(password) : null;
    await usuarioModel.actualizar(id, {
      nombre,
      email,
      activo: activo ? 1 : 0,
      passwordHash,
    });
    setFlash(req, 'success', 'Usuario actualizado correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo actualizar el usuario.'));
  }
  return res.redirect('/usuarios');
}

/**
 * Elimina un usuario siempre que no sea el mismo de la sesión actual ni tenga movimientos.
 *
 * Ruta: `POST /usuarios/:id/eliminar` · Respuesta: `302 Found` hacia `/usuarios`.
 *
 * @param {import('express').Request} req - Petición HTTP con parámetro `id`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function eliminarUsuario(req, res) {
  const id = Number(req.params.id);

  // Regla de seguridad: evitar que el administrador elimine su propia cuenta activa
  if (req.session.user && Number(req.session.user.id) === id) {
    setFlash(req, 'warning', 'No puede eliminar la cuenta con la que tiene sesión iniciada.');
    return res.redirect('/usuarios');
  }

  try {
    await usuarioModel.eliminar(id);
    setFlash(req, 'success', 'Usuario eliminado correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo eliminar el usuario.'));
  }
  return res.redirect('/usuarios');
}
