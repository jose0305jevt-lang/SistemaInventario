/**
 * @file  src/config/database.js
 * @brief Configuración central y pool de conexiones hacia MariaDB.
 * @description Valida estrictamente las variables de entorno definidas en `.env`
 *              antes de inicializar el pool `mysql2/promise`. Prohibido usar
 *              credenciales o valores por defecto en el código fuente.
 * @module config/database
 */

import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config();

/* ─────────────────────────────────────────────────────────────
 * Validación estricta de variables de entorno obligatorias
 * Se verifica presencia con `=== undefined` para permitir contraseñas vacías
 * válidas en instalaciones locales de XAMPP/MariaDB sin omitir la clave.
 * ───────────────────────────────────────────────────────────── */
const REQUIRED_ENV_VARS = [
  'DB_HOST',
  'DB_PORT',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
  'PORT',
  'SESSION_SECRET',
];

/**
 * Comprueba que todas las variables de entorno requeridas estén declaradas.
 *
 * @returns {void}
 * @throws {Error} Si falta alguna variable obligatoria en `.env`.
 */
export function validarConfiguracionEntorno() {
  const faltantes = REQUIRED_ENV_VARS.filter((clave) => process.env[clave] === undefined);
  if (faltantes.length > 0) {
    throw new Error(
      `Variables de entorno faltantes en .env: ${faltantes.join(', ')}. ` +
      'Copie .env.example a .env y complete todos los campos.'
    );
  }

  // El puerto y el secreto de sesión deben tener valores no vacíos
  if (!process.env.SESSION_SECRET.trim()) {
    throw new Error('SESSION_SECRET no puede estar vacío en .env.');
  }

  const puertoBd = Number(process.env.DB_PORT);
  if (!Number.isInteger(puertoBd) || puertoBd <= 0) {
    throw new Error('DB_PORT debe ser un número entero positivo.');
  }
}

validarConfiguracionEntorno();

/* ─────────────────────────────────────────────────────────────
 * Pool de conexiones MariaDB (mysql2/promise)
 * Se inyecta en el constructor de cada clase modelo.
 * ───────────────────────────────────────────────────────────── */
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
});

/**
 * Verifica la conectividad activa con MariaDB mediante una consulta ligera.
 *
 * @returns {Promise<void>} Resuelve si MariaDB responde correctamente.
 * @throws {Error} Si la base de datos no está disponible o las credenciales fallan.
 */
export async function verificarConexionBd() {
  const conexion = await pool.getConnection();
  try {
    await conexion.ping();
  } finally {
    conexion.release();
  }
}

export default pool;
