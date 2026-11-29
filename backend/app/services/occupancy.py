from __future__ import annotations
import json
import math
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable, Optional

from app.schemas import (
    AbordajeRequest,
    ConfirmarDescensoRequest,
    EstadoViaje,
    OcupacionSnapshot,
    ParadaConfig,
    PerfilTarifario,
    SolicitarParadaRequest,
    TelemetriaRequest,
    UnidadConfig,
)

PRIORITY_PROFILES = {
    PerfilTarifario.ESTUDIANTE,
    PerfilTarifario.ADULTO_MAYOR,
    PerfilTarifario.DISCAPACIDAD,
}

GEOFENCE_RADIUS_M = 35.0
STOP_SPEED_KMH = 3.0
STOP_DWELL_SECONDS = 4.0


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlmb / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_public_status(aforo: int, capacity: int) -> str:
    if capacity <= 0 or aforo >= capacity:
        return "UNIDAD_LLENA"
    ratio = aforo / capacity
    if ratio >= 0.7:
        return "AFORO_MEDIO"
    return "AFORO_BAJO"


@dataclass
class ViajeActivo:
    id: str
    unidad_id: str
    ruta_id: str
    pasajero_id: str
    perfil_tarifario: PerfilTarifario
    metodo_validacion: str
    parada_abordaje_id: Optional[str]
    parada_destino_id: Optional[str]
    estado_viaje: EstadoViaje
    timestamp_abordaje: datetime
    timestamp_solicitud_parada: Optional[datetime] = None
    timestamp_descenso: Optional[datetime] = None


@dataclass
class DwellState:
    parada_id: Optional[str] = None
    started_at: Optional[datetime] = None


