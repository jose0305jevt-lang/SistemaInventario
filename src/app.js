/**
 * @file  src/app.js
 * @brief Configuración principal de la aplicación Express (MVC).
 * @description Configura el motor de vistas EJS, sesiones HTTP con secreto desde `.env`,
 *              archivos estáticos locales (Bootstrap 5, Bootstrap Icons y AdminLTE),
 *              enrutador central y manejo de errores 404/500.
 * @module app
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import './config/database.js';
import { attachLocals } from './middlewares/authMiddleware.js';
import routes from './routes/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const app = express();

/* ─────────────────────────────────────────────────────────────
 * 1. Motor de plantillas EJS y parsers de formularios
 * ───────────────────────────────────────────────────────────── */
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

/* ─────────────────────────────────────────────────────────────
 * 2. Sesiones HTTP (el secreto proviene exclusivamente de `.env`)
 * ───────────────────────────────────────────────────────────── */
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 8, // 8 horas de jornada laboral
    },
  })
);

/* ─────────────────────────────────────────────────────────────
 * 3. Archivos estáticos propios y librerías locales de node_modules
 * ───────────────────────────────────────────────────────────── */
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(projectRoot, 'node_modules/bootstrap/dist')));
app.use('/vendor/bootstrap-icons', express.static(path.join(projectRoot, 'node_modules/bootstrap-icons')));

/* ─────────────────────────────────────────────────────────────
 * 4. Variables locales para plantillas y enrutador central
 * ───────────────────────────────────────────────────────────── */
app.use(attachLocals);
app.use('/', routes);

/* ─────────────────────────────────────────────────────────────
 * 5. Manejadores finales de recurso no encontrado (404) y error (500)
 * ───────────────────────────────────────────────────────────── */

/**
 * Responde con estado 404 cuando ninguna ruta coincide con la petición.
 *
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @returns {void}
 */
app.use((req, res) => {
  res.status(404).send('Recurso no encontrado (404).');
});

/**
 * Manejador global de errores inesperados del servidor.
 *
 * @param {Error} err - Error propagado mediante `next(err)`.
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} _next - Firma requerida por Express.
 * @returns {void}
 */
app.use((err, req, res, _next) => {
  process.stderr.write(`Error interno: ${err.message}\n`);
  res.status(500).send('Error interno del servidor (500).');
});

export default app;
