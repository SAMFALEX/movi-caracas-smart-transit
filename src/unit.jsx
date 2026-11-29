// ============ Conductores y lector físico USB HID ============
const TAB_ID = uid();
// Motor de posición activo mientras está montada la consola del conductor.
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
        toast('Este dispositivo no ofrece GPS: se usa la posición simulada.', 'bad');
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
        if (mode === 'gps' || IS_APP) toast('GPS no disponible (' + (e.code === 1 ? 'permiso denegado' : e.code === 2 ? 'sin señal' : 'tiempo agotado') + '). Se usa la posición simulada.', 'bad');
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
  }}><h2>Registrar conductor y unidad</h2><div className="grid2">{[['nombre', 'Nombre del conductor'], ['cedula', 'Cédula'], ['licencia', 'Licencia'], ['unidad', 'Código de unidad'], ['placa', 'Placa'], ['capacidad', 'Capacidad'], ['pin', 'PIN local (4–8 números)']].map(([k, l]) => <label className="field" key={k}>{l}<input required={['nombre', 'cedula', 'unidad', 'pin'].includes(k)} value={f[k]} type={k === 'pin' ? 'password' : k === 'capacidad' ? 'number' : 'text'} inputMode={['cedula', 'pin'].includes(k) ? 'numeric' : undefined} min={1} max={120} onChange={e => F({
          ...f,
          [k]: e.target.value
        })} /></label>)}</div>{msg && <p role="alert">{msg}</p>}<button className="btn primary">Guardar conductor</button><p className="xs muted">Acceso local de demostración. El piloto requiere cuentas y permisos en el servidor.</p></form>;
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
    }}><label className="field">Conductor<select value={id} onChange={e => I(e.target.value)}>{drivers.map(d => <option value={d.id} key={d.id}>{d.nombre} · {d.unidad}</option>)}</select></label><label className="field">PIN<input type="password" inputMode="numeric" value={pin} onChange={e => P(e.target.value)} required /></label>{msg && <p role="alert">{msg}</p>}<button className="btn primary">Entrar como conductor</button></form>{drivers.some(d => d.ejemplo) && <p className="small muted">Prueba: Conductor de demostración · PIN 2468.</p>}<p className="small">ADMIN registra y asigna los conductores a cada unidad.</p></div>;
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
  return <div className="scanner-strip"><div className="row wrap"><Ic n="ScanLine" /><b>FRM-9300D · USB HID</b><span className={'chip ' + (armed ? 'ok' : 'mute')}>{armed ? 'Escucha preparada' : 'En pausa'}</span><button className="btn sm" onClick={() => A(true)}>Activar lector</button><button className="btn sm" disabled={!armed} onClick={() => A(false)}>Pausar lector</button></div><details><summary>Entrada USB y prueba de lectura</summary><label className="field">Campo del lector USB<input ref={ref} aria-label="Campo del lector USB" inputMode="none" autoComplete="off" spellCheck="false" maxLength={2048} disabled={!armed} onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            read();
          }
        }} /></label><p className="xs muted">Conecta mediante OTG y configura el sufijo Enter. Con el lector activo puedes consultar el mapa; no se interceptan campos de otros formularios. La app no detecta la conexión física del equipo.</p><div className="row wrap"><select aria-label="Persona de prueba" value={pick} onChange={e => P(e.target.value)}><option value="">Seleccionar persona</option>{users.map(u => <option key={u.id} value={u.id}>{fullName(u)}</option>)}</select><button className="btn sm" disabled={!pick} onClick={() => {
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
  return <div className="card"><h2>Rutas asignadas a mi unidad</h2>{routes.length ? routes.map(r => <div className="route-entry" key={r.id}><b>{r.nombre}</b><p>{r.hora || 'Horario pendiente'} · {r.paradas.length} paradas</p><ol className="route-stop-list">{routeStops(r).map(p => <li key={p.id}><b>{p.nombre}</b><span className={"stop-type " + (p.opcional ? "optional" : "fixed")}>{p.opcional ? "Opcional" : "Fija"}</span></li>)}</ol>{r.indicaciones && <p>{r.indicaciones}</p>}</div>) : <p className="muted">Sin rutas cargadas. No se ha inventado ningún recorrido de la UNC.</p>}<details><summary>Cargar recorrido del documento UNC</summary><form className="col" onSubmit={e => {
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
          })} /></label><label className="field">Paradas, una por línea<textarea rows={5} required value={f.paradas} onChange={e => F({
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
    [internalDriver, setInternalDriver] = useState(null),
    [cameraRevision, setCameraRevision] = useState(0);
  const activeTrip = d && st.tripsByUnit[d.unidad];
  const camera = useCabinDisplay(d?.unidad || null, Boolean(activeTrip), tab === 'mapa');
  const result=scanQueue[0]||null;
  useEffect(()=>{if(!result)return;const timer=setTimeout(()=>setScanQueue(q=>q.slice(1)),1000);return ()=>clearTimeout(timer);},[result]);
  useEffect(()=>{setScanQueue([]);setInternalDriver(null);},[st.driverSession]);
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
  return <div className="col driver-console">{trip && <><PositionEngine /><TelemetrySender /></>}<RelaySettings /><div className="hero-card driver-hero"><Ridge /><div className="row wrap"><div className="grow"><span className="eyebrow">Conductor · {d.nombre}</span><h1>{unit.id} · {unit.modelo}</h1><span className="chip glass">{unit.placa || 'Placa por cargar'}</span></div><button type="button" className="btn onhero" onClick={() => setInternalDriver(d.id)}>Acceso interno</button><button className="btn onhero" onClick={logoutDriver}>Cerrar sesión</button></div></div><div className="row wrap driver-controls"><select aria-label="Ruta del recorrido" disabled={!!trip} value={trip?.routeId || routeId} onChange={e => R(e.target.value)}><option value="">Prueba sin ruta asignada</option>{routes.map(r => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>{trip ? <button className="btn" onClick={endTrip}>Finalizar ruta</button> : <button className="btn primary" onClick={() => {
        const r = startTrip(routeId || null);
        if (!r.ok) toast(r.msg, 'bad');
      }}>Iniciar ruta</button>}<button className="btn driver-advance" disabled={!route||!nextRouteStop(route,trip,st)} onClick={advanceDriverStop}><Ic n="ChevronsRight"/>Siguiente parada</button><span className="chip mute">{trip ? trip.routeName : 'Sin recorrido activo'}</span><LiveStatus live={st.live} /></div><HidReader onRead={scan} />{result&&<div className={'driver-scan-flash '+(result.resultado==='ok'?'approved':'rejected')} role="status" aria-live="polite" aria-atomic="true"><span className="scan-flash-icon"><Ic n={result.resultado==='ok'?'CheckCircle2':'AlertTriangle'} s={36}/></span><div><span className="scan-flash-state">{RESULT_INFO[result.resultado]?.t||'Lectura recibida'}</span><strong>{result.nombre||result.motivo||'No se pudo identificar el pase'}</strong></div></div>}<div className="tabs driver-tabs">{[['mapa', 'Mapa en vivo'], ['ingresos', 'Ingresos'], ['rutas', 'Mis rutas'], ['usb','Cámaras USB']].map(([k, l]) => <button className="tab" key={k} aria-selected={tab === k} onClick={() => T(k)}>{l}</button>)}</div>{tab === 'usb' && <UsbPanel key={unit.id} unit={unit}/>}{tab === 'mapa' && <><div className="card driver-map"><div className="card-h"><h2>Ubicación de mi tablet / bus</h2><div className="row wrap"><button className="btn sm" onClick={() => setUnitGps('gps')}>Usar GPS de la tablet</button><button className="btn sm" onClick={() => setUnitGps('sim')}>Simular posición</button></div></div><MapView height={460} live={st.live} trail={st.trail} unitId={unit.id} follow route={publicRoute(previewRoute, route ? trip : null, st)} /><RouteLegend /><CabinStops route={previewRoute} trip={route ? trip : null} st={st} /><p className="xs muted">{st.live?.src === 'gps' ? 'Posición real reportada por la tablet.' : 'Posición SIMULADA en el campus; no representa un viaje real.'} El trazo de ruta es orientativo sobre vías OSM; las conexiones punteadas requieren validar el acceso.</p></div><aside className="card driver-next"><CabinOccupancy st={st} unit={unit} trip={trip} onReset={() => setResetTrip(trip.id)} />{IS_APP ? <NativeCameraPanel unitId={unit.id} status={camera} /> :
  <CabinCamera key={unit.id + cameraRevision} unitId={unit.id} />}</aside></>}{tab === 'rutas' && <section className="driver-routes"><DriverRoutes routes={routes} /></section>} {tab === 'ingresos' && <div className="card driver-history"><div className="card-h"><h2>Ingresos de {unit.id}</h2><label><input type="checkbox" checked={all} onChange={e => A(e.target.checked)} /> Incluir recorridos anteriores</label></div><p>{rows.filter(b => b.resultado === 'ok').length} abordajes válidos · {rows.filter(b => b.resultado === 'duplicado').length} lecturas repetidas</p><div className="tbl-wrap"><table><thead><tr>{['Fecha / hora', 'Persona', 'Cédula', 'Perfil', 'Carnet / carrera', 'Resultado'].map(l => <th key={l}>{l}</th>)}</tr></thead><tbody>{rows.slice().reverse().map(b => <tr key={b.id}><td>{fdate(b.ts)}</td><td>{b.nombre || 'No identificado'}</td><td>{b.cedula || '—'}</td><td>{ROLES[b.rol]?.label || '—'}</td><td>{b.carnet} {b.carrera}</td><td><ResultChip r={b.resultado} /></td></tr>)}</tbody></table></div>{!rows.length && <p className="empty">Sin lecturas en este recorrido.</p>}</div>}{internalDriver === d.id && <InternalAdminAccess driverId={d.id} unitId={unit.id} onClose={() => {
    setInternalDriver(null);
    setCameraRevision(value => value + 1);
  }} />}{resetTrip && <Modal title="Reiniciar aforo a 0" onClose={() => setResetTrip(null)}><p>Se corrige el total a bordo y se conserva el historial de subidas y bajadas.</p><div className="row wrap"><button className="btn" onClick={() => setResetTrip(null)}>Cancelar</button><button className="btn primary" onClick={() => { resetCabinOccupancy(resetTrip); setResetTrip(null); }}>Confirmar reinicio</button></div></Modal>}<div className="note driver-note"><Ic n="Info" /><span>Los ingresos se guardan en esta tablet. El lector permanece activo en el mapa mientras la app está abierta; no opera con la pantalla bloqueada.</span></div></div>;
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
        toast('Configuración guardada. El envío se intentará con la siguiente posición.');
      } catch {
        toast('Indica una dirección HTTP(S) válida.', 'bad');
      }
    }}><label className="field">Servidor del piloto<input type="url" required value={url} onChange={e => U(e.target.value)} placeholder="https://transporte.unc.example" /></label><label className="field">Token de esta unidad<input type="password" value={token} onChange={e => T(e.target.value)} autoComplete="off" /></label><button className="btn">Guardar conexión</button><p className="small muted">El servidor debe tener un token distinto por unidad. Se conserva solo durante esta sesión del navegador. En teléfonos, el GPS requiere HTTPS y permiso de ubicación.</p></form></details>;
}
function TelemetrySender() {
  const live = useStore(s => s.live),
    trip = useStore(s => s.trip),
    unitId = useStore(s => s.unit.id),
    latest = useRef({
      live,
      trip
    }),
    [status, S] = useState('Esperando posición de la tablet');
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
        S('Envío local · servidor sin configurar');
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
        if (!stopped) S('Sincronización OK · ' + hhmmss(Date.now()));
      } catch {
        if (!stopped) S('Cola offline: 1 posición pendiente');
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
function DriverRouteOverview({route,trip,st}){if(!route)return null;const stops=routeStops(route),active=activeRouteStops(route,trip,st),geo=active.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lng));let metres=0;for(let i=1;i<geo.length;i++){const a=geo[i-1],b=geo[i],path=window.IVIC_ROAD_PATHS?.pairs[a.id+':'+b.id]?.path;if(path){metres+=hav([a.lat,a.lng],path[0])+hav(path[path.length-1],[b.lat,b.lng]);for(let j=1;j<path.length;j++)metres+=hav(path[j-1],path[j]);}else metres+=hav([a.lat,a.lng],[b.lat,b.lng]);}return <section className="route-overview"><div className="route-overview-title"><Ic n="Route" s={26}/><div><span>{trip?'Ruta activa':'Ruta seleccionada'}</span><b>{route.nombre}</b></div></div><div className="route-endpoints"><div><span>Origen</span><b>{stops[0]?.nombre||'Por definir'}</b></div><div><span>Destino</span><b>{stops[stops.length-1]?.nombre||'Por definir'}</b></div></div><div className="route-metrics"><div><Ic n="Users" s={20}/><b>{onBoardCount(st)}</b><span>Pasajeros</span></div><div><Ic n="MapPin" s={20}/><b>{active.length}</b><span>Paradas activas</span></div><div><Ic n="Milestone" s={20}/><b>{geo.length>1?(metres/1000).toFixed(1):'—'}</b><span>km aprox.</span></div></div></section>;}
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
  return <><h2>{trip ? 'Próxima parada' : 'Vista previa de ruta'}</h2><h3>{trip ? next?.nombre || 'Recorrido completado' : route.nombre}</h3>{trip && <button className="btn route-next-action" disabled={!next} onClick={advanceDriverStop}>Marcar llegada y avanzar</button>}<p className="xs muted">{trip ? 'Avance manual de paradas.' : 'Inicia un recorrido con esta ruta para recibir solicitudes.'}</p><RouteLegend /><details><summary>{stops.length} paradas · {stops.filter(p => p.opcional).length} opcionales</summary><ol className="route-stop-list">{stops.map(p => {
          const count = stopRequestCount(route, trip, p.id, st),
            passed = trip && p.index < trip.nextStop;
          return <li key={p.id} className={passed ? 'passed' : p.id === next?.id ? 'next-stop' : ''}><b>{p.nombre}</b><span className={'stop-type ' + (p.opcional ? 'optional' : 'fixed')}>{passed ? 'Visitada / superada' : !p.opcional ? 'Fija' : count ? count + ' solicitud(es)' : 'Opcional · se omite'}</span></li>;
        })}</ol></details></>;
}
function OccupancySignal({occupancy}) {
  const known = Number.isInteger(occupancy?.aboard) && occupancy.aboard >= 0
    && Number.isInteger(occupancy?.capacity) && occupancy.capacity > 0;
  let color = 'unknown';
  let label = 'Ocupación sin datos';
  if (known) {
    if (occupancy.aboard >= occupancy.capacity) [color, label] = ['red', 'Lleno'];
    else if (occupancy.aboard / occupancy.capacity >= 0.6) [color, label] = ['yellow', 'Ocupación media'];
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
        {bus && <b>{bus.id} · </b>}
        {bus ? (!fresh ? 'Última ubicación conocida' : bus.live.src === 'sim' ? 'Ubicación simulada' : 'Ubicación en vivo')
          : state === 'consultando' ? 'Buscando unidades…'
          : state === 'local' ? 'Ubicación no disponible' : 'Sin unidades activas'}
      </p>
      {mapRoute && <p className="small">
        <b>{mapRoute.nombre}</b>
        {bus?.route?.tripId && <> · {nextPublicStop(mapRoute)?.nombre || 'Final del recorrido'}</>}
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
  return <div className="card public-map"><div className="card-h"><h2>¿Dónde está mi bus?</h2><span className="chip mute">{hasRemote ? 'Servidor del piloto' : st.live ? 'Vista de este dispositivo' : state === 'servidor' ? 'Servidor sin unidades' : 'Vista local'}</span></div>{units.length > 0 && <label className="field">Unidad<select value={bus?.id || ''} onChange={e => U(e.target.value)}>{units.map(u => <option key={u.id} value={u.id}>{u.id}</option>)}</select></label>}{bus ? <><LiveStatus live={bus.live} /><p className="small">{bus.live.src === 'sim' ? 'DEMOSTRACIÓN · posición simulada' : fresh ? 'Ubicación GPS de la tablet' : 'Última ubicación recibida; no está en vivo'}</p></> : <p className="muted">Sin unidades transmitiendo. Puedes explorar la ruta interna del IVIC.</p>}{mapRoute && <p><b>{mapRoute.nombre}</b>{bus?.route?.tripId && <><br />Próxima parada: {nextPublicStop(mapRoute)?.nombre || 'Final del recorrido'}</>}</p>}<MapView height={360} live={bus?.live || null} trail={bus?.trail || []} unitId={bus?.id} follow={!!bus} route={mapRoute} /><RouteLegend />{user?.rol === 'estudiante' && bus?.route?.stops && <OptionalStopRequest key={bus.id + bus.route.tripId} user={user} bus={{
      ...bus,
      route: mapRoute
    }} remote={hasRemote} onUpdate={() => refresh.current()} />}<p className="xs muted">Recorrido orientativo sobre vías OSM. Conexiones punteadas: acceso por confirmar. No se muestran datos personales de pasajeros.</p></div>;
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
  return <section className="stop-request"><h3>¿En qué parada opcional te quedas?</h3><p className="xs muted">Residencia, Biblioteca Marcel Roche y sede principal siempre se visitan. Una solicitud basta para incluir la parada en este recorrido.</p><label className="field">Mi destino opcional<select value={pick} onChange={e => P(e.target.value)} disabled={busy || stale}><option value="">Seleccionar parada</option>{stops.map(p => <option value={p.id} key={p.id}>{p.orden}. {p.nombre}</option>)}</select></label><div className="row wrap"><button className="btn primary" disabled={!pick || busy || stale} onClick={() => submit(pick)}>Solicitar parada</button><button className="btn" disabled={busy || stale} onClick={() => submit(null)}>Cancelar solicitud</button></div>{stale && <p className="small">La unidad no está transmitiendo. Espera una posición reciente.</p>}{msg && <p role="status">{msg}</p>}</section>;
}
function FleetAdmin() {
  const st = useStore(s => s),
    [adding, A] = useState(false);
  return <div className="col"><div className="card"><div className="card-h"><h2>ADMIN · Unidades y conductores</h2><button className="btn primary" onClick={() => A(!adding)}>Registrar conductor / unidad</button></div><p className="small muted">Asigna un conductor por unidad y exporta su configuración para cargarla en la tablet. El archivo incluye el padrón: entrégalo solo al responsable de transporte.</p><div className="tbl-wrap"><table><thead><tr><th>Unidad</th><th>Placa</th><th>Capacidad</th><th>Conductor asignado</th><th>Recorrido</th><th>Tablet</th></tr></thead><tbody>{st.fleet.map(u => <tr key={u.id}><td>{u.id}</td><td>{u.placa || 'Pendiente'}</td><td>{u.capacidad}</td><td>{st.drivers.filter(d => d.unidad === u.id).map(d => d.nombre).join(', ') || 'Pendiente'}</td><td>{st.tripsByUnit[u.id]?.routeName || 'Sin recorrido activo'}</td><td><button className="btn sm" onClick={() => downloadTabletSetup(u.id)}>Preparar tablet {u.id}</button></td></tr>)}</tbody></table></div><p className="xs muted">La demo separa las vistas localmente. Para el despliegue se requieren roles institucionales y autenticación del servidor.</p></div>{adding && <div className="card"><DriverRegistration onDone={() => A(false)} /></div>}</div>;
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
  return <details className="card pass-page"><summary>Preparar esta tablet</summary><p className="small">Carga el archivo de configuración exportado desde ADMIN. Incluye conductor, unidad y padrón local; no se envía a Internet.</p><label className="field">Archivo de configuración<input type="file" accept="application/json,.json" onChange={async e => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        if (f.size > 10000000) {
          M('Archivo demasiado grande (máximo 10 MB).');
          return;
        }
        try {
          const r = importTabletSetup(JSON.parse(await f.text()));
          M(r.msg);
        } catch {
          M('No se pudo leer la configuración.');
        }
      }} /></label>{msg && <p role="status">{msg}</p>}</details>;
}

function useCabinDisplay(unitId, active, preview) {
  const bridge = IS_APP ? window.MoviCamera : null;
  const [camera, setCamera] = useState(null);
  useEffect(() => {
    window.uncCabin = unitId ? (active ? 2 : 1) : 0;
    return () => { window.uncCabin = 0; };
  }, [unitId, active]);
  useEffect(() => {
    if (!unitId || !bridge) return;
    bridge.onmessage = event => {
      try {
        const status = JSON.parse(event.data);
        if (status.unit === unitId) setCamera(status);
      } catch {}
    };
    return () => {
      bridge.onmessage = null;
      bridge.postMessage(JSON.stringify({action:'leaveCabin'}));
    };
  }, [bridge, unitId]);
  useEffect(() => {
    if (!unitId || !bridge) return;
    bridge.postMessage(JSON.stringify({action:'cabin', unit:unitId, active, preview}));
  }, [bridge, unitId, active, preview]);

  useEffect(() => {
    if (!active || IS_APP || !globalThis.navigator?.wakeLock) return;
    let disposed = false;
    let lock = null;
    const keepOn = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const acquired = await navigator.wakeLock.request('screen');
        if (disposed) await acquired.release();
        else lock = acquired;
      } catch {}
    };
    keepOn();
    document.addEventListener('visibilitychange', keepOn);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', keepOn);
      lock?.release().catch(() => {});
    };
  }, [active]);
  return camera?.unit === unitId ? camera : null;
}

