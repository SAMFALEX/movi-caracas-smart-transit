// Ruta añadida de forma idempotente; no sustituye rutas creadas por el usuario.
const IVIC_STOPS = [{
  "id": "residencia",
  "orden": 1,
  "nombre": "Salida de la residencia (km 9, Panamericana)",
  "tipo": "inicio",
  "opcional": false,
  "lat": 10.4068125,
  "lng": -66.9610625,
  "plus_code": "C24Q+PH",
  "full_plus_code": "772MC24Q+PH",
  "original": {
    "lat": 10.4068,
    "lng": -66.9611
  }
}, {
  "id": "parque",
  "orden": 2,
  "nombre": "Parque Científico y Tecnológico",
  "tipo": "parada",
  "opcional": true,
  "lat": 10.4026875,
  "lng": -66.9701875,
  "plus_code": "C23H+3W",
  "full_plus_code": "772MC23H+3W",
  "original": {
    "lat": 10.4027,
    "lng": -66.9702
  }
}, {
  "id": "biblioteca",
  "orden": 3,
  "nombre": "Biblioteca Marcel Roche",
  "tipo": "parada",
  "opcional": false,
  "lat": 10.3965375,
  "lng": -66.97810938,
  "plus_code": "92WC+JQ6",
  "full_plus_code": "772M92WC+JQ6",
  "original": {
    "lat": 10.3965,
    "lng": -66.9781
  }
}, {
  "id": "ambientales",
  "orden": 4,
  "nombre": "Edificio de Ciencias Ambientales",
  "tipo": "parada",
  "opcional": true,
  "lat": 10.3986125,
  "lng": -66.97867188,
  "plus_code": "92XC+CGW",
  "full_plus_code": "772M92XC+CGW",
  "original": {
    "lat": 10.3986,
    "lng": -66.9787
  }
}, {
  "id": "fisica",
  "orden": 5,
  "nombre": "Centro de Física",
  "tipo": "parada",
  "opcional": true,
  "lat": 10.3976625,
  "lng": -66.98407812,
  "plus_code": "92X8+397",
  "full_plus_code": "772M92X8+397",
  "original": {
    "lat": 10.3977,
    "lng": -66.9841
  }
}, {
  "id": "ingenieria3",
  "orden": 6,
  "nombre": "Ingeniería 3",
  "tipo": "parada",
  "opcional": true,
  "lat": 10.3950125,
  "lng": -66.98589062,
  "plus_code": "92W7+2J5",
  "full_plus_code": "772M92W7+2J5",
  "original": {
    "lat": 10.395,
    "lng": -66.9859
  }
}, {
  "id": "cancha",
  "orden": 7,
  "nombre": "Cancha",
  "tipo": "parada",
  "opcional": true,
  "lat": 10.3865875,
  "lng": -66.96710937,
  "plus_code": "92PM+J5J",
  "full_plus_code": "772M92PM+J5J",
  "original": {
    "lat": 10.3866,
    "lng": -66.9671
  }
}, {
  "id": "sede",
  "orden": 8,
  "nombre": "Sede principal",
  "tipo": "fin",
  "opcional": false,
  "lat": 10.3875625,
  "lng": -66.9653125,
  "plus_code": "92QM+2V",
  "full_plus_code": "772M92QM+2V",
  "original": {
    "lat": 10.3876,
    "lng": -66.9653
  }
}];
function ivicRouteFor(unit) {
  return {
    id: 'ivic-interna-' + unit,
    unidad: unit,
    nombre: 'Ruta interna IVIC',
    builtin: 'ivic-interna-v1',
    paradas: IVIC_STOPS.map(s => s.nombre),
    stops: IVIC_STOPS.map(s => ({
      ...s
    })),
    hora: '',
    indicaciones: 'Salida de residencia km 9 → Biblioteca Marcel Roche → Sede principal. Paradas opcionales por solicitud.',
    creada: 0
  };
}
function ensureIVICRoutes(routes, fleet) {
  const next = [...routes];
  for (const id of new Set(fleet.map(u => u.id))) {
    const rid = 'ivic-interna-' + id;
    if (!next.some(r => r.id === rid)) next.push(ivicRouteFor(id));
  }
  return next;
}
function routeStops(route) {
  return (route?.stops || route?.paradas || []).map((s, i) => typeof s === 'string' ? {
    id: 'legacy-' + i,
    nombre: s,
    orden: i + 1,
    opcional: false,
    index: i
  } : {
    ...s,
    index: i
  }).sort((a, b) => a.orden - b.orden).map((s, index) => ({
    ...s,
    index
  }));
}
function stopRequestCount(route, trip, stopId, st = getState()) {
  if (!trip) return 0;
  const local = new Set((st.stopRequests || []).filter(q => q.tripId === trip.id && q.routeId === route.id && q.stopId === stopId && q.unidad === route.unidad).map(q => q.userId));
  return local.size + Math.max(0, Number(st.remoteStopCounts?.[trip.id]?.[stopId]) || 0);
}
function activeRouteStops(route, trip, st = getState()) {
  return routeStops(route).filter(p => !p.opcional || (trip?.visitedStopIds || []).includes(p.id) || stopRequestCount(route, trip, p.id, st) > 0);
}
function nextRouteStop(route, trip, st = getState()) {
  return activeRouteStops(route, trip, st).find(p => p.index >= (trip?.nextStop || 0)) || null;
}
function publicRoute(route, trip, st = getState()) {
  if (!route) return null;
  if (!route.stops) return {
    nombre: route.nombre,
    paradas: route.paradas,
    nextStop: trip?.nextStop || 0
  };
  const stops = routeStops(route),
    counts = Object.fromEntries(stops.filter(p => p.opcional).map(p => [p.id, stopRequestCount(route, trip, p.id, st)]));
  return {
    id: route.id,
    nombre: route.nombre,
    paradas: stops.map(p => p.nombre),
    nextStop: trip?.nextStop || 0,
    tripId: trip?.id || null,
    stops,
    activeStopIds: activeRouteStops(route, trip, st).map(p => p.id),
    stopCounts: counts
  };
}
function requestOptionalStop(routeId, stopId, userId, tripId) {
  const st = getState(),
    u = st.users.find(u => u.id === userId),
    r = st.routes.find(r => r.id === routeId),
    t = r && st.tripsByUnit[r.unidad];
  if (!u || u.inactivo || u.rol !== 'estudiante') return {
    ok: false,
    msg: 'Inicia sesión como estudiante.'
  };
  if (!r || !t || t.id !== tripId) return {
    ok: false,
    msg: 'Este recorrido ya no está activo.'
  };
  const p = routeStops(r).find(p => p.id === stopId);
  if (stopId !== null && (!p || !p.opcional || p.index < t.nextStop)) return {
    ok: false,
    msg: 'Esta parada no está disponible en el recorrido.'
  };
  const pad = st.padron.find(p => normCed(p.cedula) === normCed(u.cedula));
  if (st.padron.length && (!pad || !pad.activo)) return {
    ok: false,
    msg: 'El registro no está activo en la base UNC.'
  };
  setState(s => ({
    ...s,
    stopRequests: [...(s.stopRequests || []).filter(q => !(q.userId === userId && q.tripId === tripId)), ...(stopId === null ? [] : [{
      userId,
      routeId,
      tripId,
      unidad: r.unidad,
      stopId,
      ts: Date.now()
    }])]
  }));
  return {
    ok: true,
    msg: stopId ? 'Parada solicitada en este dispositivo.' : 'Solicitud cancelada.'
  };
}

