/**
 * @file  src/models/Usuario.js
 * @brief Modelo de usuarios con consultas SQL independientes por método.
 * @description Capa Modelo (MVC) sin BaseModel: gestiona cuentas de acceso
 *              al panel administrativo almacenando contraseñas únicamente hasheadas.
 * @module models/Usuario
 */

export class Usuario {
  /**
   * Inicializa el modelo de usuarios con la conexión inyectada.
   *
   * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} db - Pool o conexión MariaDB.
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Lista todos los usuarios registrados sin exponer `password_hash`.
   *
   * @returns {Promise<Array<Object>>} Usuarios ordenados por nombre.
   */
  async listar() {
    const sql = `
      SELECT id_usuario, nombre, email, activo, creado_en
      FROM usuario
      ORDER BY nombre ASC`;
    const [rows] = await this.db.execute(sql);
    return rows;
  }

  /**
   * Busca un usuario por su identificador sin exponer el hash de contraseña.
   *
   * @param {number} id - Identificador del usuario.
   * @returns {Promise<Object|null>} Usuario encontrado o `null`.
   */
  async buscarPorId(id) {
    const sql = `
      SELECT id_usuario, nombre, email, activo, creado_en
      FROM usuario
      WHERE id_usuario = ?`;
    const [rows] = await this.db.execute(sql, [id]);
    return rows[0] ?? null;
  }

  /**
   * Busca un usuario por correo electrónico incluyendo `password_hash` para autenticación.
   *
   * @param {string} email - Correo electrónico normalizado.
   * @returns {Promise<Object|null>} Registro completo del usuario o `null`.
   */
  async buscarPorEmail(email) {
    const sql = `
      SELECT id_usuario, nombre, email, password_hash, activo, creado_en
      FROM usuario
      WHERE LOWER(email) = LOWER(?)`;
    const [rows] = await this.db.execute(sql, [email.trim()]);
    return rows[0] ?? null;
  }

  /**
   * Registra un nuevo usuario con su contraseña ya hasheada.
   *
   * @param {Object} datos - Datos del nuevo usuario.
   * @param {string} datos.nombre - Nombre completo.
   * @param {string} datos.email - Correo electrónico único.
   * @param {string} datos.passwordHash - Hash derivado con `hashPassword`.
   * @param {number} [datos.activo=1] - Estado activo (`1`) o inactivo (`0`).
   * @returns {Promise<number>} Identificador del usuario creado.
   * @throws {Error} Si el correo electrónico ya está registrado.
   */
  async crear({ nombre, email, passwordHash, activo = 1 }) {
    const sql = `
      INSERT INTO usuario (nombre, email, password_hash, activo)
      VALUES (?, ?, ?, ?)`;
    const [result] = await this.db.execute(sql, [
      nombre.trim(),
      email.trim().toLowerCase(),
      passwordHash,
      Number(activo) ? 1 : 0,
    ]);
    return result.insertId;
  }

  /**
   * Actualiza los datos de un usuario existente; solo reemplaza la contraseña si se suministra.
   *
   * @param {number} id - Identificador del usuario.
   * @param {Object} datos - Campos actualizados.
   * @param {string} datos.nombre - Nombre completo.
   * @param {string} datos.email - Correo electrónico único.
   * @param {number} [datos.activo=1] - Estado (`1` o `0`).
   * @param {string|null} [datos.passwordHash=null] - Nuevo hash si se cambia la contraseña.
   * @returns {Promise<boolean>} `true` si se actualizó el registro.
   * @throws {Error} Si el correo ya pertenece a otro usuario.
   */
  async actualizar(id, { nombre, email, activo = 1, passwordHash = null }) {
    if (passwordHash) {
      /* Consulta independiente cuando el administrador define una nueva contraseña */
      const sqlConClave = `
        UPDATE usuario
        SET nombre = ?, email = ?, activo = ?, password_hash = ?
        WHERE id_usuario = ?`;
      const [result] = await this.db.execute(sqlConClave, [
        nombre.trim(),
        email.trim().toLowerCase(),
        Number(activo) ? 1 : 0,
        passwordHash,
        id,
      ]);
      return result.affectedRows > 0;
    }

    /* Consulta independiente que conserva intacto el hash de contraseña actual */
    const sqlSinClave = `
      UPDATE usuario
      SET nombre = ?, email = ?, activo = ?
      WHERE id_usuario = ?`;
    const [result] = await this.db.execute(sqlSinClave, [
      nombre.trim(),
      email.trim().toLowerCase(),
      Number(activo) ? 1 : 0,
      id,
    ]);
    return result.affectedRows > 0;
  }

  /**
   * Elimina un usuario por su identificador.
   *
   * Regla de integridad: falla con `ER_ROW_IS_REFERENCED_2` si el usuario tiene movimientos.
   *
   * @param {number} id - Identificador del usuario.
   * @returns {Promise<boolean>} `true` si fue eliminado.
   * @throws {Error} Si existen movimientos registrados por este usuario.
   */
  async eliminar(id) {
    const sql = `
      DELETE FROM usuario
      WHERE id_usuario = ?`;
    const [result] = await this.db.execute(sql, [id]);
    return result.affectedRows > 0;
  }

  /**
   * Cuenta el total de usuarios registrados en el sistema.
   *
   * @returns {Promise<number>} Cantidad total de usuarios.
   */
  async contar() {
    const sql = `SELECT COUNT(*) AS total FROM usuario`;
    const [rows] = await this.db.execute(sql);
    return Number(rows[0].total);
  }
}
