/**
 * @file  src/routes/index.js
 * @brief Enrutador central de la aplicación MVC.
 * @description Agrupa las rutas públicas y las rutas protegidas por `requireAuth`,
 *              conectando cada endpoint con su controlador correspondiente.
 * @module routes/index
 */

import { Router } from 'express';
import { requireAuth, redirectIfAuthenticated } from '../middlewares/authMiddleware.js';
import { mostrarLogin, iniciarSesion, cerrarSesion } from '../controllers/authController.js';
import { mostrarPortada, mostrarDashboard } from '../controllers/dashboardController.js';
import {
  listarCategorias,
  crearCategoria,
  actualizarCategoria,
  eliminarCategoria,
} from '../controllers/categoriaController.js';
import {
  listarProductos,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
} from '../controllers/productoController.js';
import {
  listarMovimientos,
  registrarMovimiento,
  eliminarMovimiento,
} from '../controllers/movimientoController.js';
import {
  listarUsuarios,
  crearUsuario,
  actualizarUsuario,
  eliminarUsuario,
} from '../controllers/usuarioController.js';

const router = Router();

/* ─────────────────────────────────────────────────────────────
 * 1. Rutas públicas (portada y autenticación)
 * No requieren sesión activa; `/login` redirige a `/dashboard` si ya inició sesión.
 * ───────────────────────────────────────────────────────────── */
router.get('/', mostrarPortada);
router.get('/login', redirectIfAuthenticated, mostrarLogin);
router.post('/login', redirectIfAuthenticated, iniciarSesion);
router.post('/logout', requireAuth, cerrarSesion);

/* ─────────────────────────────────────────────────────────────
 * 2. Dashboard administrativo (requiere sesión activa)
 * ───────────────────────────────────────────────────────────── */
router.get('/dashboard', requireAuth, mostrarDashboard);

/* ─────────────────────────────────────────────────────────────
 * 3. Módulo de Categorías (CRUD protegido)
 * ───────────────────────────────────────────────────────────── */
router.get('/categorias', requireAuth, listarCategorias);
router.post('/categorias', requireAuth, crearCategoria);
router.post('/categorias/:id/actualizar', requireAuth, actualizarCategoria);
router.post('/categorias/:id/eliminar', requireAuth, eliminarCategoria);

/* ─────────────────────────────────────────────────────────────
 * 4. Módulo de Productos (CRUD protegido)
 * ───────────────────────────────────────────────────────────── */
router.get('/productos', requireAuth, listarProductos);
router.post('/productos', requireAuth, crearProducto);
router.post('/productos/:id/actualizar', requireAuth, actualizarProducto);
router.post('/productos/:id/eliminar', requireAuth, eliminarProducto);

/* ─────────────────────────────────────────────────────────────
 * 5. Módulo de Movimientos de Stock (transaccional, protegido)
 * ───────────────────────────────────────────────────────────── */
router.get('/movimientos', requireAuth, listarMovimientos);
router.post('/movimientos', requireAuth, registrarMovimiento);
router.post('/movimientos/:id/eliminar', requireAuth, eliminarMovimiento);

/* ─────────────────────────────────────────────────────────────
 * 6. Módulo de Usuarios (CRUD protegido)
 * ───────────────────────────────────────────────────────────── */
router.get('/usuarios', requireAuth, listarUsuarios);
router.post('/usuarios', requireAuth, crearUsuario);
router.post('/usuarios/:id/actualizar', requireAuth, actualizarUsuario);
router.post('/usuarios/:id/eliminar', requireAuth, eliminarUsuario);

export default router;
