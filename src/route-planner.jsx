// ============ Planificador de rutas en tiempo real, ETA y línea de tiempo sincronizada ============
const URBAN_AVG_SPEED_KMH = 22;

function formatEtaClock(ms) {
  try {
    return new Date(ms).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function estimateTravelMinutes(distanceMeters, speedKmh = URBAN_AVG_SPEED_KMH) {
  const v = Math.max(8, Number(speedKmh) || URBAN_AVG_SPEED_KMH);
  const mins = (distanceMeters / 1000) / v * 60;
  return Math.max(1, Math.round(mins));
}

function routePathDistanceMeters(stops) {
  if (!stops || stops.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i];
    const latA = a.lat, lngA = a.lng ?? a.lon;
    const latB = b.lat, lngB = b.lng ?? b.lon;
    if (Number.isFinite(latA) && Number.isFinite(lngA) && Number.isFinite(latB) && Number.isFinite(lngB)) {
      total += haversineMeters(latA, lngA, latB, lngB);
    }
  }
  return total;
}

function analyzeDestinationRoutes({ destination, origin, routes = [], liveUnits = [], userPos = null, now = Date.now() }) {
  if (!destination) return null;

  const destNorm = destinationParser?.stripAccents ? destinationParser.stripAccents(destination.nombre) : String(destination.nombre || '').toLowerCase();
  const destLat = destination.lat, destLng = destination.lng ?? destination.lon;

  const matchingRoutes = [];
  for (const r of routes) {
    const stops = routeStops(r).filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lng ?? s.lon));
    if (!stops.length) continue;

    let destStop = stops.find(s =>
      (destination.stopId && s.id === destination.stopId) ||
      (destination.id && s.id === destination.id) ||
      (destinationParser?.stripAccents && destinationParser.stripAccents(s.nombre) === destNorm)
    );
    if (!destStop && Number.isFinite(destLat) && Number.isFinite(destLng)) {
      let bestD = Infinity;
      for (const s of stops) {
        const d = haversineMeters(destLat, destLng, s.lat, s.lng ?? s.lon);
        if (d <= 450 && d < bestD) { bestD = d; destStop = s; }
      }
    }
    if (!destStop) continue;

    // Determine origin / boarding stop
    let originStop = stops[0];
    if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng ?? origin.lon)) {
      let bestO = Infinity;
      for (const s of stops) {
        if (s.orden > destStop.orden) continue;
        const d = haversineMeters(origin.lat, origin.lng ?? origin.lon, s.lat, s.lng ?? s.lon);
        if (d < bestO) { bestO = d; originStop = s; }
      }
    } else if (userPos && Number.isFinite(userPos.lat) && Number.isFinite(userPos.lon)) {
      let bestO = Infinity;
      for (const s of stops) {
        if (s.orden > destStop.orden) continue;
        const d = haversineMeters(userPos.lat, userPos.lon, s.lat, s.lng ?? s.lon);
        if (d < bestO) { bestO = d; originStop = s; }
      }
    }
    if (originStop.orden > destStop.orden) originStop = stops[0];

    const segmentStops = stops.filter(s => s.orden >= originStop.orden && s.orden <= destStop.orden);
    const distM = routePathDistanceMeters(segmentStops);
    const tripMinutes = Math.max(2, estimateTravelMinutes(distM, URBAN_AVG_SPEED_KMH) + Math.max(0, segmentStops.length - 1));
    const etaArrivalLabel = formatEtaClock(now + tripMinutes * 60000);

    // Filter strictly to active GPS units (never fake/sim)
    const activeGpsUnits = (liveUnits || []).filter(u =>
      u.live && u.live.src === 'gps' && (now - u.live.ts < 30000) && (!r.unidad || u.id === r.unidad)
    );

    let closestUnit = null;
    let closestEtaMin = null;
    for (const u of activeGpsUnits) {
      const dToBoard = haversineMeters(u.live.lat, u.live.lon, originStop.lat, originStop.lng ?? originStop.lon);
      const liveKmh = u.live.speed != null && u.live.speed * 3.6 > 5 ? u.live.speed * 3.6 : URBAN_AVG_SPEED_KMH;
      const etaMin = estimateTravelMinutes(dToBoard, liveKmh);
      if (closestEtaMin === null || etaMin < closestEtaMin) {
        closestEtaMin = etaMin;
        closestUnit = u;
      }
    }

    matchingRoutes.push({
      route: r,
      originStop,
      destStop,
      segmentStops,
      tripMinutes,
      etaArrivalLabel,
      activeGpsUnits,
      closestUnit,
      closestEtaMin
    });
  }

  if (!matchingRoutes.length) {
    return {
      hasRoutes: false,
      destination,
      emptyTitle: `No hay rutas disponibles hacia «${destination.nombre}» por el momento`,
      availableRoutes: routes
    };
  }

  return {
    hasRoutes: true,
    destination,
    matches: matchingRoutes,
    primary: matchingRoutes[0]
  };
}

