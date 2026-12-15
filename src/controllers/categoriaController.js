/**
 * @file  src/controllers/categoriaController.js
 * @brief Controlador CRUD para el catálogo de categorías.
 * @description Capa Controlador (MVC): coordina el listado, creación, actualización
 *              y eliminación de categorías devolviendo alertas flash claras.
 * @module controllers/categoriaController
 */

import pool from '../config/database.js';
import { Categoria } from '../models/Categoria.js';
import { setFlash } from '../middlewares/authMiddleware.js';
import { traducirErrorBd } from '../utils/dbErrorHelper.js';

const categoriaModel = new Categoria(pool);

/**
 * Lista todas las categorías registradas en la vista CRUD.
 *
 * Ruta: `GET /categorias` · Respuesta: `200 OK` (vista `categorias/index`).
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} next - Manejador de errores.
 * @returns {Promise<void>}
 */
export async function listarCategorias(req, res, next) {
  try {
    const categorias = await categoriaModel.listar();
    res.render('categorias/index', { title: 'Categorías', categorias });
  } catch (error) {
    next(error);
  }
}

/**
 * Crea una nueva categoría a partir de los datos del modal.
 *
 * Ruta: `POST /categorias` · Respuesta: `302 Found` hacia `/categorias`.
 *
 * @param {import('express').Request} req - Petición HTTP con `nombre`, `descripcion`, `activo`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function crearCategoria(req, res) {
  const { nombre = '', descripcion = '', activo } = req.body;

  if (!nombre.trim()) {
    setFlash(req, 'danger', 'El nombre de la categoría es obligatorio.');
    return res.redirect('/categorias');
  }

  try {
    await categoriaModel.crear({ nombre, descripcion, activo: activo ? 1 : 0 });
    setFlash(req, 'success', 'Categoría creada correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo crear la categoría.'));
  }
  return res.redirect('/categorias');
}

/**
 * Actualiza una categoría existente.
 *
 * Ruta: `POST /categorias/:id/actualizar` · Respuesta: `302 Found` hacia `/categorias`.
 *
 * @param {import('express').Request} req - Petición HTTP con parámetro `id` y campos editados.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function actualizarCategoria(req, res) {
  const id = Number(req.params.id);
  const { nombre = '', descripcion = '', activo } = req.body;

  if (!Number.isInteger(id) || id <= 0 || !nombre.trim()) {
    setFlash(req, 'danger', 'Datos inválidos para actualizar la categoría.');
    return res.redirect('/categorias');
  }

  try {
    await categoriaModel.actualizar(id, { nombre, descripcion, activo: activo ? 1 : 0 });
    setFlash(req, 'success', 'Categoría actualizada correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo actualizar la categoría.'));
  }
  return res.redirect('/categorias');
}

/**
 * Elimina una categoría si no tiene productos asociados.
 *
 * Ruta: `POST /categorias/:id/eliminar` · Respuesta: `302 Found` hacia `/categorias`.
 *
 * @param {import('express').Request} req - Petición HTTP con parámetro `id`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function eliminarCategoria(req, res) {
  const id = Number(req.params.id);
  try {
    await categoriaModel.eliminar(id);
    setFlash(req, 'success', 'Categoría eliminada correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo eliminar la categoría.'));
  }
  return res.redirect('/categorias');
}
