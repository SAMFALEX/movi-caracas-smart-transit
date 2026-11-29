const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { webcrypto } = require('node:crypto');
const Babel = require('@babel/standalone');

const code = Babel.transform(['routes', 'core', 'student', 'unit', 'admin', 'app']
  .map(name => fs.readFileSync(path.join(__dirname, '../src', name + '.jsx'), 'utf8')).join('\n'),
{ presets: ['react'], sourceType: 'script' }).code;

function pilot(native = false) {
  const messages = [];
  const context = vm.createContext({
    React: {
      createElement: (type, props, ...children) => ({ type, props, children }),
      useState: initial => [initial, () => {}],
      useEffect(effect) { if (native) effect(); },
      useSyncExternalStore: (_, snapshot) => snapshot()
    },
    Ic() {}, Logo() {}, Ridge() {}, LiveStatus() {}, MapView() {}, Seats() {},
    window: {
      addEventListener() {},
      MOVI_APP: native,
      MoviCamera: native ? { postMessage(message) { messages.push(JSON.parse(message)); } } : undefined
    }, location: { hash: '' },
    ReactDOM: { createRoot: () => ({render() {}}) }, document: { getElementById() {} }, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob,
    localStorage: { getItem() { return null; }, setItem() {} }, setTimeout() {}, clearTimeout() {}
  });
  vm.runInContext(code, context);
  const run = source => vm.runInContext(source, context);
  const contains = (tree, component) =>
    !!tree && typeof tree === 'object' &&
    (tree.type === run(component) || (tree.children || []).flat(Infinity).some(child => contains(child, component)));
  return { run, contains, messages };
}

test('las vistas pÃºblicas y de conductor quedan separadas del acceso interno', async () => {
  const { run, contains } = pilot();
  const student = await run('loginEmail("andrea@demo.unc","MoviUNC2026!",["estudiante"])');
  assert.equal(student.ok, true);
  run('setState(s => ({...s, me: {estudiante: "ej1", admin: "ej1"}}))');
  assert(contains(run('StudentApp()'), 'PublicFleet'));
  assert(contains(run('StaffPass()'), 'LoginByEmail'));
  assert(contains(run('UnitApp()'), 'DriverLogin'));
  assert.equal(run('driverBoardings().length'), 0);

  assert.equal(run('loginDriver("driver-demo","0000").ok'), false);
  assert.equal(run('loginDriver("driver-demo","2468").ok'), true);
  assert(contains(run('UnitApp()'), 'HidReader'));
  assert(contains(run('StaffPass()'), 'LoginByEmail'));
  run('logoutDriver()');

  const admin = await run('loginEmail("admin@demo.unc","MoviUNC2026!",["administrativo"])');
  assert.equal(admin.ok, true);
  run('setState(s => ({...s, me: {estudiante: "ej4", admin: "ej4"}}))');
  assert(contains(run('StaffPass()'), 'PassCard'));
  assert(contains(run('StudentApp()'), 'LoginByEmail'));
  assert(contains(run('UnitApp()'), 'DriverLogin'));
});

test('un registro de personal obtiene su QR sin adquirir permisos de operaciÃ³n', async () => {
  const { run, contains } = pilot();
  const result = await run(`registerEmailAccount({
    cedula: "41777111", nombres: "Personal", apellidos: "Prueba", rol: "administrativo",
    correo: "personal@example.com", password: "DemoPersonal2026!"
  })`);
  assert.equal(result.ok, true);
  run('setState(s => ({...s, me: {...s.me, admin: s.users.at(-1).id}}))');
  const tree = run('StaffPass()');
  assert(contains(tree, 'PassCard'));
  assert(!contains(tree, 'AdminOperations'));
});


test('un padrÃ³n cargado revoca una sesiÃ³n inactiva', () => {
  const { run, contains } = pilot();
  run(`setState(s => ({
    ...s, padron: [
      {cedula: "28456123", activo: false},
      {cedula: s.users.find(u => u.id === "ej4")?.cedula || "11223344", activo: false}
    ],
    me: {estudiante: "ej1", admin: "ej4"}
  }))`);
  assert(contains(run('StudentApp()'), 'LoginByEmail'));
  assert(contains(run('StaffPass()'), 'LoginByEmail'));
});

