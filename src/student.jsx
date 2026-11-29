// ============ Registro, pase QR y vista del estudiante ============
const CARRERAS = ['Ingeniería en Inteligencia Artificial'];
function RegisterForm({
  roles,
  onDone,
  title
}) {
  const padron = useStore(s => s.padron);
  const users = useStore(s => s.users);
  const [f, setF] = useState({
    nombres: '',
    apellidos: '',
    cedula: '',
    rol: roles[0],
    carrera: '',
    semestre: '',
    correo: '',
    telefono: '',
    password: '',
    confirm: '',
    consent: false
  });
  const [err, setErr] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF(o => ({
    ...o,
    [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value
  }));
  const pad = padron.length && normCed(f.cedula).length >= 6 ? padron.find(p => p.cedula === normCed(f.cedula)) : null;
  const carreras = useMemo(() => [...new Set([...CARRERAS, ...padron.map(p => p.carrera).filter(Boolean), ...users.map(u => u.carrera).filter(Boolean)])].slice(0, 60), [padron, users]);
  const submit = async e => {
    e.preventDefault();
    const E = {};
    const ced = normCed(f.cedula);
    if (ced.length < 6 || ced.length > 9) E.cedula = 'Escribe la cédula con 6 a 9 dígitos, sin puntos.';
    if (!pad) {
      if (!f.nombres.trim()) E.nombres = 'Escribe tus nombres.';
      if (!f.apellidos.trim()) E.apellidos = 'Escribe tus apellidos.';
    }
    if (f.rol === 'estudiante' && !pad && !f.carrera.trim()) E.carrera = 'Indica tu carrera.';
    if (!f.correo || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.correo)) E.correo = 'El correo no tiene un formato válido.';
    if (f.password.length < 8) E.password = 'Usa al menos 8 caracteres.';
    if (f.confirm !== f.password) E.confirm = 'Las contraseñas no coinciden.';
    if (!f.consent) E.consent = 'Debes aceptar para usar el pase en la unidad.';
    setErr(E);
    if (Object.keys(E).length) {
      setMsg('');
      return;
    }
    if (busy) return;
    setBusy(true);
    let r;
    try {
      r = await registerEmailAccount(f);
    } catch (e) {
      setMsg(e.message);
      return;
    } finally {
      setBusy(false);
    }
    if (!r.ok) {
      setMsg(r.msg);
      return;
    }
    toast('Registro listo: tu pase QR ya está activo.');
    onDone(r.user);
  };
  const Fd = ({
    k,
    label,
    hint,
    children
  }) => <div className={'field' + (err[k] ? ' err' : '')}><label htmlFor={'f-' + k}>{label}</label>{children}{err[k] ? <span className="hint" style={{
      color: 'var(--bad)'
    }}>{err[k]}</span> : hint ? <span className="hint">{hint}</span> : null}</div>;
  return <form className="col" onSubmit={submit} noValidate>
    {title && <h2 style={{
      fontSize: 18
    }}>{title}</h2>}
    {roles.length > 1 && <div className="field"><label htmlFor="f-rol">Tipo de usuario</label><select id="f-rol" value={f.rol} onChange={set('rol')}>{roles.map(r => <option key={r} value={r}>{ROLES[r].label}</option>)}</select></div>}
    {Fd({
      k: 'cedula',
      label: 'Cédula de identidad',
      hint: padron.length ? 'Se verifica contra la base de datos de la UNC.' : 'Solo números.',
      children: <input id="f-cedula" inputMode="numeric" autoComplete="off" value={f.cedula} onChange={set('cedula')} placeholder="Ej. 28456123" />
    })}
    {pad && <div className="note"><Ic n="BadgeCheck" /><div><b>{pad.nombres} {pad.apellidos}</b> · {pad.carrera || ROLES[pad.rol].label}{pad.activo ? '' : ' · inactivo'}<div className="xs muted">Datos tomados de la base de datos de la UNC.</div></div></div>}
    {!pad && <div className="grid2">
      {Fd({
        k: 'nombres',
        label: 'Nombres',
        children: <input id="f-nombres" autoComplete="given-name" value={f.nombres} onChange={set('nombres')} />
      })}
      {Fd({
        k: 'apellidos',
        label: 'Apellidos',
        children: <input id="f-apellidos" autoComplete="family-name" value={f.apellidos} onChange={set('apellidos')} />
      })}
    </div>}
    {!pad && f.rol === 'estudiante' && <div className="grid2">
      {Fd({
        k: 'carnet',
        label: 'Carnet estudiantil',
        hint: 'Opcional en la demo.',
        children: <input id="f-carnet" value={f.carnet} onChange={set('carnet')} placeholder="UNC-2025-0001" />
      })}
      {Fd({
        k: 'semestre',
        label: 'Semestre',
        children: <select id="f-semestre" value={f.semestre} onChange={set('semestre')}><option value="">—</option>{Array.from({
            length: 10
          }, (_, i) => <option key={i} value={i + 1}>{i + 1}.º</option>)}</select>
      })}
    </div>}
    {!pad && Fd({
      k: 'carrera',
      label: f.rol === 'estudiante' ? 'Carrera' : 'Dependencia o unidad',
      children: <><input id="f-carrera" list="carreras" value={f.carrera} onChange={set('carrera')} placeholder={f.rol === 'estudiante' ? 'Ingeniería en Inteligencia Artificial' : 'Coordinación de Transporte'} /><datalist id="carreras">{carreras.map(c => <option key={c} value={c} />)}</datalist></>
    })}
    <div className="grid2">
      {Fd({
        k: 'correo',
        label: 'Correo electrónico',
        children: <input required id="f-correo" type="email" autoComplete="email" value={f.correo} onChange={set('correo')} />
      })}
      {Fd({
        k: 'telefono',
        label: 'Teléfono (opcional)',
        children: <input id="f-telefono" type="tel" autoComplete="tel" value={f.telefono} onChange={set('telefono')} />
      })}
    </div>
    <div className="grid2">{Fd({
        k: 'password',
        label: 'Contraseña',
        children: <input id="f-password" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} />
      })}{Fd({
        k: 'confirm',
        label: 'Confirmar contraseña',
        children: <input id="f-confirm" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} />
      })}</div><p className="xs muted">Acceso inmediato, sin correo de verificación. Cuenta local de la demo.</p>
    <label className={'row small' + (err.consent ? ' ' : '')} style={{
      alignItems: 'flex-start',
      gap: 10,
      color: err.consent ? 'var(--bad)' : 'inherit'
    }}>
      <input id="f-consent" type="checkbox" checked={f.consent} onChange={set('consent')} style={{
        marginTop: 3,
        width: 18,
        height: 18
      }} />
      <span>Acepto que la unidad registre mi abordaje (fecha, hora y ubicación) al presentar mi pase al lector físico, solo para el piloto de transporte de la UNC.</span>
    </label>
    {msg && <div className="note warn"><Ic n="AlertTriangle" /><span>{msg}</span></div>}
    <button disabled={busy} className="btn primary" type="submit"><Ic n="QrCode" />{busy ? 'Creando cuenta…' : 'Registrarme y generar mi QR'}</button>
  </form>;
}
function LoginByEmail({
  roles,
  onDone
}) {
  const users = useStore(s => s.users),
    [email, E] = useState(''),
    [password, P] = useState(''),
    [legacy, L] = useState(''),
    [msg, M] = useState(''),
    [busy, B] = useState(false);
  const go = async (e, correo = email, clave = password) => {
    e?.preventDefault();
    if (busy) return;
    B(true);
    M('');
    try {
      const r = await loginEmail(correo, clave, roles);
      if (r.ok) onDone(r.user);else M(r.msg);
    } catch (e) {
      M(e.message);
    } finally {
      B(false);
    }
  };
  return <div className="col"><form className="col" onSubmit={go}><h2>Iniciar sesión</h2><label className="field">Correo electrónico<input type="email" required autoComplete="username" value={email} onChange={e => E(e.target.value)} placeholder="tu.correo@ejemplo.com" /></label><label className="field">Contraseña<input type="password" required autoComplete="current-password" value={password} onChange={e => P(e.target.value)} /></label>{msg && <p className="note warn" role="alert">{msg}</p>}<button className="btn primary" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button><p className="xs muted">No enviamos códigos ni enlaces de verificación. Las cuentas de esta demo se guardan en este dispositivo.</p></form><details><summary>Cuentas de prueba</summary><p className="xs muted">Contraseña de ejemplo: MoviUNC2026!</p><div className="row wrap">{users.filter(u => u.ejemplo && roles.includes(u.rol) && u.auth).map(u => <button className="btn sm" key={u.id} disabled={busy} onClick={() => {
          E(u.correo);
          P('MoviUNC2026!');
        }}>{u.correo}</button>)}</div></details>{users.some(u => !u.auth && roles.includes(u.rol)) && <details><summary>Activar cuenta anterior sin correo</summary><p className="xs muted">Conserva tu QR e historial. Solo disponible para cuentas antiguas que aún no tienen contraseña.</p><label className="field">Cédula anterior<input inputMode="numeric" value={legacy} onChange={e => L(e.target.value)} /></label><button className="btn" onClick={() => {
        const u = users.find(u => !u.auth && roles.includes(u.rol) && normCed(u.cedula) === normCed(legacy));
        if (u) onDone(u);else M('No hay una cuenta anterior pendiente de activar con esa cédula.');
      }}>Configurar mi acceso</button></details>}</div>;
}
function AccountUpgrade({
  user,
  onDone,
  onLogout
}) {
  const [email, E] = useState(user.correo || ''),
    [pass, P] = useState(''),
    [msg, M] = useState(''),
    [busy, B] = useState(false);
  return <div className="card pass-page"><h2>Activa tu acceso por correo</h2><p>Tu QR y tus registros se conservan. No se enviará un correo de verificación.</p><form className="col" onSubmit={async e => {
      e.preventDefault();
      B(true);
      try {
        const r = await activateLegacyEmail(user.id, email, pass);
        if (r.ok) onDone(r.user);else M(r.msg);
      } catch (e) {
        M(e.message);
      } finally {
        B(false);
      }
    }}><label className="field">Correo electrónico<input type="email" required value={email} onChange={e => E(e.target.value)} /></label><label className="field">Nueva contraseña<input type="password" required minLength={8} autoComplete="new-password" value={pass} onChange={e => P(e.target.value)} /></label>{msg && <p role="alert">{msg}</p>}<button className="btn primary" disabled={busy}>Guardar acceso</button><button className="btn" type="button" onClick={onLogout}>Volver</button></form></div>;
}
function PassCard({
  user,
  onLogout,
  simple = false
}) {
  const token = useMemo(() => makeToken(user), [user.id, user.cedula]);
  const rol = ROLES[user.rol]?.label || 'Usuario';
  const accountStatus = useStore(s => {
    const person = padronFind(s, user.cedula);
    if (person) return person.activo ? 'Activo' : 'Inactivo';
    return s.padron.length ? 'Pendiente de validar en la UNC' : 'Activo en la demo';
  });
  if (simple) return (
    <section className="card student-pass">
      <div className="card-h">
        <h2>Mi pase QR</h2>
        <button type="button" className="btn sm" onClick={onLogout}>Cerrar sesión</button>
      </div>
      <QRSvg text={token} label={'Pase QR de ' + fullName(user)} />
      <p>Presenta el QR al subir al bus.</p>
      <dl>
        <div><dt>Nombre</dt><dd>{fullName(user)}</dd></div>
        <div><dt>Cédula / ID UNC</dt><dd>{user.cedula}</dd></div>
        <div><dt>Estado de cuenta</dt><dd>{accountStatus}</dd></div>
      </dl>
    </section>
  );
  const print = () => {
    const svg = document.querySelector('.personal-pass .qrbox svg');
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
      type: 'image/svg+xml'
    });
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'pase-' + credentialId(user) + '.svg';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div className="col personal-pass"><div className="idcard"><Ridge /><div className="row wrap"><span className="id-eyebrow">Mi credencial de transporte UNC</span><RoleChip rol={user.rol} /></div><b className="id-name">{fullName(user)}</b><div className="id-meta mono">V-{user.cedula}</div><div className="id-foot">{user.carrera || rol}</div></div>
 <div className="sheet"><div className="sheet-h"><h2>Mi QR personal</h2>{onLogout && <button className="btn sm" onClick={onLogout}>Cambiar de cuenta</button>}</div><QRSvg text={token} label={'Pase QR de ' + fullName(user)} /><p className="pass-instruction">Acerca este código al lector FRM-9300D al subir al transporte.</p><span className="chip brand">Pase individual · Reutilizable</span><div className="token mono"><span>ID DE CREDENCIAL</span>{credentialId(user)}</div><p className="xs muted">Este pase te identifica en cada recorrido. El registro de ingresos queda en la interfaz del conductor.</p><button className="btn primary" onClick={print}><Ic n="Download" s={18} />Descargar mi QR</button>{user.verificado && <span className="chip ok">Verificado en la base UNC</span>}</div></div>;
}

