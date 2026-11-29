// ============ Administración ============
function Modal({
  title,
  onClose,
  children,
  wide
}) {
  useEffect(() => {
    const k = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return <div className="modal-wrap" role="dialog" aria-modal="true" aria-label={title}><div className="sheet-bg" onClick={onClose} /><div className={'modal' + (wide ? ' wide' : '')}><div className="card-h"><h2>{title}</h2><button className="btn sm" type="button" onClick={onClose} aria-label="Cerrar"><Ic n="X" s={16} /></button></div>{children}</div></div>;
}
function InternalAdminAccess({driverId, unitId, onClose}) {
  const driverActive = useStore(s => currentDriver(s)?.id === driverId);
  const [unlocked, setUnlocked] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!driverActive) return null;
  const enter = async event => {
    event.preventDefault();
    if (busy) return;
    setMessage('');
    setBusy(true);
    try {
      if (await verifyInternalAccess(driverId, code.trim(), password)) {
        setCode('');
        setUnlocked(true);
      } else {
        setMessage('Código o contraseña incorrectos.');
      }
    } catch (error) {
      setMessage(error.message || 'No se pudo verificar el acceso.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  };
  return <Modal title={unlocked ? 'Administración interna' : 'Acceso interno'} wide={unlocked} onClose={onClose}>
    {unlocked ? <AdminPanel unitId={unitId} /> : <form className="col" onSubmit={enter}>
      <label className="field">Código de acceso<input value={code} onChange={e => setCode(e.target.value)}
        name="internal-code" autoComplete="username" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required /></label>
      <label className="field">Contraseña de administración<input type="password" value={password}
        onChange={e => setPassword(e.target.value)} name="internal-password" autoComplete="current-password" required /></label>
      {message && <p className="note warn" role="alert">{message}</p>}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Verificando…' : 'Entrar'}</button>
    </form>}
  </Modal>;
}

function AdminPanel({unitId}) {
  const [view, setView] = useState('operacion');
  const tabs = [['operacion','Operación'], ['conductores','Conductores'], ['usuarios','Usuarios'],
    ['bd','Base de datos UNC'], ['camara','Calibración']];
  return <div className="col">
    <nav className="tabs admin-tabs" aria-label="Administración interna">
      {tabs.map(([id,label]) => <button key={id} type="button" className="tab" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
    </nav>
    {(view === 'operacion' || view === 'conductores') && <AdminOperations view={view} />}
    {view === 'usuarios' && <AdminUsers />}
    {view === 'bd' && <AdminDB />}
    {view === 'camara' && (IS_APP ? <button type="button" className="btn" disabled={!window.MoviCamera}
      onClick={() => openNativeCamera(unitId, false)}>Calibrar cámara de {unitId}</button> :
      <CabinCamera unitId={unitId} canCalibrate />)}
  </div>;
}
function AdminDB() {
  const padron = useStore(s => s.padron);
  const meta = useStore(s => s.padronMeta);
  const [prev, setPrev] = useState(null);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const fileRef = useRef(null);
  const onFile = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setErr('');
    try {
      const r = await readPadronFile(f);
      if (!r.rows.length) {
        setErr('El archivo no tiene filas con cédula. Revisa que la primera fila tenga los nombres de las columnas.');
        return;
      }
      setPrev({
        ...r,
        file: f.name
      });
    } catch (x) {
      setErr(x.message);
    }
  };
  const apply = () => {
    setState(s => {
      const map = new Map(prev.rows.map(r => [r.cedula, r]));
      return {
        ...s,
        padron: prev.rows,
        padronMeta: {
          file: prev.file,
          ts: Date.now(),
          n: prev.rows.length,
          missing: prev.missing
        },
        users: s.users.map(u => {
          const p = map.get(normCed(u.cedula));
          return p ? {
            ...u,
            nombres: p.nombres || u.nombres,
            apellidos: p.apellidos || u.apellidos,
            carrera: p.carrera || u.carrera,
            semestre: p.semestre || u.semestre,
            carnet: p.carnet || u.carnet,
            rol: p.rol || u.rol,
            verificado: true
          } : {
            ...u,
            verificado: false
          };
        })
      };
    });
    toast('Base de datos UNC cargada: ' + prev.rows.length + ' personas.');
    setPrev(null);
  };
  return <div className="col" style={{
    gap: 16
  }}>
    <div className="card"><div className="card-h"><div><h2>Base de datos de la universidad</h2><p className="small muted" style={{
            marginTop: 4
          }}>Cuando se carga, el registro solo acepta cédulas de la UNC y la tablet muestra al chofer los datos básicos desde aquí.</p></div>
      <div className="row"><button className="btn primary" type="button" onClick={() => fileRef.current.click()}><Ic n="Upload" s={16} />Cargar CSV o JSON</button><input ref={fileRef} type="file" accept=".csv,.json,.txt,text/csv,application/json" hidden onChange={onFile} /></div></div>
      {meta ? <div className="note"><Ic n="Database" /><div><b>{meta.n} personas cargadas</b> desde «{meta.file}» el {fdate(meta.ts)}.{meta.missing && meta.missing.length ? ' Columnas no encontradas: ' + meta.missing.join(', ') + '.' : ''}<div className="row" style={{
            marginTop: 8
          }}>{confirmDel ? <><span className="small">¿Quitar la base de datos? Los registros vuelven a modo demostración.</span><button className="btn sm danger" type="button" onClick={() => {
                setState(s => ({
                  ...s,
                  padron: [],
                  padronMeta: null,
                  users: s.users.map(u => ({
                    ...u,
                    verificado: false
                  }))
                }));
                setConfirmDel(false);
                toast('Base de datos quitada.');
              }}>Quitar</button><button className="btn sm" type="button" onClick={() => setConfirmDel(false)}>Cancelar</button></> : <button className="btn sm danger" type="button" onClick={() => setConfirmDel(true)}><Ic n="Trash2" s={15} />Quitar base de datos</button>}</div></div></div> : <div className="empty">Aún no se ha cargado la base de datos de la UNC. Mientras tanto, la demo acepta registros libres y los marca como «Demo».</div>}
      {err && <div className="note warn" style={{
        marginTop: 10
      }}><Ic n="AlertTriangle" /><span>{err}</span></div>}
    </div>
    {prev && <div className="card"><div className="card-h"><h2>Vista previa · {prev.file}</h2><div className="row"><button className="btn" type="button" onClick={() => setPrev(null)}>Cancelar</button><button className="btn primary" type="button" onClick={apply}><Ic n="Check" s={16} />Usar estos {prev.rows.length} registros</button></div></div>
      {prev.missing.length > 0 && <div className="note warn" style={{
        marginBottom: 10
      }}><Ic n="AlertTriangle" /><span>No se encontraron estas columnas: {prev.missing.join(', ')}. Se dejarán vacías.</span></div>}
      <div className="tbl-wrap"><table><thead><tr>{PADRON_COLS.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{prev.rows.slice(0, 8).map((r, i) => <tr key={i}>{PADRON_COLS.map(c => <td key={c}>{c === 'estatus' ? r.activo ? 'activo' : 'inactivo' : r[c]}</td>)}</tr>)}</tbody></table></div>
      {prev.rows.length > 8 && <p className="xs muted" style={{
        marginTop: 8
      }}>Y {prev.rows.length - 8} filas más.</p>}</div>}
    <div className="card"><h2>Formato esperado</h2><p className="small muted" style={{
        margin: '4px 0 10px'
      }}>Primera fila con los nombres de las columnas. Se reconocen sinónimos comunes (por ejemplo «ci», «nombre», «programa», «status»).</p>
      <div className="tbl-wrap"><table><thead><tr><th>Columna</th><th>Uso</th><th>Ejemplo</th></tr></thead><tbody>
        {[['cedula', 'Obligatoria. Identifica a la persona en el QR', '28456123'], ['carnet', 'Se muestra al chofer', 'UNC-2023-0412'], ['nombres', 'Datos básicos', 'Andrea'], ['apellidos', 'Datos básicos', 'Salas Pérez'], ['rol', 'estudiante, administrativo o docente', 'estudiante'], ['carrera', 'Carrera o dependencia', 'Ingeniería en Inteligencia Artificial'], ['semestre', 'Semestre o trayecto', '5'], ['estatus', 'activo / inactivo: los inactivos no pueden abordar', 'activo'], ['correo', 'Opcional', 'andrea@unc.edu.ve']].map(r => <tr key={r[0]}><td className="mono">{r[0]}</td><td className="wrapc">{r[1]}</td><td className="mono">{r[2]}</td></tr>)}
      </tbody></table></div>
      <pre className="mono xs" style={{
        background: 'var(--sunk)',
        border: '1px solid var(--line)',
        borderRadius: 10,
        padding: 10,
        marginTop: 10,
        overflowX: 'auto'
      }}>cedula,carnet,nombres,apellidos,rol,carrera,semestre,estatus,correo{'\n'}28456123,UNC-2023-0412,Andrea,Salas Pérez,estudiante,Ingeniería en Inteligencia Artificial,5,activo,</pre>
    </div>
  </div>;
}

const adminClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function adminDailyFlow(st, unitId, now = Date.now()) {
  const day = adminClock.format(now).slice(0, 10);
  const up = Array(24).fill(0), down = Array(24).fill(0);
  const add = (hours, ts, count) => {
    if (!Number.isFinite(ts)) return;
    const when = adminClock.format(ts);
    if (when.startsWith(day)) hours[Number(when.slice(11, 13))] += count;
  };
  for (const b of st.boardings) {
    if (b.unidad === unitId && b.resultado === 'ok' && !b.ejemplo) add(up, b.ts, 1);
  }
  const trips = new Map(st.trips.map(t => [t.id,t]));
  for (const trip of Object.values(st.tripsByUnit)) trips.set(trip.id,trip);
  for (const trip of trips.values()) {
    if (trip.unidad !== unitId) continue;
    for (const exit of trip.salidas || []) add(down, exit.ts, exit.count);
  }
  return {day, up, down};
}

function AdminOperations({view}) {
  const st = useStore(s => s);
  const [units, setUnits] = useState([]);
  const [privateData, setPrivateData] = useState(null);
  const [token, setToken] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [feed, setFeed] = useState('Consultando servidor…');
  const [access, setAccess] = useState('');
  const [selected, setSelected] = useState('');
  const now = useNow(5000);

  useEffect(() => {
    let disposed = false;
    let active;
    async function poll() {
      active?.abort();
      active = new AbortController();
      const {signal} = active;
      const read = async (path, headers) => {
        const response = await fetch(relayOrigin() + path,{signal,headers,cache:'no-store'});
        const data = await response.json();
        if (!response.ok) throw Error(data.error || 'Servidor no disponible');
        return data;
      };
      const results = await Promise.allSettled([
        read('/api/live'),
        token ? read('/api/admin/operations',{Authorization:'Bearer '+token}) : Promise.resolve(null)
      ]);
      if (disposed || signal.aborted) return;
      const [live, ops] = results;
      if (live.status === 'fulfilled') {
        setUnits(live.value.units || []);
        setFeed('Servidor conectado');
      } else setFeed('Sin conexión con el servidor · se conserva la última posición recibida');
      setPrivateData(ops.status === 'fulfilled' ? ops.value : null);
      setAccess(ops.status === 'rejected' ? ops.reason.message : '');
    }
    poll();
    const timer = setInterval(poll,5000);
    return () => {disposed = true; clearInterval(timer); active?.abort();};
  },[token]);

  const byUnit = new Map(units.map(unit => [unit.id,unit]));
  if (st.live?.unidad && (byUnit.get(st.live.unidad)?.live.ts || 0) < st.live.ts) {
    const id = st.live.unidad;
    const trip = st.tripsByUnit[id];
    const capacity = st.fleet.find(unit => unit.id === id)?.capacidad;
    const inCount = trip ? st.boardings.filter(b => b.unidad === id && b.tripId === trip.id && b.resultado === 'ok').length : 0;
    byUnit.set(id,{id,live:st.live,
      route:trip ? {nombre:trip.routeName} : null,
      occupancy:trip && capacity ? {aboard:Math.max(0,inCount - (trip.bajadas || 0)),capacity} : null,
      local:true});
  }
  const connected = [...byUnit.values()].filter(unit => now - unit.live.ts < 30000);
  const fleet = connected.map(unit => {
    const reported = privateData?.units.find(entry => entry.id === unit.id)?.driverId;
    const assigned = st.drivers.filter(driver => driver.unidad === unit.id);
    const activeDriver = st.drivers.find(driver => driver.id === (st.tripsByUnit[unit.id]?.conductorId || reported));
    return {...unit,driverName:activeDriver?.nombre || assigned.map(driver => driver.nombre).join(', ') || 'Sin conductor registrado'};
  });
  const day = adminClock.format(now).slice(0,10);
  const flows = new Map(st.fleet.map(unit => [unit.id,adminDailyFlow(st,unit.id,now)]));
  for (const entry of privateData?.units || []) {
    if (entry.flow.day === day && !byUnit.get(entry.id)?.local) flows.set(entry.id,entry.flow);
  }
  const hours = Array.from({length:24},(_,hour) => ({
    hour,
    up:[...flows.values()].reduce((sum,flow) => sum + flow.up[hour],0),
    down:[...flows.values()].reduce((sum,flow) => sum + flow.down[hour],0)
  }));
  const totalUp = hours.reduce((sum,hour) => sum + hour.up,0);
  const totalDown = hours.reduce((sum,hour) => sum + hour.down,0);
  const maxFlow = Math.max(...hours.map(hour => hour.up+hour.down));
  const peak = maxFlow ? hours.filter(hour => hour.up+hour.down === maxFlow).map(hour => adminHour(hour.hour)).join(', ') : 'Sin movimientos';
  const routeTotals = new Map();
  for (const unit of fleet) {
    if (!unit.route?.nombre || !unit.occupancy) continue;
    const name = unit.route.nombre;
    const total = routeTotals.get(name) || {sum:0, units:0};
    total.sum += unit.occupancy.aboard / unit.occupancy.capacity;
    total.units++;
    routeTotals.set(name,total);
  }
  const average = [...routeTotals].map(([name,total]) => [name,Math.round(total.sum / total.units * 100),total.units]);

  if (view === 'conductores') return <AdminDrivers state={st} byUnit={byUnit} now={now} />;
  return <div className="col admin-operations">
    <section className="card">
      <div className="card-h"><h2>Flujo de pasajeros · {day}</h2>
        <button className="btn sm" onClick={() => exportAdminMetrics(day,st.users.length,hours,average)}>Exportar CSV</button>
      </div>
      <div className="admin-kpis">
        <div><span>Usuarios registrados en este dispositivo</span><b>{st.users.length}</b></div>
        <div><span>Subidas hoy</span><b>{totalUp}</b></div>
        <div><span>Bajadas registradas hoy</span><b>{totalDown}</b></div>
        <div><span>Horas pico</span><b>{peak}</b></div>
      </div>
      <p className="xs muted">Hora de Caracas. {privateData ? 'Incluye los reportes de las tablets sincronizadas.' : 'Flujo registrado en este dispositivo.'} Las lecturas de prueba durante un recorrido también cuentan.</p>
      <AdminFlowChart hours={hours} />
      <h3>Ocupación promedio actual por ruta</h3>
      {average.length ? <ul>{average.map(([name,percent,count]) => <li key={name}>{name} · {percent}% ({count} unidades con aforo)</li>)}</ul> : <p className="small muted">Sin unidades activas con aforo y ruta asignada.</p>}
    </section>
    <section className="card">
      <div className="card-h"><h2>Mapa de flota · {fleet.length} en línea</h2><span className="xs muted">{feed}</span></div>
      <MapView height={390} compact fleet={fleet} onPickUnit={setSelected} />
      {fleet.length === 0 && <p className="small muted">Esperando posiciones recientes de las unidades.</p>}
      <div className="tbl-wrap"><table><thead><tr><th>Unidad</th><th>Conductor</th><th>Velocidad</th><th>GPS</th><th>Aforo a bordo</th></tr></thead>
        <tbody>{fleet.map(unit => <tr key={unit.id} className={unit.id === selected ? 'admin-unit-selected' : ''}>
          <td>{unit.id}</td><td>{unit.driverName}</td><td>{unit.live.speed == null ? '—' : Math.round(unit.live.speed * 3.6) + ' km/h'}</td>
          <td>{hhmmss(unit.live.ts)} · {unit.live.src === 'sim' ? 'Simulado' : 'Real'}</td>
          <td>{unit.occupancy ? unit.occupancy.aboard + ' / ' + unit.occupancy.capacity : 'Sin datos'}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <details className="card">
      <summary>Sincronización de tablets · JSON recientes</summary>
      <form className="row wrap" onSubmit={event => {event.preventDefault();setPrivateData(null);setToken(keyInput.trim());setKeyInput('');}}>
        <label className="field">Clave operativa del servidor<input type="password" autoComplete="off" value={keyInput} onChange={event => setKeyInput(event.target.value)} /></label>
        <button className="btn" disabled={!keyInput.trim()}>Conectar</button>
        {token && <button type="button" className="btn" onClick={() => {setToken('');setPrivateData(null);setAccess('');}}>Desconectar</button>}
      </form>
      <p className="small muted">{access || (privateData ? 'Últimos 30 reportes aceptados por el servidor.' : 'Introduce la clave configurada como PILOT_ADMIN_TOKEN para consultar los reportes.')}</p>
      {privateData && <pre className="admin-json">{JSON.stringify(privateData.logs,null,2)}</pre>}
    </details>
  </div>;
}

function adminHour(hour) {
  return String(hour).padStart(2,'0') + ':00';
}

function AdminFlowChart({hours}) {
  const scale = Math.max(1,...hours.flatMap(hour => [hour.up,hour.down]));
  return <div className="admin-flow">
    <h3>Movimientos por hora</h3>
    <p className="xs muted">Vinotinto: subidas · Azul: bajadas</p>
    <ol aria-label="Subidas y bajadas por hora">
      {hours.map(hour => <li key={hour.hour} aria-label={adminHour(hour.hour) + ', ' + hour.up + ' subidas, ' + hour.down + ' bajadas'}
        title={adminHour(hour.hour) + ' · ' + hour.up + ' subidas · ' + hour.down + ' bajadas'}>
        <div className="admin-bars" aria-hidden="true"><i style={{height:(hour.up / scale * 100)+'%'}} /><i style={{height:(hour.down / scale * 100)+'%'}} /></div>
        <span aria-hidden="true">{hour.hour % 3 === 0 ? String(hour.hour).padStart(2,'0') : ''}</span>
      </li>)}
    </ol>
  </div>;
}

function exportAdminMetrics(day, users, hours, average) {
  const rows = [['Fecha','Indicador','Franja o ruta','Valor','Unidades'],
    [day,'Usuarios locales','',users,''],
    ...hours.flatMap(hour => [[day,'Subidas',adminHour(hour.hour),hour.up,''],[day,'Bajadas',adminHour(hour.hour),hour.down,'']]),
    ...average.map(([route,percent,count]) => [day,'Ocupación promedio actual (%)',route,percent,count])];
  const cell = value => {
    const text = String(value);
    return '"' + (/^\s*[=+@-]/.test(text) ? "'" : '') + text.replace(/"/g,'""') + '"';
  };
  const blob = new Blob(['\uFEFF',rows.map(row => row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'movi-unc-operacion-'+day+'.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

function AdminDrivers({state,byUnit,now}) {
  const [message,setMessage] = useState('');
  function assign(driver,unit) {
    if (driver.unidad === unit) return;
    const current = getState();
    if ([driver.unidad,unit].some(id => id && current.tripsByUnit[id])) {
      setMessage('Finaliza el recorrido de la unidad antes de cambiar la asignación.');
      return;
    }
    if (current.driverSession === driver.id) {
      setMessage('Cierra la sesión del conductor antes de cambiar su unidad.');
      return;
    }
    setState(s => ({...s,drivers:s.drivers.map(d => d.id === driver.id ? {...d,unidad:unit} : d)}));
    setMessage(unit ? 'Conductor asignado a '+unit+'.' : 'Conductor desasignado.');
  }
  return <div className="col"><section className="card">
    <h2>Conductores · {state.drivers.length}</h2>
    {message && <p role="status">{message}</p>}
    <div className="tbl-wrap"><table><thead><tr><th>Conductor</th><th>Cédula</th><th>Licencia</th><th>Unidad asignada</th><th>Tablet</th><th>Cámara</th></tr></thead>
      <tbody>{state.drivers.map(driver => {
        const pos = byUnit.get(driver.unidad)?.live;
        return <tr key={driver.id}><td>{driver.nombre}</td><td>{driver.cedula}</td><td>{driver.licencia || '—'}</td>
          <td><select aria-label={'Unidad de '+driver.nombre} value={driver.unidad || ''} onChange={event => assign(driver,event.target.value)}>
            <option value="">Sin unidad</option>
            {state.fleet.map(unit => <option key={unit.id} value={unit.id}>{unit.id}</option>)}
          </select></td>
          <td>{pos && now-pos.ts < 30000 ? 'En línea' : 'Sin señal'}</td><td>Sin telemetría</td>
        </tr>;
      })}</tbody>
    </table></div>
    <p className="xs muted">Para aplicar una asignación en otra tablet, exporta su configuración desde Unidades y conductores.</p>
  </section><FleetAdmin /></div>;
}

function AdminUsers() {
  const st = useStore(s => s);
  const [query,setQuery] = useState('');
  const normalized = query.trim().toLocaleLowerCase('es');
  const users = st.users.filter(user =>
    [fullName(user),user.cedula,user.carnet,user.correo,ROLES[user.rol]?.label]
      .some(value => String(value || '').toLocaleLowerCase('es').includes(normalized)));
  return <section className="card">
    <div className="card-h"><h2>Usuarios · {st.users.length}</h2>
      <label className="field">Buscar usuario<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>
    <div className="tbl-wrap"><table><thead><tr><th>Persona</th><th>Cédula / carnet</th><th>Rol</th><th>Estado</th><th>Registro</th><th>Acción local</th></tr></thead>
      <tbody>{users.map(user => {
        const pad = padronFind(st,user.cedula);
        const inactive = user.inactivo || (st.padron.length > 0 && !pad?.activo);
        return <tr key={user.id}><td>{fullName(user)}</td><td>{user.cedula}{user.carnet ? ' · '+user.carnet : ''}</td>
          <td>{ROLES[user.rol]?.label || user.rol}</td><td>{inactive ? 'Inactivo' : 'Activo'}</td>
          <td>{user.creado ? adminClock.format(user.creado).slice(0,10) : '—'}</td>
          <td><button type="button" className="btn sm" disabled={st.padron.length > 0 && !pad?.activo}
            onClick={() => setState(s => ({...s,users:s.users.map(u => u.id === user.id ? {...u,inactivo:!u.inactivo} : u)}))}>
            {user.inactivo ? 'Activar' : 'Desactivar'}
          </button></td></tr>;
      })}</tbody>
    </table></div>
    {!users.length && <p className="small muted">No hay coincidencias.</p>}
  </section>;
}
