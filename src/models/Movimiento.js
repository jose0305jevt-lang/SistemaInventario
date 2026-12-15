/**
 * @file  src/models/Movimiento.js
 * @brief Modelo transaccional de entradas y salidas de inventario.
 * @description Capa Modelo (MVC) sin BaseModel: cada método define su propia
 *              consulta SQL y las operaciones de registro/eliminación se ejecutan
 *              dentro de transacciones MariaDB (`BEGIN / COMMIT / ROLLBACK`) para
 *              mantener sincronizado `producto.stock_actual`.
 * @module models/Movimiento
 */

import { crearErrorNegocio } from '../utils/dbErrorHelper.js';

export class Movimiento {
  /**
   * Inicializa el modelo de movimientos con el pool de conexiones inyectado.
   *
   * @param {import('mysql2/promise').Pool} db - Pool de conexiones MariaDB.
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Lista el historial completo de movimientos con datos del producto y usuario.
   *
   * @returns {Promise<Array<Object>>} Movimientos ordenados del más reciente al más antiguo.
   */
  async listar() {
    /* Consulta propia con doble INNER JOIN para mostrar SKU, producto y responsable */
    const sql = `
      SELECT m.id_movimiento,
             m.tipo,
             m.cantidad,
             m.motivo,
             m.fecha_movimiento,
             m.id_producto,
             m.id_usuario,
             p.sku AS producto_sku,
             p.nombre AS producto_nombre,
             u.nombre AS usuario_nombre
      FROM movimiento m
      INNER JOIN producto p ON p.id_producto = m.id_producto
      INNER JOIN usuario u  ON u.id_usuario  = m.id_usuario
      ORDER BY m.fecha_movimiento DESC, m.id_movimiento DESC`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Obtiene los movimientos más recientes para la tabla resumen del dashboard.
   *
   * @param {number} [limite=8] - Cantidad máxima de registros a retornar.
   * @returns {Promise<Array<Object>>} Últimos movimientos registrados.
   */
  async listarRecientes(limite = 8) {
    const limiteSeguro = Math.max(1, Math.min(50, Number(limite) || 8));
    const sql = `
      SELECT m.id_movimiento,
             m.tipo,
             m.cantidad,
             m.motivo,
             m.fecha_movimiento,
             p.sku AS producto_sku,
             p.nombre AS producto_nombre,
             u.nombre AS usuario_nombre
      FROM movimiento m
      INNER JOIN producto p ON p.id_producto = m.id_producto
      INNER JOIN usuario u  ON u.id_usuario  = m.id_usuario
      ORDER BY m.fecha_movimiento DESC, m.id_movimiento DESC
      LIMIT ${limiteSeguro}`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Busca un movimiento puntual por su identificador.
   *
   * @param {number} id - Identificador del movimiento.
   * @returns {Promise<Object|null>} Movimiento encontrado o `null`.
   */
  async buscarPorId(id) {
    const sql = `
      SELECT id_movimiento, tipo, cantidad, motivo, fecha_movimiento, id_producto, id_usuario
      FROM movimiento
      WHERE id_movimiento = ?`;
    const [rows] = await this.db.execute(sql, [id]);
    return rows[0] ?? null;
  }

  /**
   * Registra una entrada o salida de inventario y actualiza atómicamente el stock del producto.
   *
   * Regla de negocio: si el tipo es `'salida'`, el stock disponible debe ser mayor o igual
   * a la cantidad solicitada. Se bloquea la fila del producto (`FOR UPDATE`) dentro de la
   * transacción para evitar condiciones de carrera.
   *
   * @param {Object} datos - Datos validados del movimiento.
   * @param {'entrada'|'salida'} datos.tipo - Sentido del movimiento.
   * @param {number} datos.cantidad - Cantidad entera positiva de unidades.
   * @param {string} datos.motivo - Justificación operativa del movimiento.
   * @param {number} datos.idProducto - Identificador del producto afectado.
   * @param {number} datos.idUsuario - Identificador del usuario que registra.
   * @returns {Promise<{idMovimiento: number, nuevoStock: number}>} Resultado de la transacción.
   * @throws {Error} Si la cantidad es inválida, el producto no existe o no hay stock suficiente.
   */
  async registrar({ tipo, cantidad, motivo, idProducto, idUsuario }) {
    const cant = Number(cantidad);
    if (!['entrada', 'salida'].includes(tipo)) {
      throw crearErrorNegocio('El tipo de movimiento debe ser "entrada" o "salida".');
    }
    if (!Number.isInteger(cant) || cant <= 0) {
      throw crearErrorNegocio('La cantidad debe ser un número entero mayor que cero.');
    }
    if (!motivo || !motivo.trim()) {
      throw crearErrorNegocio('Debe indicar un motivo para el movimiento.');
    }

    /* ─────────────────────────────────────────────────────────────
     * Transacción atómica: bloquea producto, valida stock, actualiza existencia
     * e inserta el registro de movimiento. Si algo falla se ejecuta ROLLBACK.
     * ───────────────────────────────────────────────────────────── */
    const conn = await this.db.getConnection();
    try {
      await conn.beginTransaction();

      const [productos] = await conn.execute(
        `SELECT id_producto, nombre, stock_actual
         FROM producto
         WHERE id_producto = ?
         FOR UPDATE`,
        [Number(idProducto)]
      );

      const producto = productos[0];
      if (!producto) {
        throw crearErrorNegocio('El producto seleccionado no existe.');
      }

      const nuevoStock = tipo === 'entrada'
        ? Number(producto.stock_actual) + cant
        : Number(producto.stock_actual) - cant;

      if (nuevoStock < 0) {
        throw crearErrorNegocio(
          `Stock insuficiente para "${producto.nombre}". Disponible: ${producto.stock_actual}, solicitado: ${cant}.`
        );
      }

      await conn.execute(
        `UPDATE producto
         SET stock_actual = ?
         WHERE id_producto = ?`,
        [nuevoStock, producto.id_producto]
      );

      const [insertResult] = await conn.execute(
        `INSERT INTO movimiento (tipo, cantidad, motivo, id_producto, id_usuario)
         VALUES (?, ?, ?, ?, ?)`,
        [tipo, cant, motivo.trim(), producto.id_producto, Number(idUsuario)]
      );

      await conn.commit();
      return { idMovimiento: insertResult.insertId, nuevoStock };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * Elimina un movimiento y revierte su efecto sobre el stock del producto de forma atómica.
   *
   * Regla de negocio: al revertir una `'entrada'`, se valida que el stock resultante
   * no quede negativo.
   *
   * @param {number} id - Identificador del movimiento a eliminar.
   * @returns {Promise<boolean>} `true` si el movimiento fue revertido y eliminado.
   * @throws {Error} Si revertir la entrada dejara el stock del producto en negativo.
   */
  async eliminar(id) {
    /* ─────────────────────────────────────────────────────────────
     * Transacción de reversión: restaura el stock antes de borrar el movimiento
     * ───────────────────────────────────────────────────────────── */
    const conn = await this.db.getConnection();
    try {
      await conn.beginTransaction();

      const [movs] = await conn.execute(
        `SELECT id_movimiento, tipo, cantidad, id_producto
         FROM movimiento
         WHERE id_movimiento = ?
         FOR UPDATE`,
        [Number(id)]
      );

      const mov = movs[0];
      if (!mov) {
        await conn.rollback();
        return false;
      }

      const [productos] = await conn.execute(
        `SELECT id_producto, nombre, stock_actual
         FROM producto
         WHERE id_producto = ?
         FOR UPDATE`,
        [mov.id_producto]
      );

      const producto = productos[0];
      const stockRevertido = mov.tipo === 'entrada'
        ? Number(producto.stock_actual) - Number(mov.cantidad)
        : Number(producto.stock_actual) + Number(mov.cantidad);

      if (stockRevertido < 0) {
        throw crearErrorNegocio(
          `No se puede eliminar esta entrada porque dejaría a "${producto.nombre}" con stock negativo.`
        );
      }

      await conn.execute(
        `UPDATE producto
         SET stock_actual = ?
         WHERE id_producto = ?`,
        [stockRevertido, mov.id_producto]
      );

      await conn.execute(
        `DELETE FROM movimiento
         WHERE id_movimiento = ?`,
        [mov.id_movimiento]
      );

      await conn.commit();
      return true;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * Cuenta el total de movimientos registrados en el historial.
   *
   * @returns {Promise<number>} Cantidad total de movimientos.
   */
  async contar() {
    const sql = `SELECT COUNT(*) AS total FROM movimiento`;
    const [rows] = await this.db.execute(sql);
    return Number(rows[0].total);
  }
}
