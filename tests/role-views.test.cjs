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

test('las vistas públicas y de conductor quedan separadas del acceso interno', async () => {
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

test('un registro de personal obtiene su QR sin adquirir permisos de operación', async () => {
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


test('un padrón cargado revoca una sesión inactiva', () => {
  const { run, contains } = pilot();
  run(`setState(s => ({
    ...s, padron: [{cedula: "28456123", activo: false}],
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
  assert.equal(await run('verifyInternalAccess("driver-demo","4571","contraseña incorrecta")'), false);
  assert.equal(await run('verifyInternalAccess("driver-demo","4571","Credencial de prueba")'), true);
  run('logoutDriver()');
  assert.equal(await run('verifyInternalAccess("driver-demo","4571","Credencial de prueba")'), false);
});

test('la cámara nativa aparece al entrar como conductor y recibe su unidad asignada', () => {
  const { run, contains, messages } = pilot(true);
  assert(!contains(run('UnitApp()'), 'NativeCameraPanel'));
  assert.deepEqual(messages, []);
  run('loginDriver("driver-demo","2468")');
  assert(contains(run('UnitApp()'), 'NativeCameraPanel'));
  assert.deepEqual(messages.at(-1), {action:'cabin',unit:'UNC-01',active:false,preview:true});
  run('openNativeCamera(currentDriver().unidad,true)');
  assert.deepEqual(messages.at(-1), {action:'camera',unit:'UNC-01',link:true});
});

test('la cámara web clasifica cruces, ignora rebotes y respeta la inversión de la línea', () => {
  const { run } = pilot();
  assert.equal(run('webCameraCrossing(DEFAULT_COUNT_LINE,[.5,.22],[.5,.88])'), 'IN');
  assert.equal(run('webCameraCrossing(DEFAULT_COUNT_LINE,[.5,.88],[.5,.22])'), 'OUT');
  assert.equal(run('webCameraCrossing({...DEFAULT_COUNT_LINE,inverted:true},[.5,.22],[.5,.88])'), 'OUT');
  assert.equal(run('webCameraCrossing(DEFAULT_COUNT_LINE,[.5,.42],[.5,.53])'), null);
  assert.equal(run('webCameraCrossing(DEFAULT_COUNT_LINE,[.9,.22],[.9,.88])'), null);
  assert.equal(run('webCameraAddress("192.168.43.27") && !webCameraAddress("8.8.8.8")'), true);
});
