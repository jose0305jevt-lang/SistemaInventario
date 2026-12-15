-- ============================================================================
-- Sistema: Sistema de Inventarios Simple (MVC)
-- Motor:   MariaDB / MySQL 10.4+ (InnoDB, utf8mb4)
-- Versión: 1.0
-- Descripción: Esquema relacional en Tercera Forma Normal (3FN) y datos semilla
--              consistentes (20 registros por tabla).
-- ============================================================================

-- ── 1. Creación y selección de la base de datos ─────────────────────────────
DROP DATABASE IF EXISTS db_inventario;
CREATE DATABASE db_inventario
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_inventario;

-- ── 2. Catálogos base (CATEGORIA y USUARIO) ─────────────────────────────────

-- Catálogo de categorías para clasificar los productos del inventario.
-- nombre es UNIQUE para evitar duplicidad de clasificaciones.
CREATE TABLE categoria (
  id_categoria INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(80)  NOT NULL UNIQUE,
  descripcion  VARCHAR(255) NOT NULL DEFAULT '',
  activo       TINYINT(1)   NOT NULL DEFAULT 1,
  CONSTRAINT chk_categoria_activo CHECK (activo IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Usuarios autorizados para acceder al panel administrativo y registrar movimientos.
-- password_hash almacena el formato "<salt_hex>:<scrypt_hex>" (nunca texto plano).
CREATE TABLE usuario (
  id_usuario    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  activo        TINYINT(1)   NOT NULL DEFAULT 1,
  creado_en     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_usuario_activo CHECK (activo IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 3. Entidades de inventario y transacciones (PRODUCTO y MOVIMIENTO) ──────

-- Productos inventariados.
-- FK a categoria con ON DELETE RESTRICT para impedir eliminar categorías en uso.
-- Los CHECK garantizan precios y existencias no negativas.
CREATE TABLE producto (
  id_producto     INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  sku             VARCHAR(40)   NOT NULL UNIQUE,
  nombre          VARCHAR(120)  NOT NULL,
  descripcion     VARCHAR(255)  NOT NULL DEFAULT '',
  precio_unitario DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  stock_actual    INT           NOT NULL DEFAULT 0,
  stock_minimo    INT           NOT NULL DEFAULT 5,
  activo          TINYINT(1)    NOT NULL DEFAULT 1,
  id_categoria    INT UNSIGNED  NOT NULL,
  CONSTRAINT chk_producto_precio CHECK (precio_unitario >= 0),
  CONSTRAINT chk_producto_stock  CHECK (stock_actual >= 0),
  CONSTRAINT chk_producto_minimo CHECK (stock_minimo >= 0),
  CONSTRAINT chk_producto_activo CHECK (activo IN (0, 1)),
  CONSTRAINT fk_producto_categoria
    FOREIGN KEY (id_categoria) REFERENCES categoria(id_categoria)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historial de entradas y salidas de inventario.
-- FK a producto y usuario con ON DELETE RESTRICT para preservar la trazabilidad histórica.
-- cantidad > 0 asegura que todo movimiento afecte efectivamente al stock.
CREATE TABLE movimiento (
  id_movimiento    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tipo             ENUM('entrada', 'salida') NOT NULL,
  cantidad         INT          NOT NULL,
  motivo           VARCHAR(255) NOT NULL,
  fecha_movimiento DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_producto      INT UNSIGNED NOT NULL,
  id_usuario       INT UNSIGNED NOT NULL,
  CONSTRAINT chk_movimiento_cantidad CHECK (cantidad > 0),
  CONSTRAINT fk_movimiento_producto
    FOREIGN KEY (id_producto) REFERENCES producto(id_producto)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,
  CONSTRAINT fk_movimiento_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Índices auxiliares para acelerar filtros y ordenamientos frecuentes en vistas.
CREATE INDEX idx_producto_categoria ON producto (id_categoria);
CREATE INDEX idx_movimiento_fecha   ON movimiento (fecha_movimiento DESC);
CREATE INDEX idx_movimiento_producto ON movimiento (id_producto);

-- ── 4. Datos semilla (20 registros coherentes por tabla) ────────────────────

-- 4.1 Categorías (20 registros)
-- Supuesto: inventario general de oficina, tecnología y suministros operativos.
INSERT INTO categoria (nombre, descripcion, activo) VALUES
('Computación',        'Equipos portátiles, de escritorio y estaciones de trabajo', 1),
('Periféricos',        'Teclados, ratones, cámaras web y accesorios de entrada',   1),
('Almacenamiento',     'Discos SSD, HDD externos y memorias flash USB',            1),
('Redes y Conectividad','Routers, switches, cables de red y puntos de acceso',     1),
('Impresión',          'Impresoras láser, multifuncionales y consumibles',         1),
('Papelería',          'Hojas, cuadernos, carpetas y material de escritorio',      1),
('Mobiliario',         'Sillas ergonómicas, escritorios y archivadores',           1),
('Energía y Respaldo', 'UPS, reguladores de voltaje y regletas protectoras',       1),
('Audio y Video',      'Auriculares, micrófonos, parlantes y proyectores',         1),
('Telefonía',          'Teléfonos IP, smartphones corporativos y soportes',        1),
('Seguridad Física',   'Cámaras CCTV, cerraduras inteligentes y sensores',         1),
('Limpieza',           'Insumos de aseo para equipos y áreas de trabajo',          1),
('Herramientas',       'Kits de mantenimiento técnico y destornilladores',         1),
('Cables y Adaptadores','Cables HDMI, DisplayPort, USB-C y conversores',           1),
('Iluminación',        'Lámparas LED de escritorio y luminarias de oficina',       1),
('Embalaje',           'Cajas de cartón, cinta adhesiva y plástico burbuja',       1),
('Etiquetado',         'Etiquetas térmicas, rotuladores y códigos de barras',      1),
('Cafetería',          'Insumos básicos de despensa para sala de personal',        1),
('Botiquín',           'Artículos de primeros auxilios y seguridad laboral',       1),
('Repuestos',          'Componentes de reemplazo para mantenimiento interno',      1);

-- 4.2 Usuarios (20 registros)
-- Supuesto: el usuario 1 es la cuenta administrativa por defecto (admin@inventario.local / admin);
-- los demás usuarios son operadores con contraseña de prueba "inventario123" (hasheada con scrypt).
INSERT INTO usuario (nombre, email, password_hash, activo) VALUES
('Administrador General', 'admin@inventario.local',   'a1b2c3d4e5f60718293a4b5c6d7e8f90:affc7c0c1f343d345765ae0b7d3da58b7920eb0c6c29f459cc2be924466efa4c15c103846331ff94dc77c4eef33c5e43aae54da97a14b023709f9d12f89ede59', 1),
('Ana Morales',           'ana.morales@inventario.local',   '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Carlos Mendoza',        'carlos.mendoza@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Lucía Fernández',       'lucia.fernandez@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Diego Rojas',           'diego.rojas@inventario.local',   '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Sofía Vargas',          'sofia.vargas@inventario.local',  '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Javier Castillo',       'javier.castillo@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Valeria Paredes',       'valeria.paredes@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Andrés Salazar',        'andres.salazar@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Paula Navarro',         'paula.navarro@inventario.local', '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Miguel Herrera',        'miguel.herrera@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Camila Ortega',         'camila.ortega@inventario.local', '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Fernando Cruz',         'fernando.cruz@inventario.local', '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Elena Ríos',            'elena.rios@inventario.local',    '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Roberto Silva',         'roberto.silva@inventario.local', '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Gabriela Vega',         'gabriela.vega@inventario.local', '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Hugo Delgado',          'hugo.delgado@inventario.local',  '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Patricia Campos',       'patricia.campos@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Óscar Peña',            'oscar.pena@inventario.local',    '11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 1),
('Natalia Guzmán',        'natalia.guzman@inventario.local','11223344556677889900aabbccddeeff:fd5a5587056d957f9eb53d791d03dfd4c4186ed554e7d7f420f8d3d3c6fdfbc1f3d95525570d1201e4bedb981c34e5018794c9e039efa688ff25d27f0cac2408', 0);

-- 4.3 Productos (20 registros)
-- Supuesto: cada producto pertenece a una categoría existente; varios tienen stock bajo
-- (stock_actual <= stock_minimo) para evidenciar las alertas del dashboard.
INSERT INTO producto (sku, nombre, descripcion, precio_unitario, stock_actual, stock_minimo, activo, id_categoria) VALUES
('INV-001', 'Laptop Pro 14"',          'Portátil corporativo 16GB RAM SSD 512GB',        890.00, 12,  5, 1,  1),
('INV-002', 'Teclado Mecánico USB',    'Teclado ergonómico español retroiluminado',       58.50, 25,  8, 1,  2),
('INV-003', 'Mouse Óptico Inalámbrico','Mouse 2.4GHz con receptor nano USB',              22.00,  4, 10, 1,  2),
('INV-004', 'SSD NVMe 1TB',            'Unidad de estado sólido PCIe Gen4',               84.90, 18,  6, 1,  3),
('INV-005', 'Switch Gigabit 8 Puertos','Switch metálico administrable para oficina',      65.00,  9,  4, 1,  4),
('INV-006', 'Tóner Láser Negro 85A',   'Cartucho de tóner rendimiento 1600 páginas',      38.00,  3,  6, 1,  5),
('INV-007', 'Resma Papel Bond A4',     'Paquete de 500 hojas 75g alta blancura',           5.40, 80, 20, 1,  6),
('INV-008', 'Silla Ergonómica Malla',  'Silla giratoria con soporte lumbar ajustable',   165.00,  7,  3, 1,  7),
('INV-009', 'UPS 1000VA Interactiva',  'Respaldo eléctrico con 6 tomas protegidas',      115.00,  5,  5, 1,  8),
('INV-010', 'Audífonos USB con Mic',   'Diadema con cancelación de ruido para llamadas',  42.00, 16,  6, 1,  9),
('INV-011', 'Teléfono IP Empresarial', 'Terminal VoIP 2 líneas PoE pantalla LCD',         74.50, 11,  4, 1, 10),
('INV-012', 'Cámara IP Full HD',       'Cámara de vigilancia interior visión nocturna',   52.00,  6,  4, 1, 11),
('INV-013', 'Aire Comprimido 400ml',   'Limpiador en aerosol para teclados y equipos',     7.80, 30, 10, 1, 12),
('INV-014', 'Kit Destornilladores 32p','Estuche magnético de precisión para soporte',     19.90, 14,  5, 1, 13),
('INV-015', 'Cable HDMI 2.0 3 metros', 'Cable trenzado soporte 4K 60Hz',                  11.50, 40, 12, 1, 14),
('INV-016', 'Lámpara LED Escritorio',  'Lámpara regulable con carga USB integrada',       28.00,  2,  5, 1, 15),
('INV-017', 'Caja Cartón Mediana x10', 'Paquete de 10 cajas corrugadas 40x30x30cm',       16.00, 22,  8, 1, 16),
('INV-018', 'Rollo Etiquetas Térmicas','Rollo 1000 etiquetas adhesivas 50x25mm',           9.50, 35, 10, 1, 17),
('INV-019', 'Café Molido Premium 500g','Paquete de café tostado para oficina',            12.40, 15,  5, 1, 18),
('INV-020', 'Botiquín Pared Completo', 'Caja de primeros auxilios 45 elementos',          34.00,  4,  3, 1, 19);

-- 4.4 Movimientos de inventario (20 registros)
-- Supuesto: refleja entradas por compra/reposición y salidas por entrega interna.
INSERT INTO movimiento (tipo, cantidad, motivo, fecha_movimiento, id_producto, id_usuario) VALUES
('entrada', 15, 'Compra inicial lote trimestral',            '2026-11-01 09:00:00',  1,  1),
('salida',   3, 'Asignación a nuevos ingresos de TI',        '2026-11-03 10:30:00',  1,  2),
('entrada', 30, 'Reposición de periféricos almacén central', '2026-11-04 11:15:00',  2,  1),
('salida',   5, 'Entrega a departamento de contabilidad',    '2026-11-05 14:20:00',  2,  3),
('entrada', 20, 'Compra proveedor oficial',                  '2026-11-06 08:45:00',  3,  4),
('salida',  16, 'Recambio de equipos en piso 2',             '2026-11-08 16:00:00',  3,  5),
('entrada', 20, 'Adquisición para actualización de PCs',     '2026-11-10 09:30:00',  4,  1),
('salida',   2, 'Mantenimiento estación de diseño',          '2026-11-12 15:10:00',  4,  6),
('entrada', 10, 'Compra equipamiento de red',                '2026-11-14 10:00:00',  5,  7),
('salida',   1, 'Instalación en sala de reuniones B',        '2026-11-15 13:45:00',  5,  8),
('entrada', 10, 'Compra mensual de consumibles',             '2026-11-18 09:20:00',  6,  2),
('salida',   7, 'Reemplazo en impresoras piso 1 y 3',        '2026-11-20 11:40:00',  6,  9),
('entrada',100, 'Compra al por mayor papelería',             '2026-11-22 08:30:00',  7,  1),
('salida',  20, 'Distribución semanal a áreas',              '2026-11-25 16:30:00',  7, 10),
('entrada', 10, 'Renovación de sillas administrativas',      '2026-11-28 10:15:00',  8, 11),
('salida',   3, 'Entrega a oficina de gerencia',             '2026-12-01 09:50:00',  8, 12),
('entrada',  8, 'Compra de respaldo eléctrico',              '2026-12-03 14:00:00',  9,  1),
('salida',   3, 'Protección de servidores locales',          '2026-12-05 17:10:00',  9, 13),
('entrada', 20, 'Ingreso de diademas para soporte',          '2026-12-08 11:00:00', 10, 14),
('salida',   4, 'Entrega a equipo de atención al cliente',   '2026-12-10 15:25:00', 10, 15);