function openNativeCamera(unitId, link) {
  window.MoviCamera?.postMessage(JSON.stringify({action:'camera', unit:unitId, link}));
}

function NativeCameraPanel({unitId, status}) {
  const bridge = window.MoviCamera;
  return <section className="cabin-camera">
    <h2>Cámara EZVIZ · {unitId}</h2>
    <p className="small muted" role="status">{!bridge ? 'Actualiza el APK o Android System WebView para usar la cámara.' :
      status?.busy ? 'Hay otra unidad usando el conteo en esta tablet.' :
      status?.running ? status.stream : status?.linked ? 'Cámara vinculada' : 'Cámara sin vincular'}</p>
    {status?.frame && <img className="cabin-camera-thumbnail" src={'data:image/jpeg;base64,' + status.frame}
      alt="Vista en vivo de la puerta del autobús" />}
    {Number.isInteger(status?.occupants) && <p className="small">
      Aforo por cámara: <strong>{status.occupants}</strong> · Subidas: {status.up} · Bajadas: {status.down}
      {status.ir && ' · IR nocturno estimado'}
    </p>}
    <div className="row wrap cabin-actions">
      <button type="button" className="btn sm" disabled={!bridge || status?.running || status?.busy}
        onClick={() => openNativeCamera(unitId, true)}>Conectar cámara</button>
      <button type="button" className="btn sm" disabled={!bridge || status?.busy}
        onClick={() => openNativeCamera(unitId, false)}>Abrir visor y calibración</button>
    </div>
  </section>;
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

function CabinOccupancy({st, unit, trip, onReset}) {
  const now = useNow(30000);
  const {up, down} = adminDailyFlow(st, unit.id, now);
  const aboard = onBoardCount(st);
  return <section className="cabin-occupancy">
    <h2>{IS_APP && window.MoviCamera ? 'Aforo por QR' : 'Aforo actual'}</h2>
    <div className="cabin-count"><strong>{aboard}</strong><span> / {unit.capacidad} a bordo</span></div>
    <Seats onb={aboard} cap={unit.capacidad} />
    <dl className="cabin-totals">
      <div><dt>Subidas hoy</dt><dd>{up.reduce((sum, count) => sum + count, 0)}</dd></div>
      <div><dt>Bajadas hoy</dt><dd>{down.reduce((sum, count) => sum + count, 0)}</dd></div>
    </dl>
    <div className="row wrap cabin-actions">
      <button className="btn sm" disabled={!trip || !aboard} onClick={() => addBajada()}>Registrar bajada</button>
      <button className="btn sm" disabled={!trip || !aboard} onClick={onReset}>Reiniciar aforo a 0</button>
    </div>
  </section>;
}

const DEFAULT_COUNT_LINE = {points: [[.2, .55], [.8, .55]], inverted: false, url: ''};
const WEB_CAMERA_DEVICE = '192.168.43.27';
const WEB_CAMERA_CODE = 'PRUEBA';

function webCameraAddress(value) {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return false;
  const [a,b,c,d] = value.split('.').map(Number);
  return c <= 255 && d > 0 && d < 255 &&
    (a === 10 && b <= 255 || a === 192 && b === 168 || a === 172 && b >= 16 && b <= 31);
}

function webCameraCrossing(line, start, end) {
  const [[ax,ay],[bx,by]] = line.points;
  const dx = bx-ax, dy = by-ay, length = Math.hypot(dx,dy);
  if (length < .05) return null;
  const distance = ([x,y]) => (dx*(y-ay) - dy*(x-ax)) / length;
  const before = distance(start), after = distance(end);
  if (Math.abs(before) <= .025 || Math.abs(after) <= .025 || before*after >= 0) return null;
  const t = before/(before-after);
  const x = start[0]+(end[0]-start[0])*t, y = start[1]+(end[1]-start[1])*t;
  const onLine = ((x-ax)*dx + (y-ay)*dy) / (length*length);
  if (onLine < 0 || onLine > 1) return null;
  return (after > 0) !== line.inverted ? 'IN' : 'OUT';
}
function CabinCamera({unitId, canCalibrate = false}) {
  const key = 'unc-camera-line:' + unitId;
  const [saved, save] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) || DEFAULT_COUNT_LINE; }
    catch { return DEFAULT_COUNT_LINE; }
  });
  const [draft, edit] = useState(null);
  const [feed, setFeed] = useState('Reconectando');
  const [attempt, retry] = useState(0);
  const [linkForm, setLinkForm] = useState(null);
  const [motion, setMotion] = useState(null);
  const [position, setPosition] = useState(null);
  const [stats, setStats] = useState({up:0,down:0,aboard:0});
  const [night, setNight] = useState(false);
  const [outage, setOutage] = useState(false);
  const [notice, setNotice] = useState('');
  const sim = saved.simulated;
  const calibratable = canCalibrate || !!sim;
  const config = (calibratable && draft) || saved;
  const canvas = useRef();
  const drag = useRef(null);
  const [ratio, setRatio] = useState(16 / 9);

  useEffect(() => {
    if (!outage) return;
    const timer = setTimeout(() => { setOutage(false); setNotice('Conexión simulada restablecida.'); }, 1200);
    return () => clearTimeout(timer);
  }, [outage]);

  useEffect(() => {
    if (!motion || outage) return;
    const startTime = performance.now();
    const timer = setInterval(() => {
      const progress = Math.min(1, (performance.now()-startTime)/780);
      const x = motion.from[0] + (motion.to[0]-motion.from[0])*progress;
      const y = motion.from[1] + (motion.to[1]-motion.from[1])*progress;
      setPosition({x,y,id:motion.id});
      if (progress < 1) return;
      clearInterval(timer);
      const direction = webCameraCrossing(motion.line,motion.from,motion.to);
      if (direction) setStats(previous => ({
        up:previous.up+(direction === 'IN' ? 1 : 0),
        down:previous.down+(direction === 'OUT' ? 1 : 0),
        aboard:Math.max(0,previous.aboard+(direction === 'IN' ? 1 : -1))
      }));
      setNotice(direction === 'IN' ? 'Subida registrada por la cámara demo.' :
        direction === 'OUT' ? 'Bajada registrada por la cámara demo.' : 'Sin cruce válido. No se registró un evento.');
      setMotion(null); setPosition(null);
    }, 40);
    return () => clearInterval(timer);
  }, [motion, outage]);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d'), w = canvas.current.width, h = canvas.current.height;
    const [a, b] = config.points.map(([x,y]) => [x*w,y*h]);
    const dx = b[0]-a[0], dy = b[1]-a[1], len = Math.hypot(dx,dy) || 1;
    const direction = config.inverted ? -1 : 1;
    const nx = -dy/len * direction, ny = dx/len * direction;
    const mid = [(a[0]+b[0])/2,(a[1]+b[1])/2];
    ctx.clearRect(0,0,w,h);
    if (sim) {
      ctx.fillStyle = night ? '#18221e' : '#303b49'; ctx.fillRect(0,0,w,h);
      ctx.fillStyle = night ? '#526458' : '#596b80'; ctx.fillRect(.22*w,.05*h,.56*w,.90*h);
      ctx.fillStyle = night ? '#25372d' : '#263749'; ctx.fillRect(.26*w,.08*h,.48*w,.80*h);
      ctx.fillStyle = night ? '#777f75' : '#798da0';
      for (const y of [.29,.47,.67,.84]) ctx.fillRect(.27*w,y*h,.46*w,3);
      if (position) {
        const x = position.x*w, y = position.y*h;
        ctx.fillStyle = night ? '#c4d1be' : '#c5d9ee';
        ctx.beginPath(); ctx.arc(x,y-28,12,0,Math.PI*2); ctx.fill();
        ctx.fillRect(x-13,y-12,26,49);
        ctx.strokeStyle = '#87efae'; ctx.lineWidth = 3; ctx.strokeRect(x-21,y-44,42,86);
        ctx.fillStyle = '#e5ffec'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText('#' + position.id,x+25,y-24);
      }
    }
    ctx.strokeStyle = '#ffd994'; ctx.fillStyle = '#fff2cc'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    for (const [x,y] of [a,b]) {
      ctx.beginPath(); ctx.arc(x,y,8,0,Math.PI*2); ctx.fill();
    }
    ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('IN',mid[0]+24*nx,mid[1]+24*ny);
    ctx.fillText('OUT',mid[0]-24*nx,mid[1]-24*ny);
  }, [config, ratio, sim, night, position]);

  function storeDemo(e) {
    e.preventDefault();
    const address = linkForm.address.trim();
    if (!webCameraAddress(address) || linkForm.code.trim().toUpperCase() !== WEB_CAMERA_CODE) {
      setNotice('Usa una IP privada de prueba y el código PRUEBA.');
      return;
    }
    const next = {...saved,simulated:{address}};
    try { localStorage.setItem(key,JSON.stringify(next)); }
    catch { setNotice('No se pudo guardar la vinculación en este navegador.'); return; }
    save(next); setRatio(16/9); setLinkForm(null);
    setNotice('Cámara demo vinculada a ' + unitId + '.');
  }

  function movePerson(kind) {
    if (!sim || motion || outage || draft) return;
    const pairs = {up:[[.5,.22],[.5,.88]],down:[[.5,.88],[.5,.22]],bounce:[[.5,.42],[.5,.53]]};
    const [from,to] = pairs[kind];
    setNotice('');
    setMotion({from,to,line:saved,id:stats.up+stats.down+1});
  }

  function simulateOutage() {
    setMotion(null); setPosition(null); setNotice('Corte simulado. Reintentando conexión…'); setOutage(true);
  }

  function pointAt(e) {
    const box = e.currentTarget.getBoundingClientRect();
    return [(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height].map(value =>
      Math.round(Math.max(0,Math.min(1,value))*1000)/1000);
  }
  function updatePoint(index, point) {
    edit(current => current && ({...current, points: current.points.map((p,i) => i === index ? point : p)}));
  }
  function saveCalibration(e) {
    e.preventDefault();
    try {
      if (Math.hypot(draft.points[0][0]-draft.points[1][0],draft.points[0][1]-draft.points[1][1]) < .05) {
        toast('Separa los extremos de la línea antes de guardar.', 'bad');
        return;
      }
      const url = draft.url.trim();
      if (url) {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw Error();
      }
      const next = {...draft,url};
      localStorage.setItem(key, JSON.stringify(next));
      if (!sim && url !== saved.url) { setFeed('Reconectando'); setRatio(16/9); }
      save(next); edit(null);
      toast('Calibración guardada en esta tablet.');
    } catch {
      toast('Usa una URL de video HTTPS sin credenciales y comprueba el almacenamiento.', 'bad');
    }
  }
  return <section className="cabin-camera">
    <div className="row wrap"><h2 className="grow">Cámara de conteo · {unitId}</h2>
      {calibratable && <button className="btn sm" disabled={!!motion} aria-expanded={!!draft}
        onClick={() => edit(draft ? null : saved)}>Calibrar línea</button>}
    </div>
    <span className="chip mute">Simulación web</span>
    <p className="small muted">{sim ? (outage ? 'Reconectando · ' : 'Conectada · ') + sim.address +
      (night ? ' · IR simulado' : '') : saved.url ? feed : 'Sin cámara demo vinculada'}</p>
    <button type="button" className="btn sm" disabled={!!motion || !!draft}
      onClick={() => { setNotice(''); setLinkForm({address:sim?.address || '',code:''}); }}>Conectar cámara</button>
    {linkForm && <form className="col cabin-demo-link" onSubmit={storeDemo}>
      <p className="xs muted">La prueba se ejecuta en el navegador. Usa el código demo PRUEBA.</p>
      <button type="button" className="btn sm" onClick={() => setLinkForm({address:WEB_CAMERA_DEVICE,code:WEB_CAMERA_CODE})}>Buscar cámara demo</button>
      <label className="field">IP privada de prueba<input required value={linkForm.address}
        onChange={e => setLinkForm({...linkForm,address:e.target.value})} placeholder="192.168.43.27" /></label>
      <label className="field">Código demo<input required maxLength="6" autoComplete="off" value={linkForm.code}
        onChange={e => setLinkForm({...linkForm,code:e.target.value})} /></label>
      <div className="row wrap"><button className="btn primary">Probar y guardar</button>
        <button type="button" className="btn" onClick={() => setLinkForm(null)}>Cancelar</button></div>
    </form>}
    <div className={'cabin-frame'+(calibratable && draft ? ' calibrating' : '')} style={{aspectRatio: ratio}}>
      {!sim && saved.url && <video key={saved.url+attempt} src={saved.url} muted autoPlay playsInline
        onLoadedMetadata={e => { const {videoWidth:w,videoHeight:h} = e.currentTarget; if (w && h) setRatio(w/h); }}
        onPlaying={() => setFeed('Vista previa conectada')} onWaiting={() => setFeed('Reconectando')}
        onError={() => setFeed('Vista previa no disponible')} />}
      <canvas ref={canvas} width={640} height={Math.round(640/ratio)} aria-label="Línea virtual de conteo IN y OUT"
        onPointerDown={e => {
          if (!calibratable || !draft || drag.current) return;
          const p = pointAt(e), distance = ([x,y]) => Math.hypot((x-p[0])*ratio,y-p[1]);
          const distances = draft.points.map(distance);
          const index = distances[0] <= distances[1] ? 0 : 1;
          if (distances[index] > .13) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {id:e.pointerId,index};
        }}
        onPointerMove={e => {
          const moving = drag.current;
          if (draft && calibratable && moving?.id === e.pointerId) updatePoint(moving.index, pointAt(e));
        }}
        onLostPointerCapture={() => { drag.current = null; }} />
    </div>
    {sim && <>
      <dl className="cabin-totals cabin-demo-totals">
        <div><dt>Aforo cámara</dt><dd>{stats.aboard}</dd></div><div><dt>Subidas</dt><dd>{stats.up}</dd></div>
        <div><dt>Bajadas</dt><dd>{stats.down}</dd></div>
      </dl>
      <div className="row wrap cabin-actions">
        <button type="button" className="btn sm" disabled={outage || !!motion || !!draft} onClick={() => movePerson('up')}>Simular subida</button>
        <button type="button" className="btn sm" disabled={outage || !!motion || !!draft} onClick={() => movePerson('down')}>Simular bajada</button>
        <button type="button" className="btn sm" disabled={outage || !!motion || !!draft} onClick={() => movePerson('bounce')}>Probar rebote</button>
        <button type="button" className="btn sm" aria-pressed={night} onClick={() => setNight(!night)}>Modo IR</button>
        <button type="button" className="btn sm" disabled={outage} onClick={simulateOutage}>Simular corte</button>
      </div>
    </>}
    {notice && <p className="small" role="status">{notice}</p>}
    {!sim && saved.url && feed !== 'Vista previa conectada' && <button className="btn sm" onClick={() => { setFeed('Reconectando'); retry(attempt+1); }}>Reintentar video</button>}
    {calibratable && draft && <form className="col" onSubmit={saveCalibration}>
      <p className="xs muted">Arrastra los extremos o ajusta sus coordenadas normalizadas.</p>
      {draft.points.map((point, index) => <div className="cabin-point" key={index}>{point.map((value, axis) =>
        <label key={axis}>Punto {index+1} · {axis ? 'Y' : 'X'}<input type="range" min="0" max="1" step=".001"
          value={value} onChange={e => updatePoint(index, point.map((v,i) => i === axis ? Number(e.target.value) : v))} /></label>)}</div>)}
      <label><input type="checkbox" checked={draft.inverted} onChange={e => edit({...draft,inverted:e.target.checked})} /> Invertir IN/OUT</label>
      {canCalibrate && !sim && <label className="field">URL de vista previa HTTPS<input type="url" value={draft.url} onChange={e => edit({...draft,url:e.target.value})} /></label>}
      <button className="btn primary">Guardar calibración</button>
    </form>}
  </section>;
}
