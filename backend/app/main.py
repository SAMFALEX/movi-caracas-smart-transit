from __future__ import annotations
import os
from fastapi import FastAPI, HTTPException

from app.schemas import (
    AbordajeRequest,
    ConfirmarDescensoRequest,
    ParadaConfig,
    SolicitarParadaRequest,
    TelemetriaRequest,
    UnidadConfig,
)
from app.services.occupancy import TransactionalOccupancyService

app = FastAPI(
    title="Movi-Caracas Transactional Occupancy API",
    version="2.0.0",
    description="Sistema de aforo transaccional determinístico (QR/NFC + Solicitud de Parada + GPS)",
)


def _build_redis_publisher():
    redis_url = os.getenv("REDIS_URL")
    if not redis_url:
        return None
    try:
        import redis
        client = redis.from_url(redis_url)
        return lambda channel, payload: client.publish(channel, payload)
    except Exception:
        return None


service = TransactionalOccupancyService(redis_publisher=_build_redis_publisher())

# Seed default unit & IVIC stops for ready-to-run demo
service.register_unit(
    UnidadConfig(
        unidad_id="UNC-01",
        placa="AB123CD",
        tipologia="Encava ENT-610",
        capacidad_total=32,
        puestos_sentados=32,
        cupo_prioritario=4,
        ruta_id="ivic",
    )
)
service.register_stop(
    ParadaConfig(
        parada_id="ivic-3",
        nombre="Biblioteca Marcel Roche",
        lat=10.3965,
        lng=-66.9781,
        es_terminal=False,
    )
)
service.register_stop(
    ParadaConfig(
        parada_id="ivic-8",
        nombre="Sede principal",
        lat=10.3876,
        lng=-66.9653,
        es_terminal=True,
    )
)


@app.post("/api/v1/viajes/abordar")
def abordar(req: AbordajeRequest):
    try:
        trip, snap = service.abordar(req)
        return {"viaje_activo_id": trip.id, "estado_viaje": trip.estado_viaje, "ocupacion": snap}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/v1/viajes/solicitar-parada")
def solicitar_parada(req: SolicitarParadaRequest):
    try:
        trip, snap = service.solicitar_parada(req)
        return {"viaje_activo_id": trip.id, "estado_viaje": trip.estado_viaje, "ocupacion": snap}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/unidades/{unidad_id}/telemetria")
def telemetria(unidad_id: str, req: TelemetriaRequest):
    try:
        confirmed_ids, snap = service.procesar_telemetria(unidad_id, req)
        return {"descensos_confirmados": confirmed_ids, "ocupacion": snap}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/v1/unidades/{unidad_id}/confirmar-descenso")
def confirmar_descenso(unidad_id: str, req: ConfirmarDescensoRequest):
    try:
        count, snap = service.confirmar_descenso_manual(unidad_id, req)
        return {"descensos_confirmados": count, "ocupacion": snap}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/v1/unidades/{unidad_id}/finalizar-ciclo")
def finalizar_ciclo(unidad_id: str):
    try:
        closed, snap = service.finalizar_ciclo(unidad_id)
        return {"viajes_cerrados": closed, "ocupacion": snap}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/v1/unidades/{unidad_id}/aforo")
def obtener_aforo(unidad_id: str):
    try:
        return service.snapshot(unidad_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