function requestPassengerStop(routeId, stopId, userId, tripId) {
  const st = getState(),
    u = st.users.find(x => x.id === userId),
    r = st.routes.find(x => x.id === routeId),
    t = r && st.tripsByUnit[r.unidad];
  if (!u || u.inactivo) return { ok: false, msg: 'Inicia sesión para solicitar parada.' };
  if (!r || !t || t.id !== tripId) return { ok: false, msg: 'Este recorrido ya no está activo.' };
  const p = routeStops(r).find(x => x.id === stopId);
  if (stopId !== null && (!p || p.index < t.nextStop)) {
    return { ok: false, msg: 'Esta parada ya fue superada o no está disponible.' };
  }
  const pad = st.padron.length ? padronFind(st, u.cedula) : null;
  if (pad && !pad.activo) return { ok: false, msg: 'Tu registro está inactivo en la base UNC.' };
  const now = Date.now();
  setState(s => ({
    ...s,
    stopRequests: [
      ...(s.stopRequests || []).filter(q => !(q.userId === userId && q.tripId === tripId)),
      ...(stopId === null ? [] : [{ userId, routeId, tripId, unidad: r.unidad, stopId, stopName: p.nombre, ts: now }])
    ],
    activePassengerTrips: (s.activePassengerTrips || []).map(v => {
      if (v.tripId !== tripId || v.pasajero_id !== userId || v.estado_viaje === 'DESCENSO_CONFIRMADO') return v;
      return stopId === null
        ? { ...v, parada_destino_id: null, parada_destino_nombre: null, estado_viaje: 'ABORDO_SIN_DESTINO', timestamp_solicitud_parada: null }
        : { ...v, parada_destino_id: stopId, parada_destino_nombre: p.nombre, estado_viaje: 'PARADA_SOLICITADA', timestamp_solicitud_parada: now };
    })
  }));
  return { ok: true, msg: stopId === null ? 'Solicitud de parada cancelada.' : 'Parada solicitada: ' + p.nombre };
}
