const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const appCode = fs.readFileSync(path.join(root, 'dist/app.js'), 'utf8');
const geoCode = fs.readFileSync(path.join(root, 'public/geo.js'), 'utf8');

function setup() {
  const ctx = vm.createContext({
    window: {},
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

test('analyzeDestinationRoutes encuentra ruta IVIC, filtra buses solo con GPS activo y calcula ETA', () => {
  const run = setup();
  const routes = run('getState().routes');
  const now = Date.now();

  // Destino dentro de la ruta IVIC, sin buses GPS activos (solo uno simulado que debe ignorarse)
  const noGps = run(`analyzeDestinationRoutes({
    destination: destinationParser.parse(['Biblioteca Marcel Roche'], getState().routes).destination,
    routes: getState().routes,
    liveUnits: [{ id: 'UNC-01', live: { lat: 10.402, lon: -66.968, src: 'sim', ts: ${now} } }],
    now: ${now}
  })`);
  assert.equal(noGps.hasRoutes, true);
  assert.equal(noGps.primary.activeGpsUnits.length, 0);
  assert.equal(noGps.primary.closestEtaMin, null);
  assert.equal(noGps.primary.segmentStops.length >= 2, true);
  assert.equal(noGps.primary.tripMinutes >= 2, true);

  // Con bus GPS activo
  const withGps = run(`analyzeDestinationRoutes({
    destination: destinationParser.parse(['Biblioteca Marcel Roche'], getState().routes).destination,
    routes: getState().routes,
    liveUnits: [{ id: 'UNC-01', live: { lat: 10.405, lon: -66.963, src: 'gps', speed: 6, ts: ${now} } }],
    now: ${now}
  })`);
  assert.equal(withGps.hasRoutes, true);
  assert.equal(withGps.primary.activeGpsUnits.length, 1);
  assert.equal(withGps.primary.closestUnit.id, 'UNC-01');
  assert.equal(withGps.primary.closestEtaMin >= 1, true);
});

test('analyzeDestinationRoutes devuelve estado vacío útil cuando no hay rutas disponibles', () => {
  const run = setup();
  const res = run(`analyzeDestinationRoutes({
    destination: { id: 'plaza-venezuela', nombre: 'Plaza Venezuela', lat: 10.4966, lng: -66.8851, modo: 'ccs' },
    routes: getState().routes,
    liveUnits: []
  })`);
  assert.equal(res.hasRoutes, false);
  assert.match(res.emptyTitle, /No hay rutas disponibles hacia «Plaza Venezuela»/i);
  assert.equal(res.availableRoutes.length >= 1, true);
});