test('ADMIN requiere conductor activo y credencial independiente; la URL anterior no abre el panel', async () => {
  const { run, contains } = pilot();
  assert.equal(run('location.hash = "#admin"; readHash()'), null);
  assert.equal(run('Object.hasOwn(VIEWS,"admin")'), false);
  assert.equal(await run('verifyInternalAccess("driver-demo", "4571", "Credencial de prueba")'), false);
  assert.equal(run('InternalAdminAccess({driverId:"driver-demo", unitId:"UNC-01"})'), null);

  run('loginDriver("driver-demo","2468")');
  assert(!contains(run('UnitApp()'), 'AdminPanel'));
  const locked = run('InternalAdminAccess({driverId:"driver-demo", unitId:"UNC-01"})');
  assert(!contains(locked, 'AdminPanel'));

  // Instala una credencial de prueba en la VM sin exponer la de la demo.
  await run('passwordAuth("4571:Credencial de prueba").then(auth => Object.assign(DEMO_INTERNAL_ACCESS,auth))');
  assert.equal(await run('verifyInternalAccess("driver-demo","2468","Credencial de prueba")'), false);
  assert.equal(await run('verifyInternalAccess("driver-demo","4571","contraseÃ±a incorrecta")'), false);
  assert.equal(await run('verifyInternalAccess("driver-demo","4571","Credencial de prueba")'), true);
  run('logoutDriver()');
  assert.equal(await run('verifyInternalAccess("driver-demo","4571","Credencial de prueba")'), false);
});

test('el panel de aforo transaccional aparece al entrar como conductor (sin cámaras 3D)', () => {
  const { run, contains } = pilot(true);
  assert(!contains(run('UnitApp()'), 'CabinOccupancy'));
  run('loginDriver("driver-demo","2468")');
  const tree = run('UnitApp()');
  assert(contains(tree, 'CabinOccupancy'));
  assert(contains(tree, 'StopRequestsQueue'));
  assert.equal(run('typeof NativeCameraPanel'), 'undefined');
});

test('máquina de estados transaccional: abordaje (+1), solicitud de parada, detención GPS (-1), fallback manual (-N) y reinicio en terminal', () => {
  const { run } = pilot();
  run('loginDriver("driver-demo","2468"); startTrip(getState().routes.find(r=>r.unidad==="UNC-01")?.id || null);');
  const stu = run('getState().users.filter(u=>u.rol==="estudiante")');
  assert(stu.length >= 2);
  run('validateScan(makeToken(getState().users.filter(u=>u.rol==="estudiante")[0]))');
  run('validateScan(makeToken(getState().users.filter(u=>u.rol==="estudiante")[1]))');
  assert.equal(run('onBoardCount(getState())'), 2);
  const trips = run('activePassengerTripsForUnit(getState(), "UNC-01")');
  assert.equal(trips.length, 2);
  assert.equal(trips[0].estado_viaje, 'ABORDO_SIN_DESTINO');

  run('solicitarParadaViaje({viajeId: getState().activePassengerTrips[0].id, unidadId: "UNC-01", paradaDestinoId: routeStops(getState().routes.find(r=>r.unidad==="UNC-01"))[2].id, paradaNombre: "Biblioteca Marcel Roche"})');
  assert.equal(run('getState().activePassengerTrips[0].estado_viaje'), 'PARADA_SOLICITADA');

  const stopCoord = run('(() => { const p = routeStops(getState().routes.find(r=>r.unidad==="UNC-01"))[2]; return {lat: p.lat, lon: p.lng ?? p.lon}; })()');
  run('evaluarDetencionGPS("UNC-01", ' + JSON.stringify(stopCoord) + ', 1.0, 10000)');
  assert.equal(run('onBoardCount(getState())'), 2);
  run('evaluarDetencionGPS("UNC-01", ' + JSON.stringify(stopCoord) + ', 0.5, 14500)');
  assert.equal(run('onBoardCount(getState())'), 1);
  assert.equal(run('getState().activePassengerTrips[0].estado_viaje'), 'DESCENSO_CONFIRMADO');

  run('confirmarDescensoPorParada("UNC-01", null, 1)');
  assert.equal(run('onBoardCount(getState())'), 0);

  run('endTrip()');
  assert.equal(run('onBoardCount(getState())'), 0);
});
