// ============ Conductores y lector fÃ­sico USB HID ============
const TAB_ID = uid();
// Motor de posiciÃ³n activo mientras estÃ¡ montada la consola del conductor.
function PositionEngine() {
  const mode = useStore(s => s.unit.gps || 'sim');
  const active = useStore(s => s.trip?.id);
  const unitId = useStore(s => s.unit.id);
  useEffect(() => {
    if (!active) return;
    let disposed = false;
    let watch = null,
      timer = null,
      dist = 0,
      stopUntil = 0;
    const others = () => {
      const l = getState().live;
      return l && l.tab !== TAB_ID && Date.now() - l.ts < 6000;
    };
    const runSim = () => {
      if (disposed || timer !== null) return;
      const l = getState().live;
      if (l && l.src === 'sim' && typeof l.dist === 'number') dist = l.dist;
      timer = setInterval(() => {
        if (disposed || others()) return;
        const now = Date.now();
        let v = 0;
        if (now > stopUntil) {
          v = 6 + Math.random() * 2.5;
          dist += v * 2;
          const p = simAt(dist);
          if (Math.random() < .025) stopUntil = now + 8000 + Math.random() * 8000; // parada breve
          pushLive({
            lat: p.lat,
            lon: p.lon,
            heading: p.heading,
            speed: v,
            acc: 8,
            ts: now,
            src: 'sim',
            dist,
            tab: TAB_ID
          });
        } else {
          const p = simAt(dist);
          pushLive({
            lat: p.lat,
            lon: p.lon,
            heading: p.heading,
            speed: 0,
            acc: 8,
            ts: now,
            src: 'sim',
            dist,
            tab: TAB_ID
          });
        }
      }, 2000);
    };
    const runGps = () => {
      if (!navigator.geolocation) {
        toast('Este dispositivo no ofrece GPS: se usa la posiciÃ³n simulada.', 'bad');
        setState(s => ({
          ...s,
          unit: {
            ...s.unit,
            gps: 'sim'
          }
        }));
        return;
      }
      watch = navigator.geolocation.watchPosition(p => {
        if (disposed || watch === null) return;
        const c = p.coords;
        pushLive({
          lat: c.latitude,
          lon: c.longitude,
          heading: c.heading,
          speed: c.speed,
          acc: c.accuracy,
          ts: Date.now(),
          src: 'gps',
          tab: TAB_ID
        });
      }, e => {
        if (disposed || watch === null) return;
        if (mode === 'gps' || IS_APP) toast('GPS no disponible (' + (e.code === 1 ? 'permiso denegado' : e.code === 2 ? 'sin seÃ±al' : 'tiempo agotado') + '). Se usa la posiciÃ³n simulada.', 'bad');
        if (watch != null) navigator.geolocation.clearWatch(watch);
        watch = null;
        runSim();
      }, {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 20000
      });
    };
    if (mode === 'gps' || mode === 'auto' && IS_APP) runGps();else runSim();
    return () => {
      disposed = true;
      if (watch != null) navigator.geolocation.clearWatch(watch);
      clearInterval(timer);
    };
  }, [mode, active, unitId]);
  return null;
}
function DriverRegistration({
  onDone
}) {
  const [f, F] = useState({
      nombre: '',
      cedula: '',
      licencia: '',
      unidad: 'UNC-01',
      placa: '',
      capacidad: '32',
      pin: ''
    }),
    [msg, M] = useState('');
  return <form className="col" onSubmit={e => {
    e.preventDefault();
    const r = registerDriver(f);
    if (!r.ok) M(r.msg);else {
      toast('Conductor registrado. Ya puede entrar con su PIN.');
      onDone?.(r.id);
    }
  }}><h2>Registrar conductor y unidad</h2><div className="grid2">{[['nombre', 'Nombre del conductor'], ['cedula', 'CÃ©dula'], ['licencia', 'Licencia'], ['unidad', 'CÃ³digo de unidad'], ['placa', 'Placa'], ['capacidad', 'Capacidad'], ['pin', 'PIN local (4â€“8 nÃºmeros)']].map(([k, l]) => <label className="field" key={k}>{l}<input required={['nombre', 'cedula', 'unidad', 'pin'].includes(k)} value={f[k]} type={k === 'pin' ? 'password' : k === 'capacidad' ? 'number' : 'text'} inputMode={['cedula', 'pin'].includes(k) ? 'numeric' : undefined} min={1} max={120} onChange={e => F({
          ...f,
          [k]: e.target.value
        })} /></label>)}</div>{msg && <p role="alert">{msg}</p>}<button className="btn primary">Guardar conductor</button><p className="xs muted">Acceso local de demostraciÃ³n. El piloto requiere cuentas y permisos en el servidor.</p></form>;
}
function DriverLogin() {
  const drivers = useStore(s => s.drivers),
    [id, I] = useState(drivers[0]?.id || ''),
    [pin, P] = useState(''),
    [msg, M] = useState('');
  return <div className="pass-page card"><span className="eyebrow">Tablet de la unidad</span><h1>Acceso de conductores</h1><form className="col" onSubmit={e => {
      e.preventDefault();
      const r = loginDriver(id, pin);
      if (!r.ok) M(r.msg);
    }}><label className="field">Conductor<select value={id} onChange={e => I(e.target.value)}>{drivers.map(d => <option value={d.id} key={d.id}>{d.nombre} Â· {d.unidad}</option>)}</select></label><label className="field">PIN<input type="password" inputMode="numeric" value={pin} onChange={e => P(e.target.value)} required /></label>{msg && <p role="alert">{msg}</p>}<button className="btn primary">Entrar como conductor</button></form>{drivers.some(d => d.ejemplo) && <p className="small muted">Prueba: Conductor de demostraciÃ³n Â· PIN 2468.</p>}<p className="small">ADMIN registra y asigna los conductores a cada unidad.</p></div>;
}
function HidReader({
  onRead
}) {
  const ref = useRef(null),
    [armed, A] = useState(false),
    [pick, P] = useState(''),
    users = useStore(s => s.users),
    callback = useRef(onRead);
  callback.current = onRead;
  useEffect(() => {
    if (!armed) return;
    const buffer = createHidBuffer();
    const key = e => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.target?.closest?.('input,textarea,select,[contenteditable="true"]')) {
        buffer.reset();
        return;
      }
      const text = buffer.key(e.key);
      if (buffer.active() || text) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (text) {
        e.preventDefault();
        callback.current(text, 'usb-hid');
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [armed]);
  const read = () => {
    if (!armed) return;
    const el = ref.current,
      v = el?.value.trim();
    if (v) {
      el.value = '';
      onRead(v, 'usb-hid');
    }
  };
  return <div className="scanner-strip"><div className="row wrap"><Ic n="ScanLine" /><b>FRM-9300D Â· USB HID</b><span className={'chip ' + (armed ? 'ok' : 'mute')}>{armed ? 'Escucha preparada' : 'En pausa'}</span><button className="btn sm" onClick={() => A(true)}>Activar lector</button><button className="btn sm" disabled={!armed} onClick={() => A(false)}>Pausar lector</button></div><details><summary>Entrada USB y prueba de lectura</summary><label className="field">Campo del lector USB<input ref={ref} aria-label="Campo del lector USB" inputMode="none" autoComplete="off" spellCheck="false" maxLength={2048} disabled={!armed} onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            read();
          }
        }} /></label><p className="xs muted">Conecta mediante OTG y configura el sufijo Enter. Con el lector activo puedes consultar el mapa; no se interceptan campos de otros formularios. La app no detecta la conexiÃ³n fÃ­sica del equipo.</p><div className="row wrap"><select aria-label="Persona de prueba" value={pick} onChange={e => P(e.target.value)}><option value="">Seleccionar persona</option>{users.map(u => <option key={u.id} value={u.id}>{fullName(u)}</option>)}</select><button className="btn sm" disabled={!pick} onClick={() => {
          const u = users.find(x => x.id === pick);
          if (u) onRead(makeToken(u), 'simulado');
        }}>Simular lectura</button></div></details></div>;
}
function DriverRoutes({
  routes
}) {
  const [f, F] = useState({
      nombre: '',
      paradas: '',
      hora: '',
      indicaciones: ''
    }),
    [msg, M] = useState('');
  return <div className="card"><h2>Rutas asignadas a mi unidad</h2>{routes.length ? routes.map(r => <div className="route-entry" key={r.id}><b>{r.nombre}</b><p>{r.hora || 'Horario pendiente'} Â· {r.paradas.length} paradas</p><ol className="route-stop-list">{routeStops(r).map(p => <li key={p.id}><b>{p.nombre}</b><span className={"stop-type " + (p.opcional ? "optional" : "fixed")}>{p.opcional ? "Opcional" : "Fija"}</span></li>)}</ol>{r.indicaciones && <p>{r.indicaciones}</p>}</div>) : <p className="muted">Sin rutas cargadas. No se ha inventado ningÃºn recorrido de la UNC.</p>}<details><summary>Cargar recorrido del documento UNC</summary><form className="col" onSubmit={e => {
        e.preventDefault();
        const r = saveDriverRoute(f);
        M(r.ok ? 'Ruta guardada.' : r.msg);
        if (r.ok) F({
          nombre: '',
          paradas: '',
          hora: '',
          indicaciones: ''
        });
      }}><label className="field">Nombre<input required value={f.nombre} onChange={e => F({
            ...f,
            nombre: e.target.value
          })} /></label><label className="field">Hora de salida<input type="time" value={f.hora} onChange={e => F({
            ...f,
            hora: e.target.value
          })} /></label><label className="field">Paradas, una por lÃ­nea<textarea rows={5} required value={f.paradas} onChange={e => F({
            ...f,
            paradas: e.target.value
          })} /></label><label className="field">Indicaciones<textarea value={f.indicaciones} onChange={e => F({
            ...f,
            indicaciones: e.target.value
          })} /></label><button className="btn primary">Guardar ruta</button>{msg && <p role="status">{msg}</p>}</form></details></div>;
}
function UnitApp() {
  const st = useStore(s => s),
    d = currentDriver(st),
    [tab, T] = useState('mapa'),
    [routeId, R] = useState(''),
    [scanQueue, setScanQueue] = useState([]),
    [all, A] = useState(false),
    [resetTrip, setResetTrip] = useState(null),
    [internalDriver, setInternalDriver] = useState(null);
  const activeTrip = d && st.tripsByUnit[d.unidad];
  const result=scanQueue[0]||null;
  useEffect(()=>{if(!result)return;const timer=setTimeout(()=>setScanQueue(q=>q.slice(1)),1000);return ()=>clearTimeout(timer);},[result]);
  useEffect(()=>{setScanQueue([]);setInternalDriver(null);},[st.driverSession]);
  useEffect(()=>{if(activeTrip&&st.live?.src==='gps')evaluarDetencionGPS(d.unidad,st.live,st.live.speedKmh??0);},[activeTrip?.id,st.live?.ts,d?.unidad]);
  if (!d) return <div className="col"><DriverLogin /><ImportTabletSetup /></div>;
  const unit = st.fleet.find(u => u.id === d.unidad) || st.unit,
    trip = st.tripsByUnit[d.unidad],
    routes = st.routes.filter(r => r.unidad === d.unidad),
    route = routes.find(r => r.id === trip?.routeId),
    previewRoute = route || routes.find(r => r.id === routeId) || routes.find(r => r.builtin),
    rows = driverBoardings(st, !all);
  const scan = (text, metodo) => {
    const r = validateScan(text, {
      metodo,
      pos: st.live?.src === 'gps' && Date.now() - st.live.ts < 30000 ? st.live : null
    });
    setScanQueue(q=>[...q,r]);
    beep(r.resultado === 'ok' ? 'ok' : 'warn');
  };
  return <div className="col driver-console">{trip && <><PositionEngine /><TelemetrySender /></>}<RelaySettings /><div className="hero-card driver-hero"><Ridge /><div className="row wrap"><div className="grow"><span className="eyebrow">Conductor Â· {d.nombre}</span><h1>{unit.id} Â· {unit.modelo}</h1><span className="chip glass">{unit.placa || 'Placa por cargar'}</span></div><button type="button" className="btn onhero" onClick={() => setInternalDriver(d.id)}>Acceso interno</button><button className="btn onhero" onClick={logoutDriver}>Cerrar sesiÃ³n</button></div></div><div className="row wrap driver-controls"><select aria-label="Ruta del recorrido" disabled={!!trip} value={trip?.routeId || routeId} onChange={e => R(e.target.value)}><option value="">Prueba sin ruta asignada</option>{routes.map(r => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>{trip ? <button className="btn" onClick={endTrip}>Finalizar ruta</button> : <button className="btn primary" onClick={() => {
        const r = startTrip(routeId || null);
        if (!r.ok) toast(r.msg, 'bad');
      }}>Iniciar ruta</button>}<button className="btn driver-advance" disabled={!route||!nextRouteStop(route,trip,st)} onClick={advanceDriverStop}><Ic n="ChevronsRight"/>Siguiente parada</button><span className="chip mute">{trip ? trip.routeName : 'Sin recorrido activo'}</span><LiveStatus live={st.live} /></div><HidReader onRead={scan} />{result&&<div className={'driver-scan-flash '+(result.resultado==='ok'?'approved':'rejected')} role="status" aria-live="polite" aria-atomic="true"><span className="scan-flash-icon"><Ic n={result.resultado==='ok'?'CheckCircle2':'AlertTriangle'} s={36}/></span><div><span className="scan-flash-state">{RESULT_INFO[result.resultado]?.t||'Lectura recibida'}</span><strong>{result.nombre||result.motivo||'No se pudo identificar el pase'}</strong></div></div>}<div className="tabs driver-tabs">{[['mapa', 'Mapa en vivo'], ['ingresos', 'Ingresos'], ['rutas', 'Mis rutas'], ['aforo','Aforo y Paradas']].map(([k, l]) => <button className="tab" key={k} aria-selected={tab === k} onClick={() => T(k)}>{l}</button>)}</div>{tab === 'aforo' && <AforoParadasPanel st={st} unit={unit} trip={trip} route={route} onReset={() => setResetTrip(trip.id)} />}{tab === 'mapa' && <><div className="card driver-map"><div className="card-h"><h2>UbicaciÃ³n de mi tablet / bus</h2><div className="row wrap"><button className="btn sm" onClick={() => setUnitGps('gps')}>Usar GPS de la tablet</button><button className="btn sm" onClick={() => setUnitGps('sim')}>Simular posiciÃ³n</button></div></div><MapView height={460} live={st.live} trail={st.trail} unitId={unit.id} follow route={publicRoute(previewRoute, route ? trip : null, st)} /><RouteLegend /><CabinStops route={previewRoute} trip={route ? trip : null} st={st} /><p className="xs muted">{st.live?.src === 'gps' ? 'PosiciÃ³n real reportada por la tablet.' : 'PosiciÃ³n SIMULADA en el campus; no representa un viaje real.'} El trazo de ruta es orientativo sobre vÃ­as OSM; las conexiones punteadas requieren validar el acceso.</p></div><aside className="card driver-next"><CabinOccupancy st={st} unit={unit} trip={trip} onReset={() => setResetTrip(trip.id)} /><StopRequestsQueue st={st} unit={unit} trip={trip} route={route} /></aside></>}{tab === 'rutas' && <section className="driver-routes"><DriverRoutes routes={routes} /></section>} {tab === 'ingresos' && <div className="card driver-history"><div className="card-h"><h2>Ingresos de {unit.id}</h2><label><input type="checkbox" checked={all} onChange={e => A(e.target.checked)} /> Incluir recorridos anteriores</label></div><p>{rows.filter(b => b.resultado === 'ok').length} abordajes vÃ¡lidos Â· {rows.filter(b => b.resultado === 'duplicado').length} lecturas repetidas</p><div className="tbl-wrap"><table><thead><tr>{['Fecha / hora', 'Persona', 'CÃ©dula', 'Perfil', 'Carnet / carrera', 'Resultado'].map(l => <th key={l}>{l}</th>)}</tr></thead><tbody>{rows.slice().reverse().map(b => <tr key={b.id}><td>{fdate(b.ts)}</td><td>{b.nombre || 'No identificado'}</td><td>{b.cedula || 'â€”'}</td><td>{ROLES[b.rol]?.label || 'â€”'}</td><td>{b.carnet} {b.carrera}</td><td><ResultChip r={b.resultado} /></td></tr>)}</tbody></table></div>{!rows.length && <p className="empty">Sin lecturas en este recorrido.</p>}</div>}{internalDriver === d.id && <InternalAdminAccess driverId={d.id} unitId={unit.id} onClose={() => {
    setInternalDriver(null);
  }} />}{resetTrip && <Modal title="Reiniciar aforo a 0" onClose={() => setResetTrip(null)}><p>Se corrige el total a bordo y se conserva el historial de subidas y bajadas.</p><div className="row wrap"><button className="btn" onClick={() => setResetTrip(null)}>Cancelar</button><button className="btn primary" onClick={() => { resetCabinOccupancy(resetTrip); setResetTrip(null); }}>Confirmar reinicio</button></div></Modal>}<div className="note driver-note"><Ic n="Info" /><span>Los ingresos se guardan en esta tablet. El lector permanece activo en el mapa mientras la app estÃ¡ abierta; no opera con la pantalla bloqueada.</span></div></div>;
}
function setUnitGps(gps) {
  setState(s => ({
    ...s,
    unit: {
      ...s.unit,
      gps
    },
    fleet: s.fleet.map(u => u.id === s.unit.id ? {
      ...u,
      gps
    } : u)
  }));
}
function relayOrigin() {
  try {
    return localStorage.getItem('unc-relay') || location.origin;
  } catch {
    return location.origin;
  }
}
function RelaySettings() {
  const [url, U] = useState(relayOrigin()),
    [token, T] = useState(() => {
      try {
        return sessionStorage.getItem('unc-unit-token') || '';
      } catch {
        return '';
      }
    });
  return <details className="card driver-relay"><summary>Conectar esta tablet al servidor GPS</summary><form className="col" onSubmit={e => {
      e.preventDefault();
      try {
        const u = new URL(url);
        if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw Error();
        localStorage.setItem('unc-relay', u.origin);
        sessionStorage.setItem('unc-unit-token', token);
        toast('ConfiguraciÃ³n guardada. El envÃ­o se intentarÃ¡ con la siguiente posiciÃ³n.');
      } catch {
        toast('Indica una direcciÃ³n HTTP(S) vÃ¡lida.', 'bad');
      }
    }}><label className="field">Servidor del piloto<input type="url" required value={url} onChange={e => U(e.target.value)} placeholder="https://transporte.unc.example" /></label><label className="field">Token de esta unidad<input type="password" value={token} onChange={e => T(e.target.value)} autoComplete="off" /></label><button className="btn">Guardar conexiÃ³n</button><p className="small muted">El servidor debe tener un token distinto por unidad. Se conserva solo durante esta sesiÃ³n del navegador. En telÃ©fonos, el GPS requiere HTTPS y permiso de ubicaciÃ³n.</p></form></details>;
}
function TelemetrySender() {
  const live = useStore(s => s.live),
    trip = useStore(s => s.trip),
    unitId = useStore(s => s.unit.id),
    latest = useRef({
      live,
      trip
    }),
    [status, S] = useState('Esperando posiciÃ³n de la tablet');
  latest.current = {
    live,
    trip
  };
  useEffect(() => {
    let stopped = false,
      busy = false,
      controller = null;
    const send = async () => {
      const {
        live,
        trip
      } = latest.current;
      if (!live || live.unidad !== unitId || Date.now() - live.ts > 30000 || busy) return;
      let token = '';
      try {
        token = sessionStorage.getItem('unc-unit-token') || '';
      } catch {}
      if (!token) {
        S('EnvÃ­o local Â· servidor sin configurar');
        return;
      }
      busy = true;
      const c = controller = new AbortController();
      const timeout = setTimeout(() => c.abort(), 8000);
      const st = getState();
      const route = st.routes.find(r => r.id === trip?.routeId);
      try {
        const res = await fetch(relayOrigin() + '/api/live/' + encodeURIComponent(unitId), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + token
          },
          body: JSON.stringify({
            live,
            route: publicRoute(route, trip, st),
            occupancy: trip ? { aboard: onBoardCount(st), capacity: st.unit.capacidad } : null,
            operations: { ...adminDailyFlow(st, unitId), driverId: currentDriver(st)?.id || null }
          }),
          signal: c.signal
        });
        if (!res.ok) throw Error();
        const response = await res.json();
        if (trip && response.stopCounts) setState(s => ({
          ...s,
          remoteStopCounts: {
            ...(s.remoteStopCounts || {}),
            [trip.id]: response.stopCounts
          }
        }));
        if (!stopped) S('SincronizaciÃ³n OK Â· ' + hhmmss(Date.now()));
      } catch {
        if (!stopped) S('Cola offline: 1 posiciÃ³n pendiente');
      } finally {
        busy = false;
        clearTimeout(timeout);
      }
    };
    send();
    const timer = setInterval(send, 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
      controller?.abort();
    };
  }, [unitId]);
  return <div className="chip mute driver-sync" role="status">{status}</div>;
}
function DriverRouteOverview({route,trip,st}){if(!route)return null;const stops=routeStops(route),active=activeRouteStops(route,trip,st),geo=active.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lng));let metres=0;for(let i=1;i<geo.length;i++){const a=geo[i-1],b=geo[i],path=window.IVIC_ROAD_PATHS?.pairs[a.id+':'+b.id]?.path;if(path){metres+=hav([a.lat,a.lng],path[0])+hav(path[path.length-1],[b.lat,b.lng]);for(let j=1;j<path.length;j++)metres+=hav(path[j-1],path[j]);}else metres+=hav([a.lat,a.lng],[b.lat,b.lng]);}return <section className="route-overview"><div className="route-overview-title"><Ic n="Route" s={26}/><div><span>{trip?'Ruta activa':'Ruta seleccionada'}</span><b>{route.nombre}</b></div></div><div className="route-endpoints"><div><span>Origen</span><b>{stops[0]?.nombre||'Por definir'}</b></div><div><span>Destino</span><b>{stops[stops.length-1]?.nombre||'Por definir'}</b></div></div><div className="route-metrics"><div><Ic n="Users" s={20}/><b>{onBoardCount(st)}</b><span>Pasajeros</span></div><div><Ic n="MapPin" s={20}/><b>{active.length}</b><span>Paradas activas</span></div><div><Ic n="Milestone" s={20}/><b>{geo.length>1?(metres/1000).toFixed(1):'â€”'}</b><span>km aprox.</span></div></div></section>;}
function RouteLegend() {
  return <div className="route-legend"><span><i className="fixed" />Fija</span><span><i className="requested" />Opcional solicitada</span><span><i className="optional" />Opcional sin solicitud</span></div>;
}
function RouteProgress({
  route,
  trip,
  st
}) {
  if (!route) return <><h2>Recorrido pendiente</h2><p>Selecciona una ruta para iniciar.</p></>;
  const next = trip && nextRouteStop(route, trip, st),
    stops = routeStops(route);
  return <><h2>{trip ? 'PrÃ³xima parada' : 'Vista previa de ruta'}</h2><h3>{trip ? next?.nombre || 'Recorrido completado' : route.nombre}</h3>{trip && <button className="btn route-next-action" disabled={!next} onClick={advanceDriverStop}>Marcar llegada y avanzar</button>}<p className="xs muted">{trip ? 'Avance manual de paradas.' : 'Inicia un recorrido con esta ruta para recibir solicitudes.'}</p><RouteLegend /><details><summary>{stops.length} paradas Â· {stops.filter(p => p.opcional).length} opcionales</summary><ol className="route-stop-list">{stops.map(p => {
          const count = stopRequestCount(route, trip, p.id, st),
            passed = trip && p.index < trip.nextStop;
          return <li key={p.id} className={passed ? 'passed' : p.id === next?.id ? 'next-stop' : ''}><b>{p.nombre}</b><span className={'stop-type ' + (p.opcional ? 'optional' : 'fixed')}>{passed ? 'Visitada / superada' : !p.opcional ? 'Fija' : count ? count + ' solicitud(es)' : 'Opcional Â· se omite'}</span></li>;
        })}</ol></details></>;
}
function OccupancySignal({occupancy}) {
  const known = Number.isInteger(occupancy?.aboard) && occupancy.aboard >= 0
    && Number.isInteger(occupancy?.capacity) && occupancy.capacity > 0;
  let color = 'unknown';
  let label = 'OcupaciÃ³n sin datos';
  if (known) {
    if (occupancy.aboard >= occupancy.capacity) [color, label] = ['red', 'Lleno'];
    else if (occupancy.aboard / occupancy.capacity >= 0.6) [color, label] = ['yellow', 'OcupaciÃ³n media'];
    else [color, label] = ['green', 'Disponible'];
  }
  return <span className={'occupancy-signal ' + color}><span aria-hidden="true" />{label}</span>;
}
function PublicFleet({
  user
}) {
  const st = useStore(s => s),
    [remote, S] = useState([]),
    [state, M] = useState('consultando'),
    [selected, U] = useState(''),
    refresh = useRef(() => {});
  useNow(5000);
  useEffect(() => {
    let done = false,
      active = null;
    const load = async () => {
      active?.abort();
      const c = active = new AbortController(),
        timer = setTimeout(() => c.abort(), 5000);
      try {
        const res = await fetch(relayOrigin() + '/api/live', {
          signal: c.signal
        });
        if (!res.ok) throw Error();
        const j = await res.json();
        if (!done) {
          S(j.units || []);
          M('servidor');
        }
      } catch {
        if (!done) M('local');
      } finally {
        clearTimeout(timer);
      }
    };
    refresh.current = load;
    load();
    const timer = setInterval(load, 5000);
    return () => {
      done = true;
      active?.abort();
      clearInterval(timer);
    };
  }, []);
  const lt = st.tripsByUnit[st.unit.id],
    lr = st.routes.find(r => r.id === lt?.routeId),
    preview = lr || st.routes.find(r => r.unidad === st.unit.id && r.builtin),
    hasRemote = state === 'servidor' && remote.length > 0,
    units = hasRemote ? remote : st.live ? [{
      id: st.unit.id,
      live: st.live,
      trail: st.trail,
      route: publicRoute(lr, lt, st),
      occupancy: lt && currentDriver(st)?.unidad === st.unit.id
        ? { aboard: onBoardCount(st), capacity: st.unit.capacidad } : null
    }] : [],
    bus = units.find(u => u.id === selected) || units[0];
  const mapRoute = bus?.route ? {
    ...bus.route,
    stopCounts: hasRemote ? bus.stopCounts || {} : bus.route.stopCounts || {}
  } : publicRoute(preview, null, st);
  const fresh = bus && Date.now() - bus.live.ts < 30000;
  if (user?.rol === 'estudiante') return (
    <section className="card public-map student-map">
      <div className="card-h">
        <h2>Transporte UNC</h2>
        <OccupancySignal occupancy={fresh ? bus.occupancy : null} />
      </div>
      {units.length > 1 && <label className="field">Unidad
        <select value={bus.id} onChange={e => U(e.target.value)}>
          {units.map(u => <option key={u.id} value={u.id}>{u.id}</option>)}
        </select>
      </label>}
      <p className="small student-bus-status">
        {bus && <b>{bus.id} Â· </b>}
        {bus ? (!fresh ? 'Ãšltima ubicaciÃ³n conocida' : bus.live.src === 'sim' ? 'UbicaciÃ³n simulada' : 'UbicaciÃ³n en vivo')
          : state === 'consultando' ? 'Buscando unidadesâ€¦'
          : state === 'local' ? 'UbicaciÃ³n no disponible' : 'Sin unidades activas'}
      </p>
      {mapRoute && <p className="small">
        <b>{mapRoute.nombre}</b>
        {bus?.route?.tripId && <> Â· {nextPublicStop(mapRoute)?.nombre || 'Final del recorrido'}</>}
      </p>}
      <MapView height={440} compact live={bus?.live || null} trail={bus?.trail || []}
        unitId={bus?.id} follow={!!bus} route={mapRoute} />
      <RouteLegend />
      {bus?.route?.stops && <details>
        <summary>Solicitar parada opcional</summary>
        <OptionalStopRequest key={bus.id + bus.route.tripId} user={user}
          bus={{...bus, route: mapRoute}} remote={hasRemote} onUpdate={() => refresh.current()} />
      </details>}
    </section>
  );
  return <div className="card public-map"><div className="card-h"><h2>Â¿DÃ³nde estÃ¡ mi bus?</h2><span className="chip mute">{hasRemote ? 'Servidor del piloto' : st.live ? 'Vista de este dispositivo' : state === 'servidor' ? 'Servidor sin unidades' : 'Vista local'}</span></div>{units.length > 0 && <label className="field">Unidad<select value={bus?.id || ''} onChange={e => U(e.target.value)}>{units.map(u => <option key={u.id} value={u.id}>{u.id}</option>)}</select></label>}{bus ? <><LiveStatus live={bus.live} /><p className="small">{bus.live.src === 'sim' ? 'DEMOSTRACIÃ“N Â· posiciÃ³n simulada' : fresh ? 'UbicaciÃ³n GPS de la tablet' : 'Ãšltima ubicaciÃ³n recibida; no estÃ¡ en vivo'}</p></> : <p className="muted">Sin unidades transmitiendo. Puedes explorar la ruta interna del IVIC.</p>}{mapRoute && <p><b>{mapRoute.nombre}</b>{bus?.route?.tripId && <><br />PrÃ³xima parada: {nextPublicStop(mapRoute)?.nombre || 'Final del recorrido'}</>}</p>}<MapView height={360} live={bus?.live || null} trail={bus?.trail || []} unitId={bus?.id} follow={!!bus} route={mapRoute} /><RouteLegend />{user?.rol === 'estudiante' && bus?.route?.stops && <OptionalStopRequest key={bus.id + bus.route.tripId} user={user} bus={{
      ...bus,
      route: mapRoute
    }} remote={hasRemote} onUpdate={() => refresh.current()} />}<p className="xs muted">Recorrido orientativo sobre vÃ­as OSM. Conexiones punteadas: acceso por confirmar. No se muestran datos personales de pasajeros.</p></div>;
}
function nextPublicStop(route) {
  const active = new Set([...(route.activeStopIds || []), ...routeStops(route).filter(p => !p.opcional || Number(route.stopCounts?.[p.id]) > 0).map(p => p.id)]);
  return routeStops(route).find(p => p.index >= route.nextStop && active.has(p.id));
}
function OptionalStopRequest({
  user,
  bus,
  remote,
  onUpdate
}) {
  const [pick, P] = useState(''),
    [busy, B] = useState(false),
    [msg, M] = useState('');
  const route = bus.route,
    stops = routeStops(route).filter(p => p.opcional && p.index >= route.nextStop),
    stale = Date.now() - bus.live.ts >= 30000;
  const submit = async stopId => {
    if (busy) return;
    B(true);
    M('');
    try {
      if (!remote) {
        const r = requestOptionalStop(route.id, stopId, user.id, route.tripId);
        M(r.msg);
        if (r.ok) P(stopId || '');
        return;
      }
      const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(relayOrigin() + '/api/stop-requests', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              unidad: bus.id,
              routeId: route.id,
              tripId: route.tripId,
              stopId,
              qr: makeToken(user)
            }),
            signal: controller.signal
          }),
          j = await res.json();
        if (!res.ok) throw Error(j.error || 'No se pudo solicitar la parada.');
        setState(s => ({
          ...s,
          stopRequests: (s.stopRequests || []).filter(q => !(q.userId === user.id && q.tripId === route.tripId)),
          remoteStopCounts: {
            ...(s.remoteStopCounts || {}),
            [route.tripId]: j.stopCounts || {}
          }
        }));
        P(stopId || '');
        M(stopId ? 'Solicitud enviada al conductor.' : 'Solicitud cancelada.');
        onUpdate();
      } finally {
        clearTimeout(timer);
      }
    } catch (e) {
      M(e.name === 'AbortError' ? 'Servidor no disponible. La solicitud no fue confirmada.' : e.message);
    } finally {
      B(false);
    }
  };
  return <section className="stop-request"><h3>Â¿En quÃ© parada opcional te quedas?</h3><p className="xs muted">Residencia, Biblioteca Marcel Roche y sede principal siempre se visitan. Una solicitud basta para incluir la parada en este recorrido.</p><label className="field">Mi destino opcional<select value={pick} onChange={e => P(e.target.value)} disabled={busy || stale}><option value="">Seleccionar parada</option>{stops.map(p => <option value={p.id} key={p.id}>{p.orden}. {p.nombre}</option>)}</select></label><div className="row wrap"><button className="btn primary" disabled={!pick || busy || stale} onClick={() => submit(pick)}>Solicitar parada</button><button className="btn" disabled={busy || stale} onClick={() => submit(null)}>Cancelar solicitud</button></div>{stale && <p className="small">La unidad no estÃ¡ transmitiendo. Espera una posiciÃ³n reciente.</p>}{msg && <p role="status">{msg}</p>}</section>;
}
function FleetAdmin() {
  const st = useStore(s => s),
    [adding, A] = useState(false);
  return <div className="col"><div className="card"><div className="card-h"><h2>ADMIN Â· Unidades y conductores</h2><button className="btn primary" onClick={() => A(!adding)}>Registrar conductor / unidad</button></div><p className="small muted">Asigna un conductor por unidad y exporta su configuraciÃ³n para cargarla en la tablet. El archivo incluye el padrÃ³n: entrÃ©galo solo al responsable de transporte.</p><div className="tbl-wrap"><table><thead><tr><th>Unidad</th><th>Placa</th><th>Capacidad</th><th>Conductor asignado</th><th>Recorrido</th><th>Tablet</th></tr></thead><tbody>{st.fleet.map(u => <tr key={u.id}><td>{u.id}</td><td>{u.placa || 'Pendiente'}</td><td>{u.capacidad}</td><td>{st.drivers.filter(d => d.unidad === u.id).map(d => d.nombre).join(', ') || 'Pendiente'}</td><td>{st.tripsByUnit[u.id]?.routeName || 'Sin recorrido activo'}</td><td><button className="btn sm" onClick={() => downloadTabletSetup(u.id)}>Preparar tablet {u.id}</button></td></tr>)}</tbody></table></div><p className="xs muted">La demo separa las vistas localmente. Para el despliegue se requieren roles institucionales y autenticaciÃ³n del servidor.</p></div>{adding && <div className="card"><DriverRegistration onDone={() => A(false)} /></div>}</div>;
}
function downloadTabletSetup(id) {
  const data = tabletSetup(id);
  if (!data) return;
  const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = 'tablet-' + id + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function ImportTabletSetup() {
  const [msg, M] = useState('');
  return <details className="card pass-page"><summary>Preparar esta tablet</summary><p className="small">Carga el archivo de configuraciÃ³n exportado desde ADMIN. Incluye conductor, unidad y padrÃ³n local; no se envÃ­a a Internet.</p><label className="field">Archivo de configuraciÃ³n<input type="file" accept="application/json,.json" onChange={async e => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        if (f.size > 10000000) {
          M('Archivo demasiado grande (mÃ¡ximo 10 MB).');
          return;
        }
        try {
          const r = importTabletSetup(JSON.parse(await f.text()));
          M(r.msg);
        } catch {
          M('No se pudo leer la configuraciÃ³n.');
        }
      }} /></label>{msg && <p role="status">{msg}</p>}</details>;
}

