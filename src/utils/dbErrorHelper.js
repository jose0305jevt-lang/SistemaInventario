/**
 * @file  src/utils/dbErrorHelper.js
 * @brief Traductor centralizado de errores de MariaDB y validaciones a mensajes flash.
 * @description Convierte códigos SQL nativos de MariaDB/MySQL (duplicados, llaves
 *              foráneas, restricciones CHECK) en mensajes claros para el usuario final.
 * @module utils/dbErrorHelper
 */

/* ─────────────────────────────────────────────────────────────
 * Mapa de códigos de error frecuentes de MariaDB / MySQL
 * ───────────────────────────────────────────────────────────── */
const DB_ERROR_MESSAGES = {
  ER_DUP_ENTRY: 'Ya existe un registro con ese valor único (nombre, SKU o correo).',
  ER_ROW_IS_REFERENCED_2: 'No se puede eliminar el registro porque está siendo utilizado en otros movimientos o productos.',
  ER_NO_REFERENCED_ROW_2: 'El registro relacionado seleccionado no existe o fue eliminado.',
  ER_CONSTRAINT_FAILED: 'Los datos no cumplen las reglas de validación de la base de datos (verifique cantidades y precios).',
  ER_DATA_TOO_LONG: 'Uno de los textos ingresados supera la longitud máxima permitida.',
};

/**
 * Traduce un error capturado en controladores a un mensaje legible para alertas flash.
 *
 * @param {Error & { code?: string, isBusinessError?: boolean }} error - Error lanzado por el modelo o MariaDB.
 * @param {string} [mensajePorDefecto] - Mensaje de respaldo cuando el código no está catalogado.
 * @returns {string} Mensaje amigable listo para mostrarse en la interfaz.
 */
export function traducirErrorBd(error, mensajePorDefecto = 'Ocurrió un error al procesar la operación.') {
  if (!error) {
    return mensajePorDefecto;
  }

  // Los errores de negocio lanzados deliberadamente por los modelos se muestran tal cual
  if (error.isBusinessError && error.message) {
    return error.message;
  }

  if (error.code && DB_ERROR_MESSAGES[error.code]) {
    return DB_ERROR_MESSAGES[error.code];
  }

  return error.message || mensajePorDefecto;
}

/**
 * Crea un error de regla de negocio marcado para mostrarse directamente al usuario.
 *
 * @param {string} mensaje - Descripción clara de la regla de negocio incumplida.
 * @returns {Error & { isBusinessError: boolean }} Instancia de Error etiquetada.
 */
export function crearErrorNegocio(mensaje) {
  const err = new Error(mensaje);
  err.isBusinessError = true;
  return err;
}
