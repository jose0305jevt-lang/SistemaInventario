/**
 * @file  src/controllers/productoController.js
 * @brief Controlador CRUD para el catálogo de productos del inventario.
 * @description Capa Controlador (MVC): consulta productos con su categoría y carga
 *              categorías activas para los selectores de los modales crear/editar.
 * @module controllers/productoController
 */

import pool from '../config/database.js';
import { Producto } from '../models/Producto.js';
import { Categoria } from '../models/Categoria.js';
import { setFlash } from '../middlewares/authMiddleware.js';
import { traducirErrorBd } from '../utils/dbErrorHelper.js';

const productoModel = new Producto(pool);
const categoriaModel = new Categoria(pool);

/**
 * Lista todos los productos junto con las categorías activas para los formularios.
 *
 * Ruta: `GET /productos` · Respuesta: `200 OK` (vista `productos/index`).
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} next - Manejador de errores.
 * @returns {Promise<void>}
 */
export async function listarProductos(req, res, next) {
  try {
    const [productos, categorias] = await Promise.all([
      productoModel.listar(),
      categoriaModel.listarActivas(),
    ]);
    res.render('productos/index', { title: 'Productos', productos, categorias });
  } catch (error) {
    next(error);
  }
}

/**
 * Registra un nuevo producto en el catálogo.
 *
 * Ruta: `POST /productos` · Respuesta: `302 Found` hacia `/productos`.
 *
 * @param {import('express').Request} req - Petición HTTP con datos del producto.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function crearProducto(req, res) {
  const {
    sku = '',
    nombre = '',
    descripcion = '',
    precio_unitario: precioUnitario,
    stock_actual: stockActual,
    stock_minimo: stockMinimo,
    id_categoria: idCategoria,
    activo,
  } = req.body;

  if (!sku.trim() || !nombre.trim() || !idCategoria) {
    setFlash(req, 'danger', 'SKU, nombre y categoría son campos obligatorios.');
    return res.redirect('/productos');
  }

  try {
    await productoModel.crear({
      sku,
      nombre,
      descripcion,
      precioUnitario,
      stockActual,
      stockMinimo,
      idCategoria,
      activo: activo ? 1 : 0,
    });
    setFlash(req, 'success', 'Producto registrado correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo registrar el producto.'));
  }
  return res.redirect('/productos');
}

/**
 * Actualiza un producto existente del catálogo.
 *
 * Ruta: `POST /productos/:id/actualizar` · Respuesta: `302 Found` hacia `/productos`.
 *
 * @param {import('express').Request} req - Petición HTTP con parámetro `id` y campos editados.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function actualizarProducto(req, res) {
  const id = Number(req.params.id);
  const {
    sku = '',
    nombre = '',
    descripcion = '',
    precio_unitario: precioUnitario,
    stock_actual: stockActual,
    stock_minimo: stockMinimo,
    id_categoria: idCategoria,
    activo,
  } = req.body;

  if (!Number.isInteger(id) || id <= 0 || !sku.trim() || !nombre.trim() || !idCategoria) {
    setFlash(req, 'danger', 'Datos inválidos para actualizar el producto.');
    return res.redirect('/productos');
  }

  try {
    await productoModel.actualizar(id, {
      sku,
      nombre,
      descripcion,
      precioUnitario,
      stockActual,
      stockMinimo,
      idCategoria,
      activo: activo ? 1 : 0,
    });
    setFlash(req, 'success', 'Producto actualizado correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo actualizar el producto.'));
  }
  return res.redirect('/productos');
}

/**
 * Elimina un producto si no posee historial de movimientos.
 *
 * Ruta: `POST /productos/:id/eliminar` · Respuesta: `302 Found` hacia `/productos`.
 *
 * @param {import('express').Request} req - Petición HTTP con parámetro `id`.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {Promise<void>}
 */
export async function eliminarProducto(req, res) {
  const id = Number(req.params.id);
  try {
    await productoModel.eliminar(id);
    setFlash(req, 'success', 'Producto eliminado correctamente.');
  } catch (error) {
    setFlash(req, 'danger', traducirErrorBd(error, 'No se pudo eliminar el producto.'));
  }
  return res.redirect('/productos');
}
