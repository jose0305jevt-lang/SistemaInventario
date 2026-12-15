/**
 * @file  src/controllers/movimientoController.js
 * @brief Controlador transaccional para entradas y salidas de inventario.
 * @description Capa Controlador (MVC): registra movimientos delegando la transacción
 *              atómica de stock al modelo `Movimiento` y vincula automáticamente
 *              el usuario autenticado en sesión como responsable.
 * @module controllers/movimientoController
 */

import pool from '../config/database.js';
import { Movimiento } from '../models/Movimiento.js';
import { Producto } from '../models/Producto.js';
import { setFlash } from '../middlewares/authMiddleware.js';
import { traducirErrorBd } from '../utils/dbErrorHelper.js';

const movimientoModel = new Movimiento(pool);
const productoModel = new Producto(pool);

/**
 * Lista el historial de movimientos y carga productos activos para el modal de registro.
 *
 * Ruta: `GET /movimientos` · Respuesta: `200 OK` (vista `movimientos/index`).
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} next - Manejador de errores.
 * @returns {Promise<void>}
 */
export async function listarMovimientos(req, res, next) {
  try {
    const [movimientos, productos] = await Promise.all([
      movimientoModel.listar(),
      productoModel.listarActivos(),
    ]);
    res.render('movimientos/index', { title: 'Movimientos', movimientos, productos });
  } catch (error) {
    next(error);
  }
}

/**
 * Registra una entrada o salida de stock en forma atómica.
 *
 * Ruta: `POST /movimientos` · Respuesta: `302 Found` hacia `/movimientos`.
 *
 * @param {import('express').Request} req - Petición HTTP con `tipo`, `id_producto`, `cantidad`, `motivo`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function registrarMovimiento(req, res) {
  const { tipo, id_producto: idProducto, cantidad, motivo = '' } = req.body;
  const idUsuario = req.session.user.id;

  try {
    const { nuevoStock } = await movimientoModel.registrar({
      tipo,
      cantidad: Number(cantidad),
      motivo,
      idProducto: Number(idProducto),
      idUsuario,
    });
    setFlash(req, 'success', `Movimiento registrado correctamente. Nuevo stock disponible: ${nuevoStock}.`);
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo registrar el movimiento.'));
  }
  return res.redirect('/movimientos');
}

/**
 * Revierte el stock y elimina un movimiento del historial.
 *
 * Ruta: `POST /movimientos/:id/eliminar` · Respuesta: `302 Found` hacia `/movimientos`.
 *
 * @param {import('express').Request} req - Petición HTTP con parámetro `id`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function eliminarMovimiento(req, res) {
  const id = Number(req.params.id);
  try {
    await movimientoModel.eliminar(id);
    setFlash(req, 'success', 'Movimiento revertido y eliminado correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo revertir el movimiento.'));
  }
  return res.redirect('/movimientos');
}
