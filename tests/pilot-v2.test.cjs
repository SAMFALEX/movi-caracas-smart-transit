const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const appCode = fs.readFileSync(path.join(root, 'dist/app.js'), 'utf8');
const geoCode = fs.readFileSync(path.join(root, 'public/geo.js'), 'utf8');

function setup() {
  const win = {};
  const ctx = vm.createContext({
    window: win,
    navigator: {},
    document: { createElement: () => ({}), getElementById: () => ({}) },
    React: {
      memo: fn => fn,
      useState: v => [v, () => {}],
      useEffect: () => {},
      useRef: v => ({ current: v }),
      useMemo: fn => fn(),
      useCallback: fn => fn,
      createElement: () => null
    },
    ReactDOM: { createRoot: () => ({ render: () => {} }) },
    localStorage: { getItem: () => null, setItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    location: { hash: '', pathname: '/', origin: 'http://localhost' },
    history: { replaceState: () => {} },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    crypto: require('node:crypto').webcrypto,
    TextEncoder,
    TextDecoder,
    URL,
    btoa,
    atob,
    console
  });
  ctx.globalThis = ctx;
  vm.runInContext(geoCode, ctx);
  vm.runInContext(appCode, ctx);
  return expr => vm.runInContext(expr, ctx);
}

test('registro sin carnet estudiantil funciona y su QR aborda sin problema', async () => {
  const run = setup();
  const res = await run(`registerEmailAccount({ nombres: "María", apellidos: "Rojas", cedula: "30112233", rol: "estudiante", carrera: "IA", semestre: "2", correo: "maria@unc.edu.ve", password: "ClaveSegura123", consent: true })`);
  assert.equal(res.ok, true, res.msg);
  assert.equal(res.user.carnet, undefined);

  run(`loginDriver("driver-demo", "2468"); startTrip(getState().routes.find(r=>r.unidad==="UNC-01").id);`);
  const scan = run(`validateScan(makeToken(getState().users.find(u=>u.cedula==="30112233")))`);
  assert.equal(scan.resultado, 'ok');
  assert.equal(run(`onBoardCount(getState())`), 1);
});

test('GPS de la unidad inicia apagado (sin coordenadas falsas) y clearLive lo oculta', () => {
  const run = setup();
  assert.equal(run(`getState().unit.gps`), 'off');
  assert.equal(run(`getState().live`), null);
  run(`pushLive({ lat: 10.4, lon: -66.97, ts: Date.now(), src: 'gps' })`);
  assert.equal(run(`getState().live.src`), 'gps');
  run(`clearLive()`);
  assert.equal(run(`getState().live`), null);
});

test('aforo calcula asientos ocupados, disponibles y usuarios parados (P > C)', () => {
  const run = setup();
  const normal = run(`computeOccupancyMetrics(28, 32)`);
  assert.equal(normal.asientosOcupados, 28);
  assert.equal(normal.puestosDisponibles, 4);
  assert.equal(normal.usuariosParados, 0);
  assert.equal(normal.unidadLlena, false);

  const standing = run(`computeOccupancyMetrics(36, 32)`);
  assert.equal(standing.asientosOcupados, 32);
  assert.equal(standing.puestosDisponibles, 0);
  assert.equal(standing.usuariosParados, 4);
  assert.equal(standing.unidadLlena, true);

  const neg = run(`computeOccupancyMetrics(-3, 32)`);
  assert.equal(neg.P, 0);
  assert.equal(neg.puestosDisponibles, 32);
});

test('bajada rápida 1-9 con Deshacer y bajada acumulativa por parada sin doble descuento', () => {
  const run = setup();
  run(`loginDriver("driver-demo", "2468"); startTrip(getState().routes.find(r=>r.unidad==="UNC-01").id);`);
  for (let i = 0; i < 6; i++) {
    run(`validateScan(makeToken({ cedula: "3100000${i}", nombres: "Pasajero", apellidos: "${i}" }))`);
  }
  assert.equal(run(`onBoardCount(getState())`), 6);

  // Bajada grupal de 4 + Deshacer
  assert.equal(run(`addBajadaWithUndo(4)`), 4);
  assert.equal(run(`onBoardCount(getState())`), 2);
  assert.equal(run(`undoLastBajada()`), true);
  assert.equal(run(`onBoardCount(getState())`), 6);

  // Solicitudes acumulativas por parada (1 por usuario, cambio de parada mueve el conteo)
  const rid = run(`getState().routes.find(r=>r.unidad==="UNC-01").id`);
  const tid = run(`getState().tripsByUnit["UNC-01"].id`);
  const stops = run(`routeStops(getState().routes.find(r=>r.unidad==="UNC-01"))`);
  const u1 = run(`getState().users[0].id`);
  const u2 = run(`getState().users[1].id`);

  run(`requestPassengerStop("${rid}", "${stops[1].id}", "${u1}", "${tid}")`);
  run(`requestPassengerStop("${rid}", "${stops[2].id}", "${u2}", "${tid}")`);
  // u1 changes to stops[2] -> should move, leaving 0 at stops[1] and 2 at stops[2]
  run(`requestPassengerStop("${rid}", "${stops[2].id}", "${u1}", "${tid}")`);
  assert.equal(run(`getState().stopRequests.filter(q=>q.stopId==="${stops[1].id}").length`), 0);
  assert.equal(run(`getState().stopRequests.filter(q=>q.stopId==="${stops[2].id}").length`), 2);

  // Confirmar bajada acumulativa en stops[2] -> descuenta 2 y limpia contador a 0
  const confirmed = run(`confirmarDescensoPorParada("UNC-01", "${stops[2].id}")`);
  assert.equal(confirmed, 2);
  assert.equal(run(`onBoardCount(getState())`), 4);
  assert.equal(run(`getState().stopRequests.filter(q=>q.stopId==="${stops[2].id}").length`), 0);
});