function CabinStops({route, trip, st}) {
  if (!route) return <p className="muted small">Selecciona una ruta para ver sus paradas.</p>;
  const stops = activeRouteStops(route, trip, st)
    .filter(stop => !trip || stop.index >= trip.nextStop).slice(0, 3);
  return <section className="cabin-stops" aria-label="Próximas paradas">
    <h3>Próximas paradas · {route.nombre}</h3>
    {stops.length ? <ol>{stops.map(stop => <li key={stop.id}>{stop.nombre}{stop.opcional && <span>Opcional</span>}</li>)}</ol> :
      <p className="small muted">Recorrido completado.</p>}
  </section>;
}
function StopRequestsQueue({ st, unit, trip, route }) {
  const activeTrips = activePassengerTripsForUnit(st, unit.id);
  const requested = activeTrips.filter(v => v.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA);
  const stops = route ? routeStops(route) : [];
  const orderMap = new Map(stops.map((s, idx) => [s.id, idx]));
  const groupedMap = new Map();
  for (const t of requested) {
    const k = t.parada_destino_id || "proxima";
    if (!groupedMap.has(k)) {
      groupedMap.set(k, {
        id: k,
        nombre: t.parada_destino_nombre || stops.find(s => s.id === k)?.nombre || "PrÃ³xima parada",
        count: 0,
        prioritario: false,
        order: orderMap.has(k) ? orderMap.get(k) : 999
      });
    }
    const g = groupedMap.get(k);
    g.count += 1;
    if (PRIORITY_PROFILES.has(t.perfil_tarifario)) g.prioritario = true;
  }
  const queue = Array.from(groupedMap.values()).sort((a, b) => a.order - b.order);

  return (
    <section className="cabin-occupancy" aria-label="Paradas solicitadas">
      <h3>Cola de Paradas Solicitadas</h3>
      {!queue.length ? (
        <p className="xs muted">Sin solicitudes de parada activas.</p>
      ) : (
        <ul className="col" style={{ listStyle: "none", padding: 0, margin: 0, gap: "8px" }}>
          {queue.map(q => (
            <li key={q.id} className="card" style={{ padding: "10px 12px" }}>
              <div className="row wrap">
                <div className="grow">
                  <strong className="small">Solicitud de parada en {q.nombre}</strong>
                  <div className="xs muted">
                    {q.count} pasajero(s) por bajar{q.prioritario ? " Â· Incluye cupo prioritario" : ""}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn sm primary"
                  disabled={!trip}
                  onClick={() => confirmarDescensoPorParada(unit.id, q.id === "proxima" ? null : q.id)}
                >
                  Confirmar Descenso (-{q.count})
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CabinOccupancy({ st, unit, trip, onReset }) {
  const now = useNow(30000);
  const { up, down } = adminDailyFlow(st, unit.id, now);
  const aboard = onBoardCount(st);
  const info = publicOccupancyInfo(aboard, unit.capacidad);
  const prio = priorityOccupiedCount(st, unit.id);
  return (
    <section className="cabin-occupancy">
      <h2>Aforo y Paradas</h2>
      <div className="cabin-count">
        <strong>{info.onb}</strong><span> / {info.cap} ocupados Â· Disponibles: {info.free}</span>
      </div>
      <span className={"chip " + (info.lvl === 2 ? "bad" : info.lvl === 1 ? "warn" : "ok")}>{info.label}</span>
      <Seats onb={aboard} cap={unit.capacidad} />
      <dl className="cabin-totals">
        <div><dt>Subidas hoy</dt><dd>{up.reduce((sum, count) => sum + count, 0)}</dd></div>
        <div><dt>Bajadas hoy</dt><dd>{down.reduce((sum, count) => sum + count, 0)}</dd></div>
        <div><dt>Prioritarios</dt><dd>{prio}</dd></div>
      </dl>
      <div className="row wrap cabin-actions">
        <button className="btn sm" disabled={!trip || !aboard} onClick={() => confirmarDescensoPorParada(unit.id, null, 1)}>Confirmar descenso (-1)</button>
        <button className="btn sm" disabled={!trip || !aboard} onClick={onReset}>Reiniciar aforo a 0</button>
      </div>
    </section>
  );
}

function AforoParadasPanel({ st, unit, trip, route, onReset }) {
  const aboard = onBoardCount(st);
  const info = publicOccupancyInfo(aboard, unit.capacidad);
  const prio = priorityOccupiedCount(st, unit.id);
  const [seatsInput, setSeatsInput] = useState(String(unit.capacidad || 32));
  const [editingSeats, setEditingSeats] = useState(false);
  const [seatMsg, setSeatMsg] = useState("");
  useEffect(() => { setSeatsInput(String(unit.capacidad || 32)); }, [unit.id, unit.capacidad]);

  return (
    <section className="col" aria-label="Aforo y Paradas">
      <div className="card">
        <div className="card-h">
          <h2>Aforo Transaccional en Vivo Â· {unit.id}</h2>
          <span className={"chip " + (info.lvl === 2 ? "bad" : info.lvl === 1 ? "warn" : "ok")}>{info.label}</span>
        </div>
        <p className="small">
          <strong>Ocupados: {info.onb} / {info.cap}</strong> | <strong>Disponibles: {info.free}</strong> Â· Cupos prioritarios ocupados: <strong>{prio}</strong>
        </p>
        <Seats onb={aboard} cap={unit.capacidad} />
        <p className="xs muted">
          Conteo determinÃ­stico sin cÃ¡maras 3D: +1 al validar QR/NFC Â· -1 al confirmar detenciÃ³n GPS (&le; 35 m y &le; 3 km/h por 4 s) o toque manual del conductor.
        </p>
        <div className="row wrap" style={{ marginTop: "8px" }}>
          <label className="small">
            Puestos de {unit.id} (16â€“40):{" "}
            <input
              type="number"
              min="16"
              max="40"
              disabled={!editingSeats}
              value={seatsInput}
              onChange={e => setSeatsInput(e.target.value)}
              style={{ width: "72px" }}
            />
          </label>
          {editingSeats ? (
            <button
              type="button"
              className="btn sm primary"
              onClick={() => {
                const n = setUnitSeats(unit.id, seatsInput);
                setSeatsInput(String(n));
                setEditingSeats(false);
                setSeatMsg(n + " puestos guardados");
              }}
            >
              Guardar puestos
            </button>
          ) : (
            <button type="button" className="btn sm" onClick={() => setEditingSeats(true)}>
              {unit.capacidad} puestos Â· Editar
            </button>
          )}
          {seatMsg && <span className="xs ok" role="status">{seatMsg}</span>}
        </div>
      </div>

      <div className="card">
        <StopRequestsQueue st={st} unit={unit} trip={trip} route={route} />
        <div className="row wrap" style={{ marginTop: "12px" }}>
          <button type="button" className="btn sm" disabled={!trip || !aboard} onClick={() => confirmarDescensoPorParada(unit.id, null, 1)}>
            Descenso manual / NFC (-1)
          </button>
          <button type="button" className="btn sm" disabled={!trip || !aboard} onClick={onReset}>
            Finalizar ciclo / Reiniciar a 0
          </button>
        </div>
      </div>
    </section>
  );
}
