/**
 * @file  src/scripts/verifyModels.js
 * @brief Script de verificación automatizada de la capa Modelo contra MariaDB real.
 * @description Instancia cada clase modelo (`Categoria`, `Usuario`, `Producto`, `Movimiento`)
 *              y ejecuta pruebas de lectura y escritura asegurando que la base de datos
 *              quede limpia mediante `ROLLBACK` o reversión atómica.
 * @module scripts/verifyModels
 */

import pool, { verificarConexionBd } from '../config/database.js';
import { Categoria } from '../models/Categoria.js';
import { Usuario } from '../models/Usuario.js';
import { Producto } from '../models/Producto.js';
import { Movimiento } from '../models/Movimiento.js';
import { hashPassword } from '../utils/password.js';

/**
 * Ejecuta pruebas de lectura y escritura (con `ROLLBACK`) sobre un modelo de catálogo.
 *
 * @param {string} nombre - Nombre del modelo bajo prueba.
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<void>} pruebaFn - Función de prueba.
 * @returns {Promise<void>}
 */
async function ejecutarConRollback(nombre, pruebaFn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await pruebaFn(conn);
    await conn.rollback();
    process.stdout.write(`[OK] Modelo ${nombre}: lectura y escritura verificadas (ROLLBACK aplicado)\n`);
  } catch (error) {
    await conn.rollback();
    throw new Error(`Fallo en modelo ${nombre}: ${error.message}`);
  } finally {
    conn.release();
  }
}

/**
 * Punto de entrada principal del verificador de modelos.
 *
 * @returns {Promise<void>}
 */
async function main() {
  await verificarConexionBd();

  /* ── 1. Verificación de Categoria ──────────────────────────── */
  await ejecutarConRollback('Categoria', async (conn) => {
    const model = new Categoria(conn);
    const total = await model.contar();
    if (total < 20) throw new Error(`Se esperaban >= 20 categorías, encontradas: ${total}`);

    const idCreado = await model.crear({ nombre: 'CAT_TEST_TMP', descripcion: 'Prueba temporal', activo: 1 });
    const encontrada = await model.buscarPorId(idCreado);
    if (!encontrada || encontrada.nombre !== 'CAT_TEST_TMP') {
      throw new Error('No se recuperó la categoría recién creada.');
    }
    await model.actualizar(idCreado, { nombre: 'CAT_TEST_UPD', descripcion: 'Actualizada', activo: 1 });
    await model.eliminar(idCreado);
  });

  /* ── 2. Verificación de Usuario ────────────────────────────── */
  await ejecutarConRollback('Usuario', async (conn) => {
    const model = new Usuario(conn);
    const total = await model.contar();
    if (total < 20) throw new Error(`Se esperaban >= 20 usuarios, encontrados: ${total}`);

    const idCreado = await model.crear({
      nombre: 'Usuario Prueba',
      email: 'test.verify@inventario.local',
      passwordHash: hashPassword('claveTemporal123'),
      activo: 1,
    });
    const encontrado = await model.buscarPorEmail('test.verify@inventario.local');
    if (!encontrado || encontrado.id_usuario !== idCreado) {
      throw new Error('No se recuperó el usuario por correo.');
    }
    await model.eliminar(idCreado);
  });

  /* ── 3. Verificación de Producto ───────────────────────────── */
  await ejecutarConRollback('Producto', async (conn) => {
    const model = new Producto(conn);
    const total = await model.contar();
    if (total < 20) throw new Error(`Se esperaban >= 20 productos, encontrados: ${total}`);

    const idCreado = await model.crear({
      sku: 'TMP-9999',
      nombre: 'Producto Prueba',
      descripcion: 'Registro temporal de verificación',
      precioUnitario: 15.5,
      stockActual: 10,
      stockMinimo: 2,
      activo: 1,
      idCategoria: 1,
    });
    const encontrado = await model.buscarPorId(idCreado);
    if (!encontrado || encontrado.sku !== 'TMP-9999') {
      throw new Error('No se recuperó el producto recién creado.');
    }
    await model.eliminar(idCreado);
  });

  /* ── 4. Verificación transaccional de Movimiento ───────────── */
  const movModel = new Movimiento(pool);
  const prodModel = new Producto(pool);
  const totalMovs = await movModel.contar();
  if (totalMovs < 20) throw new Error(`Se esperaban >= 20 movimientos, encontrados: ${totalMovs}`);

  const prodAntes = await prodModel.buscarPorId(1);
  const { idMovimiento, nuevoStock } = await movModel.registrar({
    tipo: 'entrada',
    cantidad: 2,
    motivo: 'Verificación automatizada de entrada',
    idProducto: 1,
    idUsuario: 1,
  });
  if (nuevoStock !== Number(prodAntes.stock_actual) + 2) {
    throw new Error('El stock no se incrementó correctamente tras registrar entrada.');
  }

  // Reversión atómica del movimiento de prueba para dejar la BD intacta
  await movModel.eliminar(idMovimiento);
  const prodDespues = await prodModel.buscarPorId(1);
  if (Number(prodDespues.stock_actual) !== Number(prodAntes.stock_actual)) {
    throw new Error('La reversión del movimiento no restauró el stock original.');
  }
  process.stdout.write('[OK] Modelo Movimiento: transacción de entrada y reversión verificadas\n');
}

main()
  .then(async () => {
    await pool.end();
    process.stdout.write('Todos los modelos fueron verificados correctamente.\n');
    process.exit(0);
  })
  .catch(async (error) => {
    process.stderr.write(`Error en verificación de modelos: ${error.message}\n`);
    await pool.end();
    process.exit(1);
  });