function RouteSearchResultPanel({ analysis, onClear, onShowAvailableRoutes }) {
  if (!analysis) return null;

  if (!analysis.hasRoutes) {
    return (
      <section className="route-result-panel is-empty" role="status" aria-live="polite">
        <div className="row wrap">
          <strong className="small" style={{ color: '#991B1B' }}>{analysis.emptyTitle}</strong>
          <button type="button" className="btn sm" onClick={onClear}>Limpiar búsqueda</button>
        </div>
        <p className="xs muted">
          Actualmente operamos la Ruta interna IVIC. Puedes explorar las paradas disponibles o intentar otro destino.
        </p>
        <div className="row wrap">
          {analysis.availableRoutes?.length > 0 && (
            <button type="button" className="btn sm primary" onClick={onShowAvailableRoutes}>
              Ver rutas y paradas disponibles ({analysis.availableRoutes.length})
            </button>
          )}
          <button type="button" className="btn sm" onClick={onClear}>Intentar otra búsqueda</button>
        </div>
      </section>
    );
  }

  const p = analysis.primary;
  const hasGpsUnits = p.activeGpsUnits.length > 0;

  return (
    <section className="route-result-panel" aria-label="Resultado de ruta en tiempo real">
      <div className="row wrap">
        <span className="unc-badge"><Ic n="Bus" s={14} /> {p.route.nombre}</span>
        <span className="chip ok">
          {p.originStop.nombre} → {p.destStop.nombre}
        </span>
        <button type="button" className="btn sm" style={{ marginLeft: 'auto' }} onClick={onClear}>Cerrar</button>
      </div>

      <div className="route-metrics">
        <div className="route-metric">
          <small>Unidades GPS en ruta</small>
          <strong>
            {hasGpsUnits
              ? `${p.activeGpsUnits.length} activa${p.activeGpsUnits.length === 1 ? '' : 's'} (${p.activeGpsUnits.map(u => u.id).join(', ')})`
              : 'Sin unidades activas por GPS'}
          </strong>
        </div>
        <div className="route-metric">
          <small>ETA de la unidad más cercana</small>
          <strong>
            {hasGpsUnits && p.closestEtaMin != null
              ? `${p.closestEtaMin} min (${p.closestUnit.id})`
              : 'Esperando GPS de la unidad'}
          </strong>
        </div>
        <div className="route-metric">
          <small>Paradas del trayecto</small>
          <strong>{p.segmentStops.length} paradas</strong>
        </div>
        <div className="route-metric">
          <small>Duración y llegada aprox.</small>
          <strong>{p.tripMinutes} min · {p.etaArrivalLabel || 'En ruta'}</strong>
        </div>
      </div>

      {!hasGpsUnits && (
        <p className="xs muted" role="status">
          Ruta disponible · Sin unidades activas por GPS en este momento.
        </p>
      )}
    </section>
  );
}

function StopTimelineList({ route, selectedStopId, onSelectStop, originStopId, destStopId, stopCounts = {}, userPos = null }) {
  const listRef = useRef(null);
  const stops = useMemo(() => routeStops(route), [route]);

  useEffect(() => {
    if (!selectedStopId || !listRef.current) return;
    const el = listRef.current.querySelector('[data-stop-id="' + selectedStopId + '"]');
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedStopId]);

  if (!stops.length) return null;

  const firstLat = stops[0]?.lat, firstLng = stops[0]?.lng ?? stops[0]?.lon;
  let cumMinutes = 0;

  return (
    <section className="stop-timeline-wrap" aria-label="Lista sincronizada de paradas">
      <div className="stop-timeline-head">
        <h3 className="small">Paradas de la ruta ({stops.length})</h3>
        <span className="xs muted">Toca una parada para ubicarla en el mapa</span>
      </div>
      <ol className="stop-timeline" ref={listRef}>
        {stops.map((s, idx) => {
          if (idx > 0) {
            const prev = stops[idx - 1];
            const d = haversineMeters(prev.lat, prev.lng ?? prev.lon, s.lat, s.lng ?? s.lon);
            cumMinutes += Math.max(1, estimateTravelMinutes(d, URBAN_AVG_SPEED_KMH));
          } else if (userPos && Number.isFinite(firstLat) && Number.isFinite(firstLng)) {
            const dUser = haversineMeters(userPos.lat, userPos.lon, firstLat, firstLng);
            if (dUser > 100 && dUser < 15000) cumMinutes = estimateTravelMinutes(dUser, URBAN_AVG_SPEED_KMH);
          }

          const isOrigin = originStopId ? s.id === originStopId : idx === 0;
          const isDest = destStopId ? s.id === destStopId : idx === stops.length - 1;
          const isSel = selectedStopId === s.id;
          const count = Number(stopCounts?.[s.id]) || 0;

          return (
            <li key={s.id} data-stop-id={s.id}>
              <button
                type="button"
                className={'stop-tl-item' + (isSel ? ' is-selected' : '') + (isOrigin ? ' is-origin' : '') + (isDest ? ' is-dest' : '')}
                onClick={() => onSelectStop?.(s)}
                aria-pressed={isSel}
              >
                <span className="stop-tl-node">{s.orden}</span>
                <span className="stop-tl-body">
                  <span className="stop-tl-name">{s.nombre}</span>
                  <span className="stop-tl-meta">
                    <span>~{cumMinutes} min</span>
                    {isOrigin && <span>· Origen</span>}
                    {isDest && <span>· Destino</span>}
                    {s.opcional && <span>· Opcional</span>}
                    {count > 0 && <strong style={{ color: 'var(--unc-blue,#004AAD)' }}>· {count} bajada{count === 1 ? '' : 's'}</strong>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