class TransactionalOccupancyService:
    """Deterministic transactional occupancy state machine (no 3D cameras)."""

    def __init__(self, redis_publisher: Optional[Callable[[str, str], Any]] = None) -> None:
        self.units: dict[str, UnidadConfig] = {}
        self.stops: dict[str, ParadaConfig] = {}
        self.trips: dict[str, ViajeActivo] = {}
        self.dwell_by_unit: dict[str, DwellState] = {}
        self.redis_publisher = redis_publisher

    def register_unit(self, unit: UnidadConfig) -> None:
        self.units[unit.unidad_id] = unit

    def register_stop(self, stop: ParadaConfig) -> None:
        self.stops[stop.parada_id] = stop

    def _active_trips(self, unidad_id: str) -> list[ViajeActivo]:
        return [
            t
            for t in self.trips.values()
            if t.unidad_id == unidad_id and t.estado_viaje != EstadoViaje.DESCENSO_CONFIRMADO
        ]

    def snapshot(self, unidad_id: str) -> OcupacionSnapshot:
        unit = self.units[unidad_id]
        active = self._active_trips(unidad_id)
        aforo = min(len(active), unit.capacidad_total)
        disponibles = max(unit.capacidad_total - aforo, 0)
        prio = sum(1 for t in active if t.perfil_tarifario in PRIORITY_PROFILES)
        paradas_req: dict[str, int] = {}
        for t in active:
            if t.estado_viaje == EstadoViaje.PARADA_SOLICITADA and t.parada_destino_id:
                paradas_req[t.parada_destino_id] = paradas_req.get(t.parada_destino_id, 0) + 1
        return OcupacionSnapshot(
            unidad_id=unidad_id,
            capacidad_total=unit.capacidad_total,
            puestos_sentados=unit.puestos_sentados,
            cupo_prioritario=unit.cupo_prioritario,
            aforo_actual=aforo,
            puestos_disponibles=disponibles,
            cupos_prioritarios_ocupados=prio,
            estado_publico=compute_public_status(aforo, unit.capacidad_total),
            paradas_solicitadas=paradas_req,
            updated_at=datetime.now(timezone.utc),
        )

    def _publish(self, snap: OcupacionSnapshot) -> None:
        if self.redis_publisher:
            channel = f"movi:unidad:{snap.unidad_id}:aforo"
            self.redis_publisher(channel, json.dumps(snap.model_dump(mode="json")))

    def abordar(self, req: AbordajeRequest) -> tuple[ViajeActivo, OcupacionSnapshot]:
        if req.unidad_id not in self.units:
            raise KeyError(f"Unidad desconocida: {req.unidad_id}")
        now = datetime.now(timezone.utc)
        initial_state = (
            EstadoViaje.PARADA_SOLICITADA
            if req.parada_destino_id
            else EstadoViaje.ABORDO_SIN_DESTINO
        )
        trip = ViajeActivo(
            id=str(uuid.uuid4()),
            unidad_id=req.unidad_id,
            ruta_id=req.ruta_id,
            pasajero_id=req.pasajero_id,
            perfil_tarifario=req.perfil_tarifario,
            metodo_validacion=req.metodo_validacion.value,
            parada_abordaje_id=req.parada_abordaje_id,
            parada_destino_id=req.parada_destino_id,
            estado_viaje=initial_state,
            timestamp_abordaje=now,
            timestamp_solicitud_parada=now if req.parada_destino_id else None,
        )
        self.trips[trip.id] = trip
        snap = self.snapshot(req.unidad_id)
        self._publish(snap)
        return trip, snap

    def solicitar_parada(self, req: SolicitarParadaRequest) -> tuple[ViajeActivo, OcupacionSnapshot]:
        trip = self.trips.get(req.viaje_activo_id)
        if not trip or trip.unidad_id != req.unidad_id:
            raise KeyError(f"Viaje activo no encontrado: {req.viaje_activo_id}")
        if trip.estado_viaje == EstadoViaje.DESCENSO_CONFIRMADO:
            raise ValueError("El viaje ya fue cerrado con descenso confirmado.")
        trip.parada_destino_id = req.parada_destino_id
        trip.estado_viaje = EstadoViaje.PARADA_SOLICITADA
        trip.timestamp_solicitud_parada = datetime.now(timezone.utc)
        snap = self.snapshot(req.unidad_id)
        self._publish(snap)
        return trip, snap

    def procesar_telemetria(
        self, unidad_id: str, req: TelemetriaRequest
    ) -> tuple[list[str], OcupacionSnapshot]:
        if unidad_id not in self.units:
            raise KeyError(f"Unidad desconocida: {unidad_id}")
        now = req.timestamp or datetime.now(timezone.utc)
        dwell = self.dwell_by_unit.setdefault(unidad_id, DwellState())

        nearest_stop: Optional[ParadaConfig] = None
        nearest_dist = float("inf")
        for stop in self.stops.values():
            d = haversine_meters(req.lat, req.lng, stop.lat, stop.lng)
            if d <= GEOFENCE_RADIUS_M and d < nearest_dist:
                nearest_dist = d
                nearest_stop = stop

        confirmed_ids: list[str] = []
        if nearest_stop and req.velocidad_kmh <= STOP_SPEED_KMH:
            if dwell.parada_id != nearest_stop.parada_id or dwell.started_at is None:
                dwell.parada_id = nearest_stop.parada_id
                dwell.started_at = now
            elif (now - dwell.started_at).total_seconds() >= STOP_DWELL_SECONDS:
                for trip in self._active_trips(unidad_id):
                    if (
                        trip.estado_viaje == EstadoViaje.PARADA_SOLICITADA
                        and trip.parada_destino_id == nearest_stop.parada_id
                    ):
                        trip.estado_viaje = EstadoViaje.DESCENSO_CONFIRMADO
                        trip.timestamp_descenso = now
                        confirmed_ids.append(trip.id)
                if nearest_stop.es_terminal:
                    for trip in self._active_trips(unidad_id):
                        trip.estado_viaje = EstadoViaje.DESCENSO_CONFIRMADO
                        trip.timestamp_descenso = now
                        confirmed_ids.append(trip.id)
        else:
            dwell.parada_id = None
            dwell.started_at = None

        snap = self.snapshot(unidad_id)
        if confirmed_ids:
            self._publish(snap)
        return confirmed_ids, snap

    def confirmar_descenso_manual(
        self, unidad_id: str, req: ConfirmarDescensoRequest
    ) -> tuple[int, OcupacionSnapshot]:
        if unidad_id not in self.units:
            raise KeyError(f"Unidad desconocida: {unidad_id}")
        now = datetime.now(timezone.utc)
        active = self._active_trips(unidad_id)
        if req.parada_destino_id:
            candidates = [
                t
                for t in active
                if t.estado_viaje == EstadoViaje.PARADA_SOLICITADA
                and t.parada_destino_id == req.parada_destino_id
            ]
        else:
            candidates = [t for t in active if t.estado_viaje == EstadoViaje.PARADA_SOLICITADA]
            if not candidates:
                candidates = active

        if req.cantidad is not None:
            candidates = candidates[: req.cantidad]

        for t in candidates:
            t.estado_viaje = EstadoViaje.DESCENSO_CONFIRMADO
            t.timestamp_descenso = now

        snap = self.snapshot(unidad_id)
        self._publish(snap)
        return len(candidates), snap

    def finalizar_ciclo(self, unidad_id: str) -> tuple[int, OcupacionSnapshot]:
        if unidad_id not in self.units:
            raise KeyError(f"Unidad desconocida: {unidad_id}")
        now = datetime.now(timezone.utc)
        active = self._active_trips(unidad_id)
        for t in active:
            t.estado_viaje = EstadoViaje.DESCENSO_CONFIRMADO
            t.timestamp_descenso = now
        self.dwell_by_unit.pop(unidad_id, None)
        snap = self.snapshot(unidad_id)
        self._publish(snap)
        return len(active), snap
