from datetime import datetime, timedelta, timezone
from app.schemas import (
    AbordajeRequest,
    ConfirmarDescensoRequest,
    EstadoViaje,
    MetodoValidacion,
    ParadaConfig,
    PerfilTarifario,
    SolicitarParadaRequest,
    TelemetriaRequest,
    UnidadConfig,
)
from app.services.occupancy import TransactionalOccupancyService


def _setup_service() -> tuple[TransactionalOccupancyService, list[tuple[str, str]]]:
    published: list[tuple[str, str]] = []
    svc = TransactionalOccupancyService(redis_publisher=lambda ch, msg: published.append((ch, msg)))
    svc.register_unit(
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
    svc.register_stop(ParadaConfig(parada_id="p3", nombre="Biblioteca", lat=10.3965, lng=-66.9781))
    svc.register_stop(ParadaConfig(parada_id="p8", nombre="Terminal", lat=10.3876, lng=-66.9653, es_terminal=True))
    return svc, published


def test_abordaje_incrementa_aforo_y_prioritarios():
    svc, published = _setup_service()
    trip, snap = svc.abordar(
        AbordajeRequest(
            unidad_id="UNC-01",
            ruta_id="ivic",
            pasajero_id="V-29845120",
            perfil_tarifario=PerfilTarifario.ESTUDIANTE,
            metodo_validacion=MetodoValidacion.QR_DINAMICO,
        )
    )
    assert trip.estado_viaje == EstadoViaje.ABORDO_SIN_DESTINO
    assert snap.aforo_actual == 1
    assert snap.puestos_disponibles == 31
    assert snap.cupos_prioritarios_ocupados == 1
    assert len(published) == 1


def test_solicitar_parada_y_descenso_por_gps_4_segundos():
    svc, _ = _setup_service()
    trip, _ = svc.abordar(AbordajeRequest(unidad_id="UNC-01", ruta_id="ivic", pasajero_id="P1"))
    trip, snap = svc.solicitar_parada(
        SolicitarParadaRequest(viaje_activo_id=trip.id, unidad_id="UNC-01", parada_destino_id="p3")
    )
    assert trip.estado_viaje == EstadoViaje.PARADA_SOLICITADA
    assert snap.paradas_solicitadas == {"p3": 1}

    t0 = datetime(2026, 11, 28, 12, 0, 0, tzinfo=timezone.utc)
    # Moving too fast -> does not decrement
    confirmed, _ = svc.procesar_telemetria(
        "UNC-01", TelemetriaRequest(lat=10.3965, lng=-66.9781, velocidad_kmh=15.0, timestamp=t0)
    )
    assert confirmed == []

    # Stopped inside 35m geofence at t0 -> starts dwell timer
    confirmed, _ = svc.procesar_telemetria(
        "UNC-01", TelemetriaRequest(lat=10.3965, lng=-66.9781, velocidad_kmh=1.5, timestamp=t0)
    )
    assert confirmed == []

    # Still stopped 4.5s later -> confirms drop-off and decrements aforo
    confirmed, snap = svc.procesar_telemetria(
        "UNC-01",
        TelemetriaRequest(lat=10.3965, lng=-66.9781, velocidad_kmh=0.0, timestamp=t0 + timedelta(seconds=4.5)),
    )
    assert confirmed == [trip.id]
    assert svc.trips[trip.id].estado_viaje == EstadoViaje.DESCENSO_CONFIRMADO
    assert snap.aforo_actual == 0
    assert snap.puestos_disponibles == 32


def test_fallback_manual_conductor_y_cierre_terminal():
    svc, _ = _setup_service()
    t1, _ = svc.abordar(
        AbordajeRequest(unidad_id="UNC-01", ruta_id="ivic", pasajero_id="P1", parada_destino_id="p3")
    )
    t2, _ = svc.abordar(
        AbordajeRequest(
            unidad_id="UNC-01",
            ruta_id="ivic",
            pasajero_id="NFC-01",
            perfil_tarifario=PerfilTarifario.ADULTO_MAYOR,
            metodo_validacion=MetodoValidacion.NFC,
        )
    )
    assert svc.snapshot("UNC-01").aforo_actual == 2

    # Driver 1-tap manual confirmation for p3
    count, snap = svc.confirmar_descenso_manual("UNC-01", ConfirmarDescensoRequest(parada_destino_id="p3"))
    assert count == 1
    assert snap.aforo_actual == 1
    assert svc.trips[t1.id].estado_viaje == EstadoViaje.DESCENSO_CONFIRMADO

    # Terminal reset closes remaining NFC trip without destination
    closed, snap = svc.finalizar_ciclo("UNC-01")
    assert closed == 1
    assert snap.aforo_actual == 0
    assert svc.trips[t2.id].estado_viaje == EstadoViaje.DESCENSO_CONFIRMADO
