const VIEWS = {
  estudiante: {
    label: 'Pasajeros',
    icon: 'GraduationCap'
  },
  conductor: {
    label: 'Conductores',
    icon: 'Bus'
  }
};
function readHash() {
  const h = location.hash.slice(1);
  return h === 'unidad' ? 'conductor' : Object.hasOwn(VIEWS, h) ? h : null;
}
function Start({
  go
}) {
  return <div className="home"><aside className="promo"><span className="eyebrow">Prueba piloto · Campus IVIC</span><h1>La UNC se mueve contigo</h1><p>Tu pase personal, un ingreso ordenado y el recorrido de tu transporte.</p><ul className="feat">{[['QrCode', 'QR personal', 'Para estudiantes y personal administrativo'], ['ScanLine', 'Lector físico FRM-9300D', 'Ingreso registrado por unidad y recorrido'], ['MapPin', 'Ubicación del bus', 'GPS de la tablet instalada a bordo']].map(([i, b, s]) => <li key={b}><span className="fi"><Ic n={i} /></span><div><b>{b}</b><span>{s}</span></div></li>)}</ul></aside><div className="col"><div className="card greet"><Scenery /><div className="greet-in"><h2>¡Hola!</h2><p>Elige tu acceso para continuar</p></div></div><div className="tiles">{Object.entries(VIEWS).map(([k, v]) => <button className="tile" key={k} onClick={() => go(k)}><Ic n={v.icon} s={26} />{v.label}</button>)}</div><PublicFleet /><p className="note">Demo: cuentas y padrón locales. Para ver la tablet desde otros teléfonos, publica el servidor del piloto mediante HTTPS y configura su acceso.</p></div></div>;
}
function App() {
  const [view, V] = useState(() => readHash() || (IS_APP ? 'conductor' : null));
  useEffect(() => {
    const f = () => V(readHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const pageRef = useRef(null);
  useEffect(() => {
    if (pageRef.current) pageRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [view]);
  const go = v => {
    V(v);
    history.replaceState(null, '', v ? '#' + v : location.pathname);
  };
  const online = useOnline();
  useEffect(() => { fetchServerSession(); }, []);
  const routes = useStore(s => s.routes);
  return <><header className="top"><div className="top-in"><button className="brand" onClick={() => go(null)} style={{
          border: 0,
          background: 'none',
          textAlign: 'left'
        }} aria-label="Inicio"><Logo size={34} /><div className="wm"><span>Movi</span><span>Caracas</span></div><div className="bsub"><b>Piloto UNC</b><small>Campus IVIC</small></div></button><span className="pill-online"><span className="dot" />{online ? 'En línea' : 'Sin conexión'}</span><VoiceSearchBar routes={routes} viewKey={view} onNavigate={setVoiceNavigation} /><nav className="seg" style={{
          marginLeft: 'auto'
        }}>{Object.entries(VIEWS).map(([k, v]) => <button key={k} aria-pressed={view === k} onClick={() => go(k)}><Ic n={v.icon} s={16} /><span className="seg-lbl">{v.label}</span></button>)}</nav></div></header><main className="page" ref={pageRef}>{!view && <Start go={go} />} {view === 'estudiante' && <PassengerApp />}{view === 'conductor' && <UnitApp />}<p className="foot">Movi Caracas · Prueba piloto UNC · Mapa © colaboradores de OpenStreetMap. QR y accesos de demostración; sin autenticación institucional todavía.</p></main><nav className="bnav">{[[null, 'Home', 'Inicio'], ['estudiante', 'QrCode', 'Mi pase'], ['conductor', 'Bus', 'Conductor']].map(([k, i, l]) => <button key={l} aria-pressed={view === k} onClick={() => go(k)}><Ic n={i} /><span>{l}</span></button>)}</nav><Toasts /></>;
}
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
