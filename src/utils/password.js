/**
 * @file  src/utils/password.js
 * @brief Utilidades criptográficas para hash y verificación de contraseñas.
 * @description Utiliza `crypto.scryptSync` y `crypto.timingSafeEqual` nativos
 *              de Node.js con sal aleatoria por usuario para evitar ataques de
 *              temporización y dependencias externas compiladas.
 * @module utils/password
 */

import crypto from 'node:crypto';

/* ─────────────────────────────────────────────────────────────
 * Parámetros criptográficos para derivación de clave scrypt
 * ───────────────────────────────────────────────────────────── */
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

/**
 * Genera un hash seguro en formato `<salt_hex>:<hash_hex>` a partir de una contraseña.
 *
 * @param {string} plainPassword - Contraseña en texto plano ingresada por el usuario.
 * @returns {string} Cadena compuesta por la sal y el hash derivados en hexadecimal.
 * @throws {Error} Si la contraseña está vacía o no es una cadena válida.
 */
export function hashPassword(plainPassword) {
  if (typeof plainPassword !== 'string' || plainPassword.length === 0) {
    throw new Error('La contraseña no puede estar vacía.');
  }
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const derivedKey = crypto.scryptSync(plainPassword, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derivedKey}`;
}

/**
 * Verifica si una contraseña en texto plano coincide con el hash almacenado.
 *
 * Regla de seguridad: utiliza comparación en tiempo constante (`timingSafeEqual`)
 * para mitigar ataques de canal lateral por tiempo de respuesta.
 *
 * @param {string} plainPassword - Contraseña proporcionada en el inicio de sesión.
 * @param {string} storedHash - Hash almacenado en formato `<salt_hex>:<hash_hex>`.
 * @returns {boolean} `true` si la contraseña coincide; `false` en caso contrario.
 */
export function verifyPassword(plainPassword, storedHash) {
  if (typeof plainPassword !== 'string' || typeof storedHash !== 'string') {
    return false;
  }

  const partes = storedHash.split(':');
  if (partes.length !== 2) {
    return false;
  }

  const [salt, keyHex] = partes;
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(plainPassword, salt, KEY_LENGTH);

  if (keyBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}
