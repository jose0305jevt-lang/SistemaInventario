/**
 * @file  src/server.js
 * @brief Punto de entrada que inicia el servidor HTTP tras validar MariaDB.
 * @description Comprueba la conexión activa con MariaDB antes de abrir el puerto
 *              definido en `process.env.PORT` para fallar rápido ante configuraciones inválidas.
 * @module server
 */

import app from './app.js';
import { verificarConexionBd } from './config/database.js';

/**
 * Arranca el servidor Express verificando primero la conectividad a MariaDB.
 *
 * @returns {Promise<void>}
 */
async function iniciarServidor() {
  const puerto = Number(process.env.PORT);
  await verificarConexionBd();

  app.listen(puerto, () => {
    process.stdout.write(`Servidor de Inventario MVC escuchando en http://localhost:${puerto}\n`);
  });
}

iniciarServidor().catch((error) => {
  process.stderr.write(`No se pudo iniciar el servidor: ${error.message}\n`);
  process.exit(1);
});
