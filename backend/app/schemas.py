from __future__ import annotations
from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class EstadoViaje(str, Enum):
    ABORDO_SIN_DESTINO = "ABORDO_SIN_DESTINO"
    PARADA_SOLICITADA = "PARADA_SOLICITADA"
    DESCENSO_CONFIRMADO = "DESCENSO_CONFIRMADO"


class PerfilTarifario(str, Enum):
    GENERAL = "GENERAL"
    ESTUDIANTE = "ESTUDIANTE"
    ADULTO_MAYOR = "ADULTO_MAYOR"
    DISCAPACIDAD = "DISCAPACIDAD"


class MetodoValidacion(str, Enum):
    QR_DINAMICO = "QR_DINAMICO"
    NFC = "NFC"


class ParadaConfig(BaseModel):
    parada_id: str
    nombre: str
    lat: float
    lng: float
    es_terminal: bool = False


class UnidadConfig(BaseModel):
    unidad_id: str
    placa: str
    tipologia: str = "Encava ENT-610"
    capacidad_total: int = Field(ge=16, le=120)
    puestos_sentados: int = Field(ge=0)
    cupo_prioritario: int = Field(default=4, ge=0)
    ruta_id: Optional[str] = None


class AbordajeRequest(BaseModel):
    unidad_id: str
    ruta_id: str
    pasajero_id: str
    perfil_tarifario: PerfilTarifario = PerfilTarifario.GENERAL
    metodo_validacion: MetodoValidacion = MetodoValidacion.QR_DINAMICO
    parada_abordaje_id: Optional[str] = None
    parada_destino_id: Optional[str] = None


class SolicitarParadaRequest(BaseModel):
    viaje_activo_id: str
    unidad_id: str
    parada_destino_id: str
    lat: Optional[float] = None
    lng: Optional[float] = None


class TelemetriaRequest(BaseModel):
    ruta_id: Optional[str] = None
    lat: float
    lng: float
    velocidad_kmh: float = Field(ge=0)
    timestamp: Optional[datetime] = None


class ConfirmarDescensoRequest(BaseModel):
    parada_destino_id: Optional[str] = None
    cantidad: Optional[int] = Field(default=None, ge=1)


class OcupacionSnapshot(BaseModel):
    unidad_id: str
    capacidad_total: int
    puestos_sentados: int
    cupo_prioritario: int
    aforo_actual: int
    puestos_disponibles: int
    cupos_prioritarios_ocupados: int
    estado_publico: str
    paradas_solicitadas: dict[str, int] = Field(default_factory=dict)
    updated_at: datetime
