const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const appCode = fs.readFileSync(path.join(root, 'dist/app.js'), 'utf8');
const geoCode = fs.readFileSync(path.join(root, 'public/geo.js'), 'utf8');

function loadParser() {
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

test('limpia muletillas venezolanas y resuelve alias locales', () => {
  const run = loadParser();

  const r1 = run(`destinationParser.parse(['Llévame a Plaza Vzla por favor'], getState().routes)`);
  assert.equal(r1.status, 'confirmed');
  assert.equal(r1.destination.nombre, 'Plaza Venezuela');
  assert.equal(r1.origin, null);

  const r2 = run(`destinationParser.parse(['quiero ir para la UNC'], getState().routes)`);
  assert.equal(r2.status, 'confirmed');
  assert.match(r2.destination.nombre, /Universidad Nacional de las Ciencias/i);
});

test('extrae origen y destino cuando el usuario dicta ambos lugares', () => {
  const run = loadParser();

  const r = run(`destinationParser.parse(['de Petare a Chacaíto'], getState().routes)`);
  assert.equal(r.status, 'confirmed');
  assert.equal(r.origin.nombre, 'Petare');
  assert.equal(r.destination.nombre, 'Chacaíto');

  const rWithLead = run(`destinationParser.parse(['Llévame de Petare a Chacaíto'], getState().routes)`);
  assert.equal(rWithLead.status, 'confirmed');
  assert.equal(rWithLead.origin.nombre, 'Petare');
  assert.equal(rWithLead.destination.nombre, 'Chacaíto');

  const r2 = run(`destinationParser.parse(['desde la UNC hasta Plaza Venezuela'], getState().routes)`);
  assert.equal(r2.status, 'confirmed');
  assert.match(r2.origin.nombre, /Universidad Nacional de las Ciencias/i);
  assert.equal(r2.destination.nombre, 'Plaza Venezuela');
});

test('tolera errores fonéticos (s/c/z, b/v, ll/y) y usa las 3 hipótesis', () => {
  const run = loadParser();

  const r1 = run(`destinationParser.parse(['Viblioteca Marsel Roche'], getState().routes)`);
  assert.equal(r1.status, 'confirmed');
  assert.equal(r1.destination.nombre, 'Biblioteca Marcel Roche');

  const r2 = run(`destinationParser.parse(['ruido irrelevante', 'Chacayto'], getState().routes)`);
  assert.equal(r2.status, 'confirmed');
  assert.equal(r2.destination.nombre, 'Chacaíto');
});

test('aplica fallback geográfico para direcciones externas y maneja audio vacío', () => {
  const run = loadParser();

  const fb = run(`destinationParser.parse(['búscame ruta para Hospital Domingo Luciani'], getState().routes)`);
  assert.equal(fb.status, 'fallback');
  assert.equal(fb.destination.tipo, 'geocoder');
  assert.match(fb.destination.nombre, /hospital domingo luciani/i);

  const empty = run(`destinationParser.parse([], getState().routes)`);
  assert.equal(empty.status, 'empty');
  assert.match(empty.error, /No te escuché bien/i);
});
