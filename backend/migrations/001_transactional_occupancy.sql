-- Migración 001: Sistema de Aforo Transaccional Determinístico (Sin Cámaras 3D)
-- Requiere PostgreSQL 15+ y extensión PostGIS

CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Depreciación y eliminación de infraestructura de cámaras 3D / conteo óptico
DROP TABLE IF EXISTS conteo_3d_eventos CASCADE;
DROP TABLE IF EXISTS camaras_3d CASCADE;
ALTER TABLE IF EXISTS unidades
  DROP COLUMN IF EXISTS camera_3d_id,
  DROP COLUMN IF EXISTS sensores_tof_activos,
  DROP COLUMN IF EXISTS modelo_yolov8;

-- 2. Tipo enumerado para máquina de estados del puesto
DO  BEGIN
  CREATE TYPE estado_viaje_enum AS ENUM (
    'ABORDO_SIN_DESTINO',
    'PARADA_SOLICITADA',
    'DESCENSO_CONFIRMADO'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END ;

-- 3. Padrón homologado por tipología vehicular
CREATE TABLE IF NOT EXISTS unidades (
  unidad_id         VARCHAR(32) PRIMARY KEY,
  placa             VARCHAR(20) NOT NULL,
  tipologia         VARCHAR(64) NOT NULL,
  capacidad_total   INTEGER NOT NULL CHECK (capacidad_total BETWEEN 16 AND 120),
  puestos_sentados  INTEGER NOT NULL CHECK (puestos_sentados >= 0),
  cupo_prioritario  INTEGER NOT NULL DEFAULT 4 CHECK (cupo_prioritario >= 0),
  ruta_id           VARCHAR(64),
  en_servicio       BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Paradas georreferenciadas (PostGIS)
CREATE TABLE IF NOT EXISTS paradas_ruta (
  parada_id         VARCHAR(64) PRIMARY KEY,
  ruta_id           VARCHAR(64) NOT NULL,
  orden             INTEGER NOT NULL,
  nombre            VARCHAR(160) NOT NULL,
  es_terminal       BOOLEAN NOT NULL DEFAULT FALSE,
  ubicacion         GEOGRAPHY(POINT, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_paradas_ubicacion ON paradas_ruta USING GIST (ubicacion);

-- 5. Estado agregado de ocupación en vivo por unidad
CREATE TABLE IF NOT EXISTS ocupacion_unidad (
  unidad_id                  VARCHAR(32) PRIMARY KEY REFERENCES unidades(unidad_id) ON DELETE CASCADE,
  aforo_actual               INTEGER NOT NULL DEFAULT 0 CHECK (aforo_actual >= 0),
  puestos_disponibles        INTEGER NOT NULL DEFAULT 0 CHECK (puestos_disponibles >= 0),
  cupos_prioritarios_ocupados INTEGER NOT NULL DEFAULT 0 CHECK (cupos_prioritarios_ocupados >= 0),
  estado_publico             VARCHAR(32) NOT NULL DEFAULT 'AFORO_BAJO',
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Máquina de estados transaccional por pasajero a bordo
CREATE TABLE IF NOT EXISTS viaje_pasajero_activo (
  id                         UUID PRIMARY KEY,
  unidad_id                  VARCHAR(32) NOT NULL REFERENCES unidades(unidad_id) ON DELETE CASCADE,
  ruta_id                    VARCHAR(64) NOT NULL,
  pasajero_id                VARCHAR(64) NOT NULL,
  perfil_tarifario           VARCHAR(32) NOT NULL DEFAULT 'GENERAL',
  metodo_validacion          VARCHAR(16) NOT NULL DEFAULT 'QR_DINAMICO',
  parada_abordaje_id         VARCHAR(64),
  parada_destino_id          VARCHAR(64),
  estado_viaje               estado_viaje_enum NOT NULL DEFAULT 'ABORDO_SIN_DESTINO',
  timestamp_abordaje         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  timestamp_solicitud_parada TIMESTAMPTZ,
  timestamp_descenso         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_viaje_unidad_estado
  ON viaje_pasajero_activo (unidad_id, estado_viaje);
CREATE INDEX IF NOT EXISTS idx_viaje_parada_destino
  ON viaje_pasajero_activo (unidad_id, parada_destino_id)
  WHERE estado_viaje = 'PARADA_SOLICITADA';