function ActivePassengerTripCard({ user }) {
  const st = useStore(s => s);
  const cred = credentialId(user);
  const trips = (st.activePassengerTrips || []).filter(
    v => v.pasajero_id === user.id || (cred && v.credencial === cred)
  );
  const trip = trips[trips.length - 1] || null;
  const route = trip && st.routes.find(r => r.id === trip.ruta_id);
  const stops = route ? routeStops(route) : [];
  const unit = trip ? (st.fleet.find(u => u.id === trip.unidad_id) || st.unit) : st.unit;
  const activeTrip = trip ? st.tripsByUnit[trip.unidad_id] : null;
  const unitAboard = activeTrip
    ? Math.max(0, st.boardings.filter(b => b.resultado === 'ok' && b.unidad === trip.unidad_id && b.tripId === activeTrip.id).length - (activeTrip.bajadas || 0) - (activeTrip.ajusteAforo || 0))
    : 0;
  const reqCounts = useMemo(() => {
    const counts = {};
    if (!trip) return counts;
    for (const q of (st.stopRequests || [])) {
      if (q.unidad === trip.unidad_id && (!activeTrip || q.tripId === activeTrip.id) && q.stopId) {
        counts[q.stopId] = (counts[q.stopId] || 0) + 1;
      }
    }
    for (const v of (st.activePassengerTrips || [])) {
      if (v.unidad_id === trip.unidad_id && v.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA && v.parada_destino_id) {
        counts[v.parada_destino_id] = Math.max(counts[v.parada_destino_id] || 0, 1);
      }
    }
    return counts;
  }, [st.stopRequests, st.activePassengerTrips, trip?.unidad_id, activeTrip?.id]);

  const [selectedStop, setSelectedStop] = useState("");
  useEffect(() => {
    const vStop = st.voiceNav?.destination?.stopId;
    if (vStop && stops.some(s => s.id === vStop)) setSelectedStop(vStop);
  }, [st.voiceNav?.ts, stops.length]);
  useEffect(() => {
    if (trip?.parada_destino_id) setSelectedStop(trip.parada_destino_id);
    else if (stops.length && !selectedStop) setSelectedStop(stops[stops.length - 1].id);
  }, [trip?.id, trip?.parada_destino_id, stops.length]);

  if (!trip) return null;
  if (trip.estado_viaje === ESTADOS_VIAJE.DESCENSO_CONFIRMADO) {
    return (
      <section className="card" role="status" aria-live="polite">
        <div className="card-h"><h2>Modo Viaje Activo</h2><span className="chip ok">Descenso confirmado</span></div>
        <p><strong>Descenso confirmado — Gracias por viajar con Movi Caracas</strong></p>
      </section>
    );
  }
  const destId = selectedStop || (stops[stops.length - 1]?.id || "parada-proxima");
  const destStop = stops.find(p => p.id === destId);
  const destName = destStop?.nombre || trip.parada_destino_nombre || "Próxima parada";
  const countHere = reqCounts[destId] || 0;

  return (
    <section className="card" aria-label="Modo Viaje Activo">
      <div className="card-h">
        <h2>Modo Viaje Activo · {trip.unidad_id}</h2>
        <span className={"chip " + (trip.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA ? "warn" : "brand")}>
          {trip.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA ? "Parada solicitada" : "A bordo"}
        </span>
      </div>
      <p className="small muted">{route ? route.nombre : "Recorrido activo"} · Validación: {trip.metodo_validacion}</p>
      <Seats onb={unitAboard} cap={unit.capacidad} />
      {stops.length > 0 && (
        <label className="field" style={{ marginTop: "8px" }}>
          Pedir parada / Seleccionar bajada (Ruta IVIC)
          <select value={destId} onChange={e => setSelectedStop(e.target.value)}>
            {stops.map(p => (
              <option key={p.id} value={p.id}>
                {p.orden}. {p.nombre}{reqCounts[p.id] ? ` (${reqCounts[p.id]} bajada${reqCounts[p.id] === 1 ? '' : 's'} solicitada${reqCounts[p.id] === 1 ? '' : 's'})` : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      {trip.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA ? (
        <div className="col" style={{ gap: "8px" }}>
          <p className="ok" role="status">
            <strong>Parada solicitada al conductor</strong> ({trip.parada_destino_nombre || destName}
            {countHere > 0 ? ` · ${countHere} bajada${countHere === 1 ? '' : 's'} solicitada${countHere === 1 ? '' : 's'}` : ""})
          </p>
          <div className="row wrap">
            {route && activeTrip && (
              <button type="button" className="btn sm" onClick={() => requestPassengerStop(route.id, destId, user.id, activeTrip.id)}>
                Cambiar a parada seleccionada
              </button>
            )}
            {route && activeTrip && (
              <button type="button" className="btn sm" onClick={() => requestPassengerStop(route.id, null, user.id, activeTrip.id)}>
                Cancelar parada
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn primary"
          style={{ width: "100%", padding: "14px 16px", fontWeight: 700 }}
          onClick={() => {
            if (route && activeTrip) requestPassengerStop(route.id, destId, user.id, activeTrip.id);
            solicitarParadaViaje({
              viajeId: trip.id,
              unidadId: trip.unidad_id,
              paradaDestinoId: destId,
              paradaNombre: destName
            });
          }}
        >
          PEDIR PARADA / SELECCIONAR BAJADA
        </button>
      )}
    </section>
  );
}

function StudentApp() {
  const me = useStore(s => currentPassenger(s, 'estudiante')),
    [tab, setTab] = useState('login'),
    [panel, setPanel] = useState('mapa');
  const setMe = u => setState(s => ({
    ...s,
    me: {
      ...s.me,
      estudiante: u?.id || null
    }
  }));
  if (me && !me.auth) return <AccountUpgrade user={me} onDone={setMe} onLogout={() => setMe(null)} />;
  if (me) return (
    <div className="student-view col">
      <nav className="tabs" aria-label="Estudiante">
        <button type="button" className="tab" aria-selected={panel === 'mapa'} onClick={() => setPanel('mapa')}>Mapa</button>
        <button type="button" className="tab" aria-selected={panel === 'pase'} onClick={() => setPanel('pase')}>Mi pase QR</button>
      </nav>
      <ActivePassengerTripCard user={me} />
      {panel === 'mapa' ? <PublicFleet user={me} /> : <PassCard simple user={me} onLogout={() => {
        setPanel('mapa');
        setMe(null);
      }} />}
    </div>
  );
  return <div className="layout-stu"><div className="card"><div className="tabs" role="tablist"><button className="tab" role="tab" aria-selected={tab === 'reg'} onClick={() => setTab('reg')}>Registro</button><button className="tab" role="tab" aria-selected={tab === 'login'} onClick={() => setTab('login')}>Iniciar sesión</button></div>{tab === 'reg' ? <RegisterForm roles={['estudiante']} onDone={setMe} /> : <LoginByEmail roles={['estudiante']} onDone={setMe} />}</div><div className="card registration-aside"><Logo size={56} /><h2>Tu pase para el transporte UNC</h2><p>Regístrate una vez y obtén tu QR personal. Preséntalo al lector físico de la unidad en cada recorrido.</p><p className="muted small">Puedes consultar la ubicación y el recorrido del bus sin ver datos de otros pasajeros.</p></div></div>;
}

function PassengerApp() {
  const [staff, setStaff] = useState(false);
  return <div className="col">
    <nav className="tabs" aria-label="Tipo de pase">
      <button type="button" className="tab" aria-pressed={!staff} onClick={() => setStaff(false)}>Estudiante</button>
      <button type="button" className="tab" aria-pressed={staff} onClick={() => setStaff(true)}>Personal UNC</button>
    </nav>
    {staff ? <StaffPass /> : <StudentApp />}
  </div>;
}

function StaffPass() {
  const me = useStore(s => currentPassenger(s, 'admin'));
  const [register, setRegister] = useState(false);
  const setMe = user => setState(s => ({...s, me: {...s.me, admin: user?.id || null}}));
  if (me && !me.auth) return <AccountUpgrade user={me} onDone={setMe} onLogout={() => setMe(null)} />;
  if (me) return <div className="pass-page"><PassCard user={me} onLogout={() => setMe(null)} /></div>;
  return <div className="layout-stu">
    <div className="card">
      <div className="tabs" aria-label="Acceso del personal">
        <button type="button" className="tab" aria-pressed={!register} onClick={() => setRegister(false)}>Iniciar sesión</button>
        <button type="button" className="tab" aria-pressed={register} onClick={() => setRegister(true)}>Registro</button>
      </div>
      {register ? <RegisterForm roles={STAFF_PASS_ROLES} onDone={setMe} /> : <LoginByEmail roles={STAFF_PASS_ROLES} onDone={setMe} />}
    </div>
    <div className="card registration-aside"><Logo size={56} /><h2>Pase del personal UNC</h2><p>Obtén tu QR personal para abordar.</p></div>
  </div>;
}
