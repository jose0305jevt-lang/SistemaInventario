/**
 * @file  src/models/Categoria.js
 * @brief Modelo de categorías de productos con consultas SQL independientes.
 * @description Capa Modelo (MVC) sin BaseModel: recibe el pool/conexión en el
 *              constructor y cada método define su propia sentencia SQL parametrizada.
 * @module models/Categoria
 */

export class Categoria {
  /**
   * Inicializa el modelo de categorías con la conexión inyectada.
   *
   * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} db - Pool o conexión MariaDB.
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Lista todas las categorías con el conteo de productos asociados.
   *
   * @returns {Promise<Array<Object>>} Categorías ordenadas alfabéticamente por nombre.
   */
  async listar() {
    /* Consulta propia con LEFT JOIN para informar cuántos productos tiene cada categoría */
    const sql = `
      SELECT c.id_categoria,
             c.nombre,
             c.descripcion,
             c.activo,
             COUNT(p.id_producto) AS total_productos
      FROM categoria c
      LEFT JOIN producto p ON p.id_categoria = c.id_categoria
      GROUP BY c.id_categoria, c.nombre, c.descripcion, c.activo
      ORDER BY c.nombre ASC`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Obtiene únicamente las categorías activas para poblar selectores en formularios.
   *
   * @returns {Promise<Array<{id_categoria: number, nombre: string}>>} Categorías activas.
   */
  async listarActivas() {
    const sql = `
      SELECT id_categoria, nombre
      FROM categoria
      WHERE activo = 1
      ORDER BY nombre ASC`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Busca una categoría específica por su llave primaria.
   *
   * @param {number} id - Identificador de la categoría.
   * @returns {Promise<Object|null>} Registro encontrado o `null` si no existe.
   */
  async buscarPorId(id) {
    const sql = `
      SELECT id_categoria, nombre, descripcion, activo
      FROM categoria
      WHERE id_categoria = ?`;
    const [rows] = await this.db.execute(sql, [id]);
    return rows[0] ?? null;
  }

  /**
   * Crea una nueva categoría en el catálogo.
   *
   * @param {Object} datos - Datos de la categoría.
   * @param {string} datos.nombre - Nombre único de la categoría.
   * @param {string} [datos.descripcion=''] - Descripción breve.
   * @param {number} [datos.activo=1] - Estado activo (`1`) o inactivo (`0`).
   * @returns {Promise<number>} Identificador autogenerado de la categoría creada.
   * @throws {Error} Si el nombre ya existe o falla una restricción SQL.
   */
  async crear({ nombre, descripcion = '', activo = 1 }) {
    const sql = `
      INSERT INTO categoria (nombre, descripcion, activo)
      VALUES (?, ?, ?)`;
    const [result] = await this.db.execute(sql, [nombre.trim(), descripcion.trim(), Number(activo) ? 1 : 0]);
    return result.insertId;
  }

  /**
   * Actualiza los datos de una categoría existente.
   *
   * @param {number} id - Identificador de la categoría a modificar.
   * @param {Object} datos - Nuevos valores.
   * @param {string} datos.nombre - Nombre único actualizado.
   * @param {string} [datos.descripcion=''] - Descripción actualizada.
   * @param {number} [datos.activo=1] - Estado (`1` o `0`).
   * @returns {Promise<boolean>} `true` si se actualizó al menos una fila.
   * @throws {Error} Si el nuevo nombre colisiona con otra categoría.
   */
  async actualizar(id, { nombre, descripcion = '', activo = 1 }) {
    const sql = `
      UPDATE categoria
      SET nombre = ?, descripcion = ?, activo = ?
      WHERE id_categoria = ?`;
    const [result] = await this.db.execute(sql, [nombre.trim(), descripcion.trim(), Number(activo) ? 1 : 0, id]);
    return result.affectedRows > 0;
  }

  /**
   * Elimina una categoría por su identificador.
   *
   * Regla de integridad: MariaDB rechazará la eliminación si existen productos
   * vinculados (`ON DELETE RESTRICT`).
   *
   * @param {number} id - Identificador de la categoría.
   * @returns {Promise<boolean>} `true` si la categoría fue eliminada.
   * @throws {Error} Si la categoría tiene productos asociados.
   */
  async eliminar(id) {
    const sql = `
      DELETE FROM categoria
      WHERE id_categoria = ?`;
    const [result] = await this.db.execute(sql, [id]);
    return result.affectedRows > 0;
  }

  /**
   * Cuenta el total de categorías registradas.
   *
   * @returns {Promise<number>} Número total de categorías.
   */
  async contar() {
    const sql = `SELECT COUNT(*) AS total FROM categoria`;
    const [rows] = await this.db.execute(sql);
    return Number(rows[0].total);
  }
}
