/**
 * @file  src/models/Producto.js
 * @brief Modelo de productos del inventario con consultas SQL independientes.
 * @description Capa Modelo (MVC) sin BaseModel: consulta existencias, alertas
 *              de stock mínimo, valoración de inventario y CRUD completo.
 * @module models/Producto
 */

export class Producto {
  /**
   * Inicializa el modelo de productos con la conexión inyectada.
   *
   * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} db - Pool o conexión MariaDB.
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Lista todos los productos junto con el nombre de su categoría.
   *
   * @returns {Promise<Array<Object>>} Productos ordenados por nombre.
   */
  async listar() {
    /* Consulta propia con INNER JOIN a categoria para mostrar la clasificación en tabla */
    const sql = `
      SELECT p.id_producto,
             p.sku,
             p.nombre,
             p.descripcion,
             p.precio_unitario,
             p.stock_actual,
             p.stock_minimo,
             p.activo,
             p.id_categoria,
             c.nombre AS categoria_nombre
      FROM producto p
      INNER JOIN categoria c ON c.id_categoria = p.id_categoria
      ORDER BY p.nombre ASC`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Lista los productos activos para el selector del formulario de movimientos.
   *
   * @returns {Promise<Array<Object>>} Productos activos con SKU y stock disponible.
   */
  async listarActivos() {
    const sql = `
      SELECT id_producto, sku, nombre, stock_actual
      FROM producto
      WHERE activo = 1
      ORDER BY nombre ASC`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Lista productos activos cuyo stock actual es menor o igual al stock mínimo.
   *
   * @param {number} [limite=8] - Máximo de alertas a devolver en el dashboard.
   * @returns {Promise<Array<Object>>} Productos en estado de reposición urgente.
   */
  async listarStockBajo(limite = 8) {
    const limiteSeguro = Math.max(1, Math.min(50, Number(limite) || 8));
    /* MariaDB admite enteros validados en LIMIT; se interpola el entero sanitizado para compatibilidad con prepared statements */
    const sql = `
      SELECT p.id_producto,
             p.sku,
             p.nombre,
             p.stock_actual,
             p.stock_minimo,
             c.nombre AS categoria_nombre
      FROM producto p
      INNER JOIN categoria c ON c.id_categoria = p.id_categoria
      WHERE p.activo = 1 AND p.stock_actual <= p.stock_minimo
      ORDER BY (p.stock_actual - p.stock_minimo) ASC, p.nombre ASC
      LIMIT ${limiteSeguro}`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Busca un producto por su identificador.
   *
   * @param {number} id - Identificador del producto.
   * @returns {Promise<Object|null>} Producto encontrado o `null`.
   */
  async buscarPorId(id) {
    const sql = `
      SELECT id_producto, sku, nombre, descripcion, precio_unitario,
             stock_actual, stock_minimo, activo, id_categoria
      FROM producto
      WHERE id_producto = ?`;
    const [rows] = await this.db.execute(sql, [id]);
    return rows[0] ?? null;
  }

  /**
   * Inserta un nuevo producto en el inventario.
   *
   * @param {Object} datos - Datos del producto.
   * @param {string} datos.sku - Código único de inventario.
   * @param {string} datos.nombre - Nombre comercial del producto.
   * @param {string} [datos.descripcion=''] - Detalle técnico o descripción.
   * @param {number} datos.precioUnitario - Precio unitario (>= 0).
   * @param {number} [datos.stockActual=0] - Existencia inicial (>= 0).
   * @param {number} [datos.stockMinimo=5] - Umbral de alerta de reposición (>= 0).
   * @param {number} [datos.activo=1] - Estado (`1` o `0`).
   * @param {number} datos.idCategoria - Identificador de categoría existente.
   * @returns {Promise<number>} Identificador del producto creado.
   * @throws {Error} Si el SKU está duplicado o la categoría no existe.
   */
  async crear({
    sku,
    nombre,
    descripcion = '',
    precioUnitario,
    stockActual = 0,
    stockMinimo = 5,
    activo = 1,
    idCategoria,
  }) {
    const sql = `
      INSERT INTO producto (
        sku, nombre, descripcion, precio_unitario,
        stock_actual, stock_minimo, activo, id_categoria
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    const [result] = await this.db.execute(sql, [
      sku.trim().toUpperCase(),
      nombre.trim(),
      descripcion.trim(),
      Number(precioUnitario),
      Number(stockActual),
      Number(stockMinimo),
      Number(activo) ? 1 : 0,
      Number(idCategoria),
    ]);
    return result.insertId;
  }

  /**
   * Actualiza los atributos editables de un producto existente.
   *
   * @param {number} id - Identificador del producto.
   * @param {Object} datos - Valores actualizados del producto.
   * @returns {Promise<boolean>} `true` si el producto fue modificado.
   * @throws {Error} Si el SKU colisiona o se incumple una restricción CHECK/FK.
   */
  async actualizar(id, {
    sku,
    nombre,
    descripcion = '',
    precioUnitario,
    stockActual,
    stockMinimo,
    activo = 1,
    idCategoria,
  }) {
    const sql = `
      UPDATE producto
      SET sku = ?,
          nombre = ?,
          descripcion = ?,
          precio_unitario = ?,
          stock_actual = ?,
          stock_minimo = ?,
          activo = ?,
          id_categoria = ?
      WHERE id_producto = ?`;
    const [result] = await this.db.execute(sql, [
      sku.trim().toUpperCase(),
      nombre.trim(),
      descripcion.trim(),
      Number(precioUnitario),
      Number(stockActual),
      Number(stockMinimo),
      Number(activo) ? 1 : 0,
      Number(idCategoria),
      id,
    ]);
    return result.affectedRows > 0;
  }

  /**
   * Elimina un producto por su identificador.
   *
   * Regla de integridad: MariaDB impide eliminar productos con movimientos registrados.
   *
   * @param {number} id - Identificador del producto.
   * @returns {Promise<boolean>} `true` si se eliminó el registro.
   * @throws {Error} Si existen movimientos asociados.
   */
  async eliminar(id) {
    const sql = `
      DELETE FROM producto
      WHERE id_producto = ?`;
    const [result] = await this.db.execute(sql, [id]);
    return result.affectedRows > 0;
  }

  /**
   * Cuenta el total de productos registrados.
   *
   * @returns {Promise<number>} Total de productos.
   */
  async contar() {
    const sql = `SELECT COUNT(*) AS total FROM producto`;
    const [rows] = await this.db.execute(sql);
    return Number(rows[0].total);
  }

  /**
   * Cuenta cuántos productos activos se encuentran en stock bajo o agotado.
   *
   * @returns {Promise<number>} Total de productos con `stock_actual <= stock_minimo`.
   */
  async contarStockBajo() {
    const sql = `
      SELECT COUNT(*) AS total
      FROM producto
      WHERE activo = 1 AND stock_actual <= stock_minimo`;
    const [rows] = await this.db.execute(sql);
    return Number(rows[0].total);
  }

  /**
   * Calcula el valor monetario total de las existencias activas (`SUM(precio_unitario * stock_actual)`).
   *
   * @returns {Promise<number>} Valor total del inventario en formato numérico.
   */
  async valorTotalInventario() {
    const sql = `
      SELECT COALESCE(SUM(precio_unitario * stock_actual), 0) AS valor_total
      FROM producto
      WHERE activo = 1`;
    const [rows] = await this.db.execute(sql);
    return Number(rows[0].valor_total);
  }
}
