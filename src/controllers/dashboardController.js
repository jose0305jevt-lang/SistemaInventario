/**
 * @file  src/controllers/dashboardController.js
 * @brief Controlador de la portada pública (/) y del panel principal (/dashboard).
 * @description Capa Controlador (MVC): consulta métricas en vivo y resúmenes
 *              recientes desde los modelos para renderizar `home` y `dashboard`.
 * @module controllers/dashboardController
 */

import pool from '../config/database.js';
import { Categoria } from '../models/Categoria.js';
import { Producto } from '../models/Producto.js';
import { Movimiento } from '../models/Movimiento.js';

const categoriaModel = new Categoria(pool);
const productoModel = new Producto(pool);
const movimientoModel = new Movimiento(pool);

/**
 * Muestra la página principal pública con indicadores en vivo del inventario.
 *
 * Ruta: `GET /` · Respuesta: `200 OK` (vista `home`).
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} next - Manejador de errores.
 * @returns {Promise<void>}
 */
export async function mostrarPortada(req, res, next) {
  try {
    /* Consultas concurrentes de indicadores y actividad reciente para la portada */
    const [
      totalProductos,
      totalCategorias,
      totalMovimientos,
      stockBajo,
      valorInventario,
      ultimosMovimientos,
      alertasStock,
    ] = await Promise.all([
      productoModel.contar(),
      categoriaModel.contar(),
      movimientoModel.contar(),
      productoModel.contarStockBajo(),
      productoModel.valorTotalInventario(),
      movimientoModel.listarRecientes(5),
      productoModel.listarStockBajo(4),
    ]);

    res.render('home', {
      title: 'Inicio',
      stats: {
        totalProductos,
        totalCategorias,
        totalMovimientos,
        stockBajo,
        valorInventario,
      },
      ultimosMovimientos,
      alertasStock,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Muestra el dashboard administrativo con KPIs, alertas de stock bajo y últimos movimientos.
 *
 * Ruta: `GET /dashboard` (protegida) · Respuesta: `200 OK` (vista `dashboard`).
 *
 * @param {import('express').Request} req - Petición HTTP autenticada.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} next - Manejador de errores.
 * @returns {Promise<void>}
 */
export async function mostrarDashboard(req, res, next) {
  try {
    const [
      totalProductos,
      totalCategorias,
      totalMovimientos,
      stockBajo,
      valorInventario,
      alertasStock,
      ultimosMovimientos,
    ] = await Promise.all([
      productoModel.contar(),
      categoriaModel.contar(),
      movimientoModel.contar(),
      productoModel.contarStockBajo(),
      productoModel.valorTotalInventario(),
      productoModel.listarStockBajo(8),
      movimientoModel.listarRecientes(8),
    ]);

    res.render('dashboard', {
      title: 'Dashboard',
      stats: {
        totalProductos,
        totalCategorias,
        totalMovimientos,
        stockBajo,
        valorInventario,
      },
      alertasStock,
      ultimosMovimientos,
    });
  } catch (error) {
    next(error);
  }
}
