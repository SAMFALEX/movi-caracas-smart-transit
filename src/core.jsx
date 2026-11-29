// ============ Movi UNC Piloto · núcleo (datos, QR firmado, GPS) ============
const {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useSyncExternalStore,
  Fragment
} = React;
const IS_APP = !!window.MOVI_APP; // true dentro del APK de la tablet
const UNIT_DEFAULT = {
  gps: 'off',
  id: 'UNC-01',
  placa: '',
  chofer: '',
  capacidad: 32,
  modelo: 'Encava ENT-610'
};

// ---------- utilidades ----------
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const hhmm = ts => {
  const d = new Date(ts);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
};
const hhmmss = ts => {
  const d = new Date(ts);
  return hhmm(ts) + ':' + pad(d.getSeconds());
};
const fdate = ts => {
  const d = new Date(ts);
  return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + hhmm(ts);
};
const ago = ts => {
  if (!ts) return '—';
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return 'hace ' + s + ' s';
  const m = Math.round(s / 60);
  if (m < 60) return 'hace ' + m + ' min';
  return 'hace ' + Math.round(m / 60) + ' h';
};
const isToday = ts => new Date(ts).toDateString() === new Date().toDateString();
const initials = n => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const maskCed = c => {
  const s = String(c || '');
  return s.length > 4 ? '•••' + s.slice(-4) : s;
};
const normCed = c => String(c || '').replace(/[^0-9]/g, '');
const ROLES = {
  estudiante: {
    k: 'e',
    label: 'Estudiante',
    cls: ''
  },
  administrativo: {
    k: 'a',
    label: 'Administrativo',
    cls: 'a'
  },
  docente: {
    k: 'd',
    label: 'Docente / investigador',
    cls: 'd'
  }
};
const ROLE_BY_K = {
  e: 'estudiante',
  a: 'administrativo',
  d: 'docente'
};
const fullName = u => ((u.nombres || '') + ' ' + (u.apellidos || '')).trim();
const shortName = u => {
  const n = (u.nombres || '').split(' ')[0],
    a = (u.apellidos || '').split(' ')[0];
  return (n + ' ' + (a ? a[0] + '.' : '')).trim();
};

// ---------- SHA-256 / HMAC (sin dependencias: funciona también sin contexto seguro) ----------
const K256 = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
function sha256(bytes) {
  const l = bytes.length,
    bl = l + 9 + 63 >> 6 << 6,
    m = new Uint8Array(bl);
  m.set(bytes);
  m[l] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(bl - 4, l * 8 >>> 0);
  dv.setUint32(bl - 8, Math.floor(l / 0x20000000));
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]),
    W = new Uint32Array(64);
  const r = (x, n) => x >>> n | x << 32 - n;
  for (let o = 0; o < bl; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ W[i - 15] >>> 3,
        s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ W[i - 2] >>> 10;
      W[i] = W[i - 16] + s0 + W[i - 7] + s1 >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = r(e, 6) ^ r(e, 11) ^ r(e, 25),
        ch = e & f ^ ~e & g,
        t1 = h + S1 + ch + K256[i] + W[i] >>> 0,
        S0 = r(a, 2) ^ r(a, 13) ^ r(a, 22),
        mj = a & b ^ a & c ^ b & c,
        t2 = S0 + mj >>> 0;
      h = g;
      g = f;
      f = e;
      e = d + t1 >>> 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 >>> 0;
    }
    H[0] = H[0] + a >>> 0;
    H[1] = H[1] + b >>> 0;
    H[2] = H[2] + c >>> 0;
    H[3] = H[3] + d >>> 0;
    H[4] = H[4] + e >>> 0;
    H[5] = H[5] + f >>> 0;
    H[6] = H[6] + g >>> 0;
    H[7] = H[7] + h >>> 0;
  }
  const out = new Uint8Array(32),
    od = new DataView(out.buffer);
  H.forEach((v, i) => od.setUint32(i * 4, v));
  return out;
}
const utf8 = s => new TextEncoder().encode(s);
function hmac(key, msg) {
  const B = 64;
  let k = utf8(key);
  if (k.length > B) k = sha256(k);
  const kp = new Uint8Array(B);
  kp.set(k);
  const ip = new Uint8Array(B),
    op = new Uint8Array(B);
  for (let i = 0; i < B; i++) {
    ip[i] = kp[i] ^ 0x36;
    op[i] = kp[i] ^ 0x5c;
  }
  const m = utf8(msg),
    a = new Uint8Array(B + m.length);
  a.set(ip);
  a.set(m, B);
  const ih = sha256(a);
  const b = new Uint8Array(B + 32);
  b.set(op);
  b.set(ih, B);
  return sha256(b);
}
const b64u = bytes => {
  let s = '';
  bytes.forEach(x => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = s => {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  return Uint8Array.from(bin, c => c.charCodeAt(0));
};

// Clave de DEMOSTRACIÓN. En el piloto real la firma la emite el servidor de la UNC y la tablet solo verifica.
const DEMO_KEY = 'MOVI-UNC-PILOTO-DEMO-2026';
// Pase personal estable: imprimible o mostrable en pantalla. Clave exclusiva de demostracion.
const QR_WINDOW = 30; // compatibilidad con pases MUNC1 anteriores
const qrWindow = (ts = Date.now()) => Math.floor(ts / 1000 / QR_WINDOW);
const credentialId = u => 'UNC-' + b64u(sha256(utf8('UNC|' + normCed(u.cedula))).slice(0, 12));
function makeToken(u) {
  const payload = {
    v: 2,
    i: credentialId(u)
  };
  const fn = fullName(u);
  const ced = normCed(u.cedula);
  if (fn) payload.n = fn;
  if (ced) payload.c = ced;
  if (u.rol) payload.r = u.rol;
  const body = b64u(utf8(JSON.stringify(payload)));
  return 'MUNC2.' + body + '.' + b64u(hmac(DEMO_KEY, body).slice(0, 16));
}
function readToken(text, ts = Date.now()) {
  if (String(text || '').length > 2048) return {
    ok: false,
    code: 'formato',
    msg: 'Código demasiado largo.'
  };
  const parts = String(text || '').trim().split('.');
  if (parts.length !== 3 || !['MUNC2', 'MUNC1'].includes(parts[0])) return {
    ok: false,
    code: 'formato',
    msg: 'El código no corresponde a un pase Movi UNC.'
  };
  const sig = b64u(hmac(DEMO_KEY, parts[1]).slice(0, parts[0] === 'MUNC2' ? 16 : 9));
  if (sig !== parts[2]) return {
    ok: false,
    code: 'firma',
    msg: 'La firma del pase no es válida.'
  };
  let p;
  try {
    p = JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
  } catch {
    return {
      ok: false,
      code: 'formato',
      msg: 'No se pudo interpretar el pase.'
    };
  }
  if (!p || typeof p.i !== 'string' || p.i.length > 100) return {
    ok: false,
    code: 'formato',
    msg: 'Identificador de pase no válido.'
  };
  if (parts[0] === 'MUNC1' && (!Number.isFinite(p.t) || Math.abs(qrWindow(ts) - p.t) > 2)) return {
    ok: false,
    code: 'vencido',
    p,
    msg: 'Pase anterior vencido. Abre tu nuevo QR personal.'
  };
  if (parts[0] === 'MUNC2' && (p.v !== 2 || !/^UNC-[A-Za-z0-9_-]{16}$/.test(p.i))) return {
    ok: false,
    code: 'formato',
    msg: 'Identificador de pase no válido.'
  };
  return {
    ok: true,
    p,
    version: parts[0] === 'MUNC2' ? 2 : 1
  };
}

// ---------- almacén local (localStorage, sincroniza pestañas del mismo dispositivo) ----------
const DEMO_LOGIN_AUTH = {
  salt: 'VU5DLURFTU8tTE9HSU4tMjAyNg',
  iterations: 100000,
  hash: 'HKyvn2cSE00QDxhlODAQtxp-pBsH6UKj5c8q_qW36vI'
};
const EMAIL_DEMOS = {
  '28456123': 'andrea@demo.unc',
  '29871002': 'luis@demo.unc',
  '30112540': 'valentina@demo.unc',
  '14562398': 'admin@demo.unc'
};
function migrateEmailUsers(users) {
  return users.map(u => u.ejemplo && !u.correo && !u.auth && EMAIL_DEMOS[u.cedula] ? {
    ...u,
    correo: EMAIL_DEMOS[u.cedula],
    auth: {
      ...DEMO_LOGIN_AUTH
    }
  } : u);
}

let _serverUser = null;
let _serverSessionChecked = false;
const _isBrowserRuntime = () => typeof window !== 'undefined' && typeof fetch === 'function' && !/^about:/.test(location.href) && location.origin !== 'http://localhost';

function setServerUser(u) {
  _serverUser = u ? { ...u, auth: true } : null;
  _serverSessionChecked = true;
  setState(s => ({ ...s, serverSessionTs: Date.now() }));
}

async function fetchServerSession() {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (!res.ok) return null;
    const data = await res.json();
    setServerUser(data?.authenticated ? data.user : null);
    return data?.user || null;
  } catch {
    return null;
  }
}

async function logoutServerSession() {
  _serverUser = null;
  setState(s => ({ ...s, me: { estudiante: null, admin: null }, serverSessionTs: Date.now() }));
  if (typeof fetch !== 'function') return;
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {}
}

const normalizeEmail = v => String(v || '').trim().toLowerCase();
async function passwordAuth(password, salt) {
  if (!globalThis.crypto?.subtle) throw Error('Abre la app mediante HTTPS o localhost para usar el acceso con contraseña.');
  const bytes = salt ? unb64u(salt) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: bytes,
    iterations: 100000,
    hash: 'SHA-256'
  }, key, 256);
  return {
    salt: b64u(bytes),
    iterations: 100000,
    hash: b64u(new Uint8Array(bits))
  };
}
async function registerEmailAccount(data) {
  const correo = normalizeEmail(data.correo);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return {
    ok: false,
    msg: 'Escribe un correo válido.'
  };
  if (String(data.password || '').length < 8) return {
    ok: false,
    msg: 'La contraseña debe tener al menos 8 caracteres.'
  };
  if (typeof fetch === 'function' && typeof document !== 'undefined' && typeof document.getElementById === 'function' && !globalThis.__MOVI_TEST__) {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          cedula: normCed(data.cedula),
          nombres: String(data.nombres || '').trim(),
          apellidos: String(data.apellidos || '').trim(),
          correo,
          password: data.password,
          rol: data.rol || 'estudiante',
          carrera: String(data.carrera || '').trim(),
          semestre: String(data.semestre || '').trim(),
          telefono: String(data.telefono || '').trim()
        })
      });
      const json = await res.json().catch(() => ({}));
      if (res.status !== 404 && res.status !== 503) {
        if (!res.ok) return { ok: false, msg: json.error || 'No se pudo completar el registro.' };
        setServerUser(json.user);
        return { ok: true, user: { ...json.user, auth: true } };
      }
    } catch {}
  }
  const auth = await passwordAuth(data.password);
  return registerUser({
    ...data,
    correo,
    auth
  });
}
async function loginEmail(correo, password, roles) {
  if (typeof fetch === 'function' && typeof document !== 'undefined' && typeof document.getElementById === 'function' && !globalThis.__MOVI_TEST__) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ correo: normalizeEmail(correo), password: String(password || '') })
      });
      const json = await res.json().catch(() => ({}));
      if (res.status !== 404 && res.status !== 503) {
        if (!res.ok) return { ok: false, msg: json.error || 'Correo o contraseña incorrectos.' };
        if (roles && !roles.includes(json.user?.rol)) {
          return { ok: false, msg: 'Tu rol (' + (json.user?.rol || 'sin rol') + ') no corresponde a esta pestaña.' };
        }
        setServerUser(json.user);
        return { ok: true, user: { ...json.user, auth: true } };
      }
    } catch {}
  }

  const st = getState(),
    email = normalizeEmail(correo),
    u = st.users.find(u => normalizeEmail(u.correo) === email && roles.includes(u.rol));
  if (!u?.auth || u.inactivo) return {
    ok: false,
    msg: 'Correo o contraseña incorrectos.'
  };
  const a = await passwordAuth(password, u.auth.salt);
  if (a.hash !== u.auth.hash) return {
    ok: false,
    msg: 'Correo o contraseña incorrectos.'
  };
  const p = padronFind(st, u.cedula);
  if (p && !p.activo) return {
    ok: false,
    msg: 'Tu registro no está activo en la base UNC.'
  };
  return {
    ok: true,
    user: u
  };
}
async function activateLegacyEmail(id, correo, password) {
  const st = getState(),
    u = st.users.find(u => u.id === id),
    email = normalizeEmail(correo);
  if (!u || u.auth) return {
    ok: false,
    msg: 'Esta cuenta ya tiene acceso configurado.'
  };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) return {
    ok: false,
    msg: 'Indica un correo válido y una contraseña de al menos 8 caracteres.'
  };
  if (st.users.some(x => x.id !== id && normalizeEmail(x.correo) === email)) return {
    ok: false,
    msg: 'Ya hay una cuenta con ese correo.'
  };
  const auth = await passwordAuth(password);
  const now = getState();
  if (now.users.some(x => x.id !== id && normalizeEmail(x.correo) === email) || now.users.find(x => x.id === id)?.auth) return {
    ok: false,
    msg: 'La cuenta cambió. Vuelve a intentarlo.'
  };
  const user = {
    ...now.users.find(x => x.id === id),
    correo: email,
    auth
  };
  setState(s => ({
    ...s,
    users: s.users.map(x => x.id === id ? user : x)
  }));
  return {
    ok: true,
    user
  };
}
const KEY = 'movi-unc-piloto-v2';
const blank = () => ({
  v: 1,
  users: [],
  padron: [],
  padronMeta: null,
  boardings: [],
  alerts: [],
  outbox: 0,
  unit: {
    ...UNIT_DEFAULT
  },
  trip: null,
  live: null,
  trail: [],
  me: {
    estudiante: null,
    admin: null
  },
  fleet: [{
    ...UNIT_DEFAULT
  }],
  drivers: [],
  driverSession: null,
  routes: [],
  stopRequests: [],
  remoteStopCounts: {},
  trips: [],
  tripsByUnit: {}
});
function seed() {
  const st = blank(),
    now = Date.now();
  const ex = [{
    nombres: 'Andrea',
    apellidos: 'Salas Pérez',
    cedula: '28456123',
    rol: 'estudiante',
    carrera: 'Ingeniería en Inteligencia Artificial',
    semestre: '5'
  }, {
    nombres: 'Luis',
    apellidos: 'Gómez Rivas',
    cedula: '29871002',
    rol: 'estudiante',
    carrera: 'Ingeniería en Inteligencia Artificial',
    semestre: '3'
  }, {
    nombres: 'Valentina',
    apellidos: 'Ortega',
    cedula: '30112540',
    rol: 'estudiante',
    carrera: 'Biología (ejemplo)',
    semestre: '1'
  }, {
    nombres: 'Carlos',
    apellidos: 'Méndez',
    cedula: '14562398',
    carnet: '',
    rol: 'administrativo',
    carrera: 'Coordinación de Transporte',
    semestre: ''
  }];
  st.drivers = [{
    id: 'driver-demo',
    nombre: 'Conductor de demostración',
    cedula: '10000001',
    licencia: 'Por cargar',
    unidad: 'UNC-01',
    pinHash: b64u(hmac(DEMO_KEY, 'driver-demo:2468')),
    ejemplo: true
  }];
  st.users = ex.map((u, i) => ({
    id: 'ej' + (i + 1),
    ...u,
    correo: '',
    telefono: '',
    consent: true,
    creado: now - 86400000 * (5 - i),
    ejemplo: true
  }));
  const pos = [[10.40018, -66.96877], [10.39889, -66.97112], [10.39613, -66.97495]];
  st.boardings = [0, 1, 3].map((k, i) => {
    const u = st.users[k];
    return {
      id: 'eb' + i,
      ts: now - 3600000 * (3 - i) * 0.6,
      userId: u.id,
      cedula: u.cedula,
      nombre: fullName(u),
      rol: u.rol,
      carrera: u.carrera,
      unidad: 'UNC-01',
      lat: pos[i][0],
      lon: pos[i][1],
      metodo: 'simulado',
      resultado: 'ok',
      ejemplo: true
    };
  });
  st.users = migrateEmailUsers(st.users);
  st.routes = ensureIVICRoutes(st.routes, st.fleet);
  return st;
}
function loadState() {
  try {
    const s = localStorage.getItem(KEY);
    if (s) {
      const o = JSON.parse(s);
      if (o && o.v === 1) return {
        ...blank(),
        ...o,
        unit: {
          ...UNIT_DEFAULT,
          ...(o.unit || {})
        },
        me: {
          ...blank().me,
          ...(o.me || {})
        }
      };
    }
  } catch (e) {}
  return seed();
}
function migrateState(s) {
  const unit = {
    ...UNIT_DEFAULT,
    ...(s.unit || {})
  };
  const fleet = Array.isArray(s.fleet) && s.fleet.length ? s.fleet : [unit];
  const trip = s.trip && !s.trip.unidad ? {
    ...s.trip,
    unidad: unit.id
  } : s.trip;
  return {
    ...blank(),
    ...s,
    users: migrateEmailUsers(s.users || []),
    unit,
    fleet,
    trip,
    drivers: Array.isArray(s.drivers) && s.drivers.length ? s.drivers : seed().drivers,
    routes: ensureIVICRoutes(s.routes || [], fleet),
    trips: s.trips || [],
    tripsByUnit: Object.keys(s.tripsByUnit || {}).length ? s.tripsByUnit : trip ? {
      [unit.id]: trip
    } : {},
    driverSession: s.driverSession || null
  };
}
let STATE = migrateState(loadState());
const subs = new Set();
let saveT = null;
function persist() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try {
      // las fotos de abordaje solo se guardan para los 25 eventos más recientes (privacidad y espacio)
      const st = {
        ...STATE,
        boardings: STATE.boardings.map((b, i, arr) => i < arr.length - 25 && b.foto ? {
          ...b,
          foto: undefined
        } : b),
        alerts: STATE.alerts.map((a, i, arr) => i < arr.length - 25 && a.foto ? {
          ...a,
          foto: undefined
        } : a)
      };
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {}
  }, 250);
}
function setState(fn) {
  STATE = typeof fn === 'function' ? fn(STATE) : {
    ...STATE,
    ...fn
  };
  persist();
  subs.forEach(f => f());
}
const getState = () => STATE;
try {
  window.addEventListener('storage', e => {
    if (e.key === KEY && e.newValue) {
      try {
        STATE = migrateState(JSON.parse(e.newValue));
        subs.forEach(f => f());
      } catch (_) {}
    }
  });
} catch (e) {}
function useStore(sel) {
  return useSyncExternalStore(cb => {
    subs.add(cb);
    return () => subs.delete(cb);
  }, () => sel(STATE));
}
function resetDemo(keepPadron) {
  setState(s => {
    const n = seed();
    if (keepPadron) {
      n.padron = s.padron;
      n.padronMeta = s.padronMeta;
    }
    return n;
  });
}
function clearExamples() {
  setState(s => ({
    ...s,
    users: s.users.filter(u => !u.ejemplo),
    boardings: s.boardings.filter(b => !b.ejemplo),
    me: {
      estudiante: s.me.estudiante && s.me.estudiante.startsWith('ej') ? null : s.me.estudiante,
      admin: s.me.admin && s.me.admin.startsWith('ej') ? null : s.me.admin
    }
  }));
}

// ---------- base de datos de la universidad (padrón) ----------
const PADRON_COLS = ['cedula', 'carnet', 'nombres', 'apellidos', 'rol', 'carrera', 'semestre', 'estatus', 'correo'];
const COL_ALIAS = {
  cedula: ['cedula', 'cédula', 'ci', 'c.i.', 'documento', 'cedula_identidad'],
  carnet: ['carnet', 'carne', 'carné', 'matricula', 'matrícula', 'expediente'],
  nombres: ['nombres', 'nombre', 'primer_nombre'],
  apellidos: ['apellidos', 'apellido'],
  rol: ['rol', 'tipo', 'tipo_usuario', 'condicion', 'condición'],
  carrera: ['carrera', 'programa', 'pnf', 'dependencia', 'departamento', 'unidad'],
  semestre: ['semestre', 'trayecto', 'periodo', 'año'],
  estatus: ['estatus', 'status', 'estado', 'activo'],
  correo: ['correo', 'email', 'e-mail', 'correo_institucional']
};
function parseCSV(text) {
  const rows = [];
  let row = [],
    cur = '',
    q = false;
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;else if (c === sep) {
      row.push(cur);
      cur = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur);
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
      cur = '';
    } else cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    if (row.some(x => x.trim())) rows.push(row);
  }
  return rows;
}
function normalizePadron(records) {
  if (!records.length) return {
    rows: [],
    missing: PADRON_COLS,
    mapped: {}
  };
  const keys = Object.keys(records[0]);
  const norm = k => k.toLowerCase().trim().replace(/\s+/g, '_');
  const mapped = {};
  PADRON_COLS.forEach(c => {
    const hit = keys.find(k => COL_ALIAS[c].includes(norm(k)));
    if (hit) mapped[c] = hit;
  });
  const roleOf = v => {
    const s = String(v || '').toLowerCase();
    if (s.startsWith('doc') || s.includes('invest') || s.includes('profe')) return 'docente';
    if (s.startsWith('adm') || s.includes('obrer') || s.includes('emple') || s.includes('personal')) return 'administrativo';
    return 'estudiante';
  };
  const rows = records.map(r => {
    const o = {};
    PADRON_COLS.forEach(c => {
      o[c] = mapped[c] ? String(r[mapped[c]] ?? '').trim() : '';
    });
    o.cedula = normCed(o.cedula);
    o.rol = roleOf(o.rol);
    const e = o.estatus.toLowerCase();
    o.activo = !(e && /(inac|retir|susp|no|false|0|egres)/.test(e));
    return o;
  }).filter(o => o.cedula);
  return {
    rows,
    missing: PADRON_COLS.filter(c => !mapped[c]),
    mapped
  };
}
function readPadronFile(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('No se pudo leer el archivo.'));
    fr.onload = () => {
      try {
        const txt = String(fr.result).replace(/^﻿/, '');
        let recs;
        if (/\.json$/i.test(file.name) || /^\s*[\[{]/.test(txt)) {
          const j = JSON.parse(txt);
          recs = Array.isArray(j) ? j : j.data || j.rows || j.estudiantes || [];
        } else {
          const rows = parseCSV(txt);
          const h = rows.shift() || [];
          recs = rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
        }
        res(normalizePadron(recs));
      } catch (e) {
        rej(new Error('Formato no reconocido: usa CSV (separado por coma o punto y coma) o JSON.'));
      }
    };
    fr.readAsText(file);
  });
}
const padronFind = (st, ced) => {
  const c = normCed(ced);
  return st.padron.find(p => p.cedula === c) || null;
};

// ---------- registro ----------
function registerUser(data) {
  const st = getState();
  const ced = normCed(data.cedula);
  const email = normalizeEmail(data.correo);
  if (!email || !data.auth?.hash) return {
    ok: false,
    msg: 'Completa correo y contraseña.'
  };
  if (st.users.some(u => normalizeEmail(u.correo) === email)) return {
    ok: false,
    msg: 'Ya existe una cuenta con ese correo.'
  };
  if (st.users.some(u => normCed(u.cedula) === ced)) return {
    ok: false,
    msg: 'Ya existe un registro con esa cédula. Usa "Ya tengo cuenta".'
  };
  let pad = null;
  if (st.padron.length) {
    pad = padronFind(st, ced);
    if (pad && !pad.activo) return {
      ok: false,
      msg: 'La UNC reporta esa cédula como inactiva. Consulta con Control de Estudios.'
    };
  }
  const u = {
    id: uid(),
    nombres: pad && pad.nombres || data.nombres.trim(),
    apellidos: pad && pad.apellidos || data.apellidos.trim(),
    cedula: ced,
    rol: pad && pad.rol || data.rol || 'estudiante',
    carrera: pad && pad.carrera || data.carrera || '',
    semestre: pad && pad.semestre || data.semestre || '',
    correo: email,
    auth: data.auth,
    telefono: data.telefono || '',
    consent: true,
    creado: Date.now(),
    verificado: !!pad
  };
  setState(s => ({
    ...s,
    users: [...s.users, u]
  }));
  return {
    ok: true,
    user: u
  };
}

// ---------- validación de abordaje (lo que corre en la tablet) ----------
function validateScan(text, {
  metodo = 'usb-hid',
  pos = null,
  ts = Date.now()
} = {}) {
  const st = getState(),
    d = currentDriver(st);
  if (!d) return {
    id: uid(),
    ts,
    resultado: 'no_autorizado',
    motivo: 'Inicia sesión como conductor.'
  };
  const unit = st.fleet.find(u => u.id === d.unidad),
    trip = st.tripsByUnit[d.unidad];
  if (!unit || !trip) return {
    id: uid(),
    ts,
    unidad: d.unidad,
    resultado: 'sin_recorrido',
    motivo: 'Inicia un recorrido antes de recibir pasajeros.'
  };
  const base = {
    id: uid(),
    ts,
    unidad: unit.id,
    tripId: trip.id,
    routeId: trip.routeId || null,
    conductorId: d.id,
    conductor: d.nombre,
    lat: pos?.lat ?? null,
    lon: pos?.lon ?? null,
    metodo
  };
  const record = b => {
    setState(s => {
      const nextTrips = b.resultado === "ok" ? [...(s.activePassengerTrips || []), {
        id: uid(),
        unidad_id: unit.id,
        tripId: trip.id,
        ruta_id: trip.routeId || null,
        pasajero_id: b.userId || b.credencial || b.cedula,
        credencial: b.credencial || "",
        nombre: b.nombre || "Pasajero",
        perfil_tarifario: b.rol || "general",
        metodo_validacion: b.metodo === "nfc" ? "NFC" : "QR_DINAMICO",
        parada_abordaje_id: null,
        parada_destino_id: null,
        parada_destino_nombre: null,
        estado_viaje: ESTADOS_VIAJE.ABORDO_SIN_DESTINO,
        timestamp_abordaje: b.ts,
        timestamp_solicitud_parada: null,
        timestamp_descenso: null
      }] : (s.activePassengerTrips || []);
      return {
        ...s,
        boardings: [...s.boardings, b],
        activePassengerTrips: nextTrips,
        outbox: s.outbox + 1
      };
    });
    return b;
  };
  const r = readToken(text, ts);
  if (!r.ok) return record({
    ...base,
    resultado: r.code === 'vencido' ? 'vencido' : 'invalido',
    motivo: r.msg
  });
  const match = u => r.version === 2 ? credentialId(u) === r.p.i : u.id === r.p.i || normCed(u.cedula) === r.p.c;
  const local = st.users.find(match),
    pad = st.padron.find(match);
  if (local?.inactivo) return record({
    ...base, resultado: 'no_autorizado', motivo: 'Cuenta inactiva en este dispositivo.'
  });
  if (pad && !pad.activo) return record({
    ...base,
    resultado: 'no_autorizado',
    motivo: 'Persona inactiva en la base UNC.'
  });
  const u = pad || local || (r.version === 2 ? {
    id: r.p.i,
    nombres: r.p.n || 'Pasajero piloto',
    apellidos: '',
    cedula: r.p.c || r.p.i,
    rol: r.p.r || 'estudiante',
    carrera: '',
    carnet: '',
    semestre: ''
  } : null);
  if (!u) return record({
    ...base,
    resultado: 'no_autorizado',
    motivo: 'Pase desconocido: actualiza el QR desde tu sesión.'
  });
  const info = {
    userId: local?.id || r.p.i,
    credencial: credentialId(u),
    cedula: normCed(u.cedula),
    nombre: fullName(u),
    rol: u.rol,
    carrera: u.carrera || '',
    semestre: u.semestre || '',
    fuente: pad ? 'padron' : local ? 'registro' : 'qr-piloto'
  };
  const dup = st.boardings.find(b => b.resultado === 'ok' && b.cedula === info.cedula && b.unidad === unit.id && b.tripId === trip.id);
  if (dup) return record({
    ...base,
    ...info,
    resultado: 'duplicado',
    motivo: 'Ya ingresó en este recorrido a las ' + hhmm(dup.ts) + '.'
  });
  return record({
    ...base,
    ...info,
    resultado: 'ok'
  });
}
function addAlert(a) {
  const al = {
    id: uid(),
    ts: Date.now(),
    unidad: getState().unit.id,
    ...a
  };
  setState(s => ({
    ...s,
    alerts: [...s.alerts, al],
    outbox: s.outbox + 1
  }));
  return al;
}
const RESULT_INFO = {
  ok: {
    k: 'ok',
    t: 'Acceso permitido'
  },
  duplicado: {
    k: 'warn',
    t: 'Ya registrado en este recorrido'
  },
  vencido: {
    k: 'warn',
    t: 'QR vencido'
  },
  invalido: {
    k: 'bad',
    t: 'QR no válido'
  },
  no_autorizado: {
    k: 'bad',
    t: 'No autorizado'
  },
  sin_recorrido: {
    k: 'warn',
    t: 'Inicia un recorrido'
  }
};

const STAFF_PASS_ROLES = ['administrativo', 'docente'];
function currentPassenger(st, view) {
  const roles = view === 'estudiante' ? ['estudiante'] : STAFF_PASS_ROLES;
  if (_serverUser && roles.includes(_serverUser.rol)) return _serverUser;
  const user = st.users.find(u => u.id === st.me[view] && !u.inactivo && roles.includes(u.rol));
  if (!user) return null;
  const padMatch = st.padron.length ? padronFind(st, user.cedula) : null;
  if (padMatch && !padMatch.activo) return null;
  return user;
}
// Credencial independiente del pase QR y del PIN del conductor.
const DEMO_INTERNAL_ACCESS = { salt: '6wbIr1yvpVPBZbB5h9e2Zg', hash: 'f_ebj1Z5_hEhKRXE60nN4TnusAOyaLyB68rObQT49Ds' };
async function verifyInternalAccess(driverId, code, password) {
  if (!driverId || currentDriver()?.id !== driverId || !/^\d{4}$/.test(code) || !password) return false;
  const access = await passwordAuth(code + ':' + password, DEMO_INTERNAL_ACCESS.salt);
  return access.hash === DEMO_INTERNAL_ACCESS.hash && currentDriver()?.id === driverId;
}

// ---------- recorrido y ocupación ----------
function currentDriver(st = getState()) {
  return st.drivers.find(d => d.id === st.driverSession) || null;
}
function driverPin(id, pin) {
  return b64u(hmac(DEMO_KEY, id + ':' + pin));
}
function loginDriver(id, pin) {
  const st = getState(),
    d = st.drivers.find(x => x.id === id);
  if (!d || d.pinHash !== driverPin(id, pin)) return {
    ok: false,
    msg: 'Conductor o PIN incorrecto.'
  };
  const unit = st.fleet.find(u => u.id === d.unidad);
  if (!unit) return {
    ok: false,
    msg: 'Esta unidad no está disponible.'
  };
  setState(s => ({
    ...s,
    driverSession: id,
    unit: {
      ...unit
    },
    trip: s.tripsByUnit[unit.id] || null,
    live: s.live?.unidad === unit.id ? s.live : null,
    trail: []
  }));
  return {
    ok: true
  };
}
function logoutDriver() {
  try {
    sessionStorage.removeItem("unc-unit-token");
  } catch {}
  setState(s => ({
    ...s,
    driverSession: null,
    trip: null
  }));
}
function registerDriver(f) {
  const st = getState();
  if (!f.nombre.trim() || normCed(f.cedula).length < 6 || !/^\d{4,8}$/.test(f.pin)) return {
    ok: false,
    msg: 'Completa nombre, cédula y un PIN de 4 a 8 números.'
  };
  const unidad = f.unidad.trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,20}$/.test(unidad)) return {
    ok: false,
    msg: 'Usa un código de unidad de 2 a 20 letras, números o guiones.'
  };
  if (st.drivers.some(d => normCed(d.cedula) === normCed(f.cedula))) return {
    ok: false,
    msg: 'Ya existe un conductor con esta cédula.'
  };
  const id = uid(),
    d = {
      id,
      nombre: f.nombre.trim(),
      cedula: normCed(f.cedula),
      licencia: f.licencia.trim(),
      unidad,
      pinHash: driverPin(id, f.pin)
    };
  const unit = {
    ...UNIT_DEFAULT,
    ...(st.fleet.find(u => u.id === unidad) || {}),
    id: unidad,
    chofer: d.nombre,
    placa: f.placa.trim(),
    capacidad: Math.max(1, Math.min(120, Number(f.capacidad) || 32))
  };
  setState(s => ({
    ...s,
    drivers: [...s.drivers, d],
    unit: s.unit.id === unidad ? {
      ...s.unit,
      ...unit
    } : s.unit,
    fleet: s.fleet.some(u => u.id === unidad) ? s.fleet.map(u => u.id === unidad ? unit : u) : [...s.fleet, unit],
    routes: ensureIVICRoutes(s.routes, [...s.fleet, unit])
  }));
  return {
    ok: true,
    id
  };
}
function startTrip(routeId = null) {
  const st = getState(),
    d = currentDriver(st);
  if (!d) return {
    ok: false,
    msg: 'Inicia sesión como conductor.'
  };
  if (st.tripsByUnit[d.unidad]) return {
    ok: false,
    msg: 'Ya hay un recorrido activo en esta unidad.'
  };
  const route = routeId ? st.routes.find(r => r.id === routeId && r.unidad === d.unidad) : null;
  if (routeId && !route) return {
    ok: false,
    msg: 'La ruta no está asignada a tu unidad.'
  };
  const trip = {
    id: uid(),
    start: Date.now(),
    unidad: d.unidad,
    conductorId: d.id,
    routeId: route?.id || null,
    routeName: route?.nombre || 'Prueba sin ruta asignada',
    bajadas: 0,
    nextStop: 0,
    visitedStopIds: []
  };
  setState(s => ({
    ...s,
    trip,
    tripsByUnit: {
      ...s.tripsByUnit,
      [d.unidad]: trip
    },
    trips: [...s.trips, trip]
  }));
  return {
    ok: true,
    trip
  };
}
function endTrip() {
  const st = getState(),
    d = currentDriver(st);
  if (!d) return;
  const t = st.tripsByUnit[d.unidad];
  if (!t) return;
  setState(s => {
    const map = {
      ...s.tripsByUnit
    };
    delete map[d.unidad];
    const now = Date.now();
    return {
      ...s,
      trip: null,
      tripsByUnit: map,
      activePassengerTrips: (s.activePassengerTrips || []).map(v =>
        v.unidad_id === d.unidad && v.estado_viaje !== ESTADOS_VIAJE.DESCENSO_CONFIRMADO
          ? { ...v, estado_viaje: ESTADOS_VIAJE.DESCENSO_CONFIRMADO, timestamp_descenso: now }
          : v
      ),
      trips: s.trips.map(x => x.id === t.id ? {
        ...t,
        end: now
      } : x)
    };
  });
}
function onBoardCount(st) {
  const d = currentDriver(st),
    trip = d ? st.tripsByUnit[d.unidad] : null;
  if (!trip) return 0;
  return Math.max(0, st.boardings.filter(b => b.resultado === 'ok' && b.unidad === d.unidad && b.tripId === trip.id).length - (trip.bajadas || 0) - (trip.ajusteAforo || 0));
}
function resetCabinOccupancy(expectedTripId) {
  const st = getState(), driver = currentDriver(st);
  const trip = driver && st.tripsByUnit[driver.unidad];
  const aboard = onBoardCount(st);
  if (!trip || trip.id !== expectedTripId || !aboard) return;
  const updated = { ...trip, ajusteAforo: (trip.ajusteAforo || 0) + aboard };
  setState(s => ({
    ...s, trip: updated, tripsByUnit: { ...s.tripsByUnit, [driver.unidad]: updated }
  }));
}
function addBajada(n = 1) {
  const st = getState(),
    d = currentDriver(st),
    t = d && st.tripsByUnit[d.unidad];
  if (!t) return;
  const previous = t.bajadas || 0;
  const bajadas = previous + Math.min(onBoardCount(st), Math.max(0, Math.floor(Number(n) || 0)));
  if (bajadas <= previous) return;
  const updated = {
    ...t, bajadas,
    salidas: [...(t.salidas || []), { ts: Date.now(), count: bajadas - previous }]
  };
  setState(s => ({
    ...s,
    trip: updated,
    tripsByUnit: {
      ...s.tripsByUnit,
      [d.unidad]: updated
    }
  }));
}
function saveDriverRoute(f) {
  const st = getState(),
    d = currentDriver(st);
  if (!d) return {
    ok: false,
    msg: 'Acceso de conductor requerido.'
  };
  const nombre = String(f.nombre || '').trim(),
    stops = Array.isArray(f.paradas) ? f.paradas.map(x => typeof x === 'string' ? x.trim() : String(x.nombre || '').trim()).filter(Boolean) : String(f.paradas || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (!nombre || nombre.length > 100 || stops.length < 2 || stops.length > 80 || stops.some(x => x.length > 140)) return {
    ok: false,
    msg: 'Indica el nombre y entre 2 y 80 paradas, una por línea.'
  };
  if (f.hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.hora)) return {
    ok: false,
    msg: 'Hora inválida.'
  };
  const route = {
    id: uid(),
    unidad: d.unidad,
    nombre,
    paradas: stops,
    hora: f.hora || '',
    indicaciones: String(f.indicaciones || '').slice(0, 2000),
    creada: Date.now()
  };
  setState(s => ({
    ...s,
    routes: [...s.routes, route]
  }));
  return {
    ok: true,
    route
  };
}
function advanceDriverStop() {
  const st = getState(),
    d = currentDriver(st),
    t = d && st.tripsByUnit[d.unidad];
  const r = t && st.routes.find(r => r.id === t.routeId);
  if (!r) return;
  const next = nextRouteStop(r, t, st);
  if (!next) return;
  const updated = {
    ...t,
    nextStop: next.index + 1,
    visitedStopIds: [...(t.visitedStopIds || []), next.id]
  };
  setState(s => ({
    ...s,
    trip: updated,
    tripsByUnit: {
      ...s.tripsByUnit,
      [d.unidad]: updated
    }
  }));
}
function driverBoardings(st = getState(), onlyTrip = false) {
  const d = currentDriver(st);
  if (!d) return [];
  const t = st.tripsByUnit[d.unidad];
  return st.boardings.filter(b => b.unidad === d.unidad && (!onlyTrip || t && b.tripId === t.id));
}

// ---------- GPS: real (tablet) o simulado en el campus ----------
const SIM_PATH = window.UNC_GEO && window.UNC_GEO.sim || [[10.4022, -66.9663], [10.3955, -66.9753]];
const hav = (a, b) => {
  const R = 6371000,
    t = Math.PI / 180,
    dl = (b[0] - a[0]) * t,
    dn = (b[1] - a[1]) * t,
    x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const SIM_CUM = (() => {
  const c = [0];
  for (let i = 1; i < SIM_PATH.length; i++) c.push(c[i - 1] + hav(SIM_PATH[i - 1], SIM_PATH[i]));
  return c;
})();
function simAt(dist) {
  const L = SIM_CUM[SIM_CUM.length - 1];
  let d = dist % (2 * L);
  const back = d > L;
  if (back) d = 2 * L - d;
  let i = 1;
  while (i < SIM_CUM.length - 1 && SIM_CUM[i] < d) i++;
  const f = (d - SIM_CUM[i - 1]) / Math.max(1, SIM_CUM[i] - SIM_CUM[i - 1]);
  const a = SIM_PATH[i - 1],
    b = SIM_PATH[i];
  const lat = a[0] + (b[0] - a[0]) * f,
    lon = a[1] + (b[1] - a[1]) * f;
  let hd = Math.atan2((b[1] - a[1]) * Math.cos(lat * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI;
  if (back) hd += 180;
  return {
    lat,
    lon,
    heading: (hd + 360) % 360
  };
}

function clearLive() {
  setState(s => s.live ? { ...s, live: null } : s);
}

function pushLive(live) {
  setState(s => {
    const tr = s.trail.slice(-79);
    const last = tr[tr.length - 1];
    if (!last || hav([last[0], last[1]], [live.lat, live.lon]) > 12 || live.ts - last[2] > 15000) tr.push([+live.lat.toFixed(6), +live.lon.toFixed(6), live.ts]);
    return {
      ...s,
      live: {
        ...live,
        unidad: s.unit.id
      },
      trail: tr
    };
  });
}

// ---------- sonido de validación (pitidos por perfil) ----------
let AC = null;
function beep(kind) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const seq = kind === 'ok' ? [[880, .09]] : kind === 'a' ? [[880, .08], [0, .06], [880, .08]] : kind === 'd' ? [[660, .09], [990, .12]] : kind === 'warn' ? [[520, .15]] : [[300, .28]];
    let t = AC.currentTime;
    seq.forEach(([f, d]) => {
      if (f) {
        const o = AC.createOscillator(),
          g = AC.createGain();
        o.frequency.value = f;
        o.type = 'sine';
        g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(.25, t + .01);
        g.gain.exponentialRampToValueAtTime(.0001, t + d);
        o.connect(g).connect(AC.destination);
        o.start(t);
        o.stop(t + d + .02);
      }
      t += d;
    });
  } catch (e) {}
}

// ---------- exportación CSV (copiar) ----------
function toCSV(rows, cols) {
  const esc = v => {
    const s = v == null ? '' : String(v);
    return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
}
async function copyText(t) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch (e) {
    return false;
  }
}

// Acumula teclas HID sin capturar formularios; Enter cierra cada lectura.
function createHidBuffer() {
  let value = '',
    last = 0;
  return {
    reset() {
      value = '';
      last = 0;
    },
    active() {
      return /^MUNC[12]\./.test(value);
    },
    key(key, now = Date.now()) {
      if (now - last > 1500) value = '';
      last = now;
      if (key === 'Enter') {
        const out = value;
        value = '';
        return /^MUNC[12]\./.test(out) ? out : null;
      }
      if (key.length === 1) {
        value += key;
        if (value.length <= 6 && !['MUNC1.', 'MUNC2.'].some(p => p.startsWith(value))) value = key === 'M' ? 'M' : '';
        if (value.length > 2048) value = '';
      }
      return null;
    }
  };
}
function tabletSetup(unitId) {
  const s = getState(),
    unit = s.fleet.find(u => u.id === unitId);
  if (!unit) return null;
  return {
    format: 'UNC-TABLET-1',
    unit,
    drivers: s.drivers.filter(d => d.unidad === unitId),
    routes: s.routes.filter(r => r.unidad === unitId),
    padron: s.padron,
    users: s.users.map(({
      correo,
      telefono,
      auth,
      ...u
    }) => u)
  };
}
function importTabletSetup(data) {
  if (!data || data.format !== 'UNC-TABLET-1' || !data.unit || !/^[A-Z0-9-]{2,20}$/.test(data.unit.id) || !Array.isArray(data.drivers) || !Array.isArray(data.routes) || !Array.isArray(data.padron) || !Array.isArray(data.users)) return {
    ok: false,
    msg: 'Archivo de tablet no válido.'
  };
  const id = data.unit.id,
    drivers = data.drivers.filter(d => d.unidad === id && typeof d.id === 'string' && typeof d.nombre === 'string' && typeof d.pinHash === 'string'),
    routes = data.routes.filter(r => r.unidad === id && Array.isArray(r.paradas) && r.paradas.every(p => typeof p === 'string')),
    people = a => a.filter(u => u && normCed(u.cedula) && typeof u.nombres === 'string' && typeof u.apellidos === 'string' && ROLES[u.rol]);
  if (!drivers.length) return {
    ok: false,
    msg: 'Falta el conductor asignado a esta tablet.'
  };
  const unit = {
    id,
    placa: String(data.unit.placa || ''),
    modelo: String(data.unit.modelo || 'Unidad UNC'),
    capacidad: Math.max(1, Math.min(120, Number(data.unit.capacidad) || 32)),
    gps: 'off'
  };
  setState(s => ({
    ...s,
    fleet: [...s.fleet.filter(u => u.id !== id), unit],
    drivers: [...s.drivers.filter(d => d.unidad !== id), ...drivers],
    routes: ensureIVICRoutes([...s.routes.filter(r => r.unidad !== id), ...routes], [...s.fleet.filter(u => u.id !== id), unit]),
    padron: people(data.padron),
    users: [...s.users.filter(u => !data.users.some(p => normCed(p.cedula) === normCed(u.cedula))), ...people(data.users).map(({
      auth,
      ...u
    }) => {
      const old = s.users.find(x => normCed(x.cedula) === normCed(u.cedula));
      return old?.auth ? {
        ...u,
        id: old.id,
        correo: old.correo,
        auth: old.auth
      } : u;
    })],
    driverSession: null,
    trip: null
  }));
  return {
    ok: true,
    msg: 'Tablet configurada: ' + id
  };
}


const ESTADOS_VIAJE = {
  ABORDO_SIN_DESTINO: "ABORDO_SIN_DESTINO",
  PARADA_SOLICITADA: "PARADA_SOLICITADA",
  DESCENSO_CONFIRMADO: "DESCENSO_CONFIRMADO"
};
const PRIORITY_PROFILES = new Set(["estudiante", "adulto_mayor", "discapacidad"]);
const GEOFENCE_DESCENSO_M = 35;
const VELOCIDAD_DETENCION_KMH = 3;
const TIEMPO_DETENCION_MS = 4000;
const _dwellByUnit = {};

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = d => d * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeOccupancyMetrics(onb, cap) {
  const C = Math.max(0, Number(cap) || 0);
  const P = Math.max(0, Number(onb) || 0);
  const asientosOcupados = Math.min(P, C);
  const puestosDisponibles = Math.max(0, C - P);
  const usuariosParados = Math.max(0, P - C);
  const unidadLlena = C > 0 && P >= C;
  return { P, C, asientosOcupados, puestosDisponibles, usuariosParados, unidadLlena };
}

function publicOccupancyInfo(onb, cap) {
  const m = computeOccupancyMetrics(onb, cap);
  const pct = m.C ? (m.P / m.C) * 100 : 0;
  const lvl = m.unidadLlena || pct >= 88 ? 2 : pct >= 60 ? 1 : 0;
  const label = m.usuariosParados > 0
    ? `Unidad llena · ${m.usuariosParados} usuario${m.usuariosParados === 1 ? '' : 's'} parado${m.usuariosParados === 1 ? '' : 's'}`
    : m.unidadLlena ? "Unidad llena · 0 puestos disponibles"
    : lvl === 1 ? "Aforo medio"
    : "Aforo bajo (Asientos libres)";
  return {
    onb: m.P,
    cap: m.C,
    free: m.puestosDisponibles,
    asientosOcupados: m.asientosOcupados,
    puestosDisponibles: m.puestosDisponibles,
    usuariosParados: m.usuariosParados,
    unidadLlena: m.unidadLlena,
    pct,
    lvl,
    label
  };
}

function activePassengerTripsForUnit(st, unitId) {
  return (st.activePassengerTrips || []).filter(
    v => v.unidad_id === unitId && v.estado_viaje !== ESTADOS_VIAJE.DESCENSO_CONFIRMADO
  );
}

function priorityOccupiedCount(st, unitId) {
  return activePassengerTripsForUnit(st, unitId).filter(v => PRIORITY_PROFILES.has(v.perfil_tarifario)).length;
}

function solicitarParadaViaje({ viajeId, unidadId, paradaDestinoId, paradaNombre }) {
  const now = Date.now();
  let updated = null;
  setState(s => ({
    ...s,
    activePassengerTrips: (s.activePassengerTrips || []).map(v => {
      if (v.id !== viajeId || (unidadId && v.unidad_id !== unidadId)) return v;
      if (v.estado_viaje === ESTADOS_VIAJE.DESCENSO_CONFIRMADO) return v;
      updated = {
        ...v,
        parada_destino_id: paradaDestinoId,
        parada_destino_nombre: paradaNombre || paradaDestinoId,
        estado_viaje: ESTADOS_VIAJE.PARADA_SOLICITADA,
        timestamp_solicitud_parada: now
      };
      return updated;
    }),
    outbox: s.outbox + 1
  }));
  return updated;
}


function addBajadaWithUndo(n = 1) {
  const st = getState(), d = currentDriver(st), t = d && st.tripsByUnit[d.unidad];
  if (!t) return 0;
  const avail = onBoardCount(st);
  const count = Math.min(avail, Math.max(0, Math.floor(Number(n) || 0)));
  if (!count) return 0;
  addBajada(count);
  setState(s => ({
    ...s,
    lastExitUndo: { unidad: d.unidad, tripId: t.id, count, ts: Date.now() }
  }));
  return count;
}

function undoLastBajada() {
  const st = getState(), u = st.lastExitUndo, d = currentDriver(st);
  if (!u || !d || u.unidad !== d.unidad) return false;
  if (Date.now() - u.ts > 5500) {
    setState(s => ({ ...s, lastExitUndo: null }));
    return false;
  }
  const t = st.tripsByUnit[d.unidad];
  if (!t || t.id !== u.tripId) return false;
  const nextBajadas = Math.max(0, (t.bajadas || 0) - u.count);
  const updated = { ...t, bajadas: nextBajadas, salidas: (t.salidas || []).slice(0, -1) };
  setState(s => ({
    ...s,
    trip: updated,
    tripsByUnit: { ...s.tripsByUnit, [d.unidad]: updated },
    lastExitUndo: null
  }));
  return true;
}

function clearStopRequestsForStop(unidadId, tripId, stopId) {
  if (!stopId) return;
  setState(s => ({
    ...s,
    stopRequests: (s.stopRequests || []).filter(
      q => !(q.unidad === unidadId && (!tripId || q.tripId === tripId) && q.stopId === stopId)
    )
  }));
}

function confirmarDescensoPorParada(unidadId, paradaDestinoId = null, cantidad = null) {
  const st = getState();
  const active = activePassengerTripsForUnit(st, unidadId);
  let targets = paradaDestinoId
    ? active.filter(v => v.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA && v.parada_destino_id === paradaDestinoId)
    : active.filter(v => v.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA);
  if (!targets.length && !paradaDestinoId) targets = active;
  if (cantidad != null) targets = targets.slice(0, Math.max(0, cantidad));
  const ids = new Set(targets.map(t => t.id));
  const now = Date.now();
  if (ids.size) {
    setState(s => ({
      ...s,
      activePassengerTrips: (s.activePassengerTrips || []).map(v =>
        ids.has(v.id) ? { ...v, estado_viaje: ESTADOS_VIAJE.DESCENSO_CONFIRMADO, timestamp_descenso: now } : v
      )
    }));
    addBajada(ids.size);
    if (paradaDestinoId) {
      const tripId = st.tripsByUnit[unidadId]?.id || null;
      clearStopRequestsForStop(unidadId, tripId, paradaDestinoId);
    }
  } else if (paradaDestinoId) {
    const tripId = st.tripsByUnit[unidadId]?.id || null;
    const reqs = (st.stopRequests || []).filter(q => q.unidad === unidadId && (!tripId || q.tripId === tripId) && q.stopId === paradaDestinoId);
    const n = Math.min(onBoardCount(st), reqs.length);
    if (n > 0) addBajada(n);
    clearStopRequestsForStop(unidadId, tripId, paradaDestinoId);
    return n;
  } else if (!paradaDestinoId && onBoardCount(st) > 0) {
    addBajada(cantidad || 1);
    return cantidad || 1;
  }
  return ids.size;
}

function evaluarDetencionGPS(unidadId, pos, speedKmh = 0, nowMs = Date.now()) {
  if (!pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lon)) return 0;
  const st = getState();
  const trip = st.tripsByUnit[unidadId];
  if (!trip || !trip.routeId) return 0;
  const route = st.routes.find(r => r.id === trip.routeId);
  if (!route) return 0;
  const stops = routeStops(route);
  const active = activePassengerTripsForUnit(st, unidadId).filter(v => v.estado_viaje === ESTADOS_VIAJE.PARADA_SOLICITADA);
  if (!active.length) {
    delete _dwellByUnit[unidadId];
    return 0;
  }
  let nearStop = null, minD = Infinity;
  for (const p of stops) {
    const pLng = p.lng ?? p.lon;
    if (!Number.isFinite(p.lat) || !Number.isFinite(pLng)) continue;
    const d = haversineMeters(pos.lat, pos.lon, p.lat, pLng);
    if (d <= GEOFENCE_DESCENSO_M && d < minD) {
      minD = d;
      nearStop = p;
    }
  }
  if (nearStop && speedKmh <= VELOCIDAD_DETENCION_KMH) {
    const cur = _dwellByUnit[unidadId];
    if (!cur || cur.stopId !== nearStop.id) {
      _dwellByUnit[unidadId] = { stopId: nearStop.id, since: nowMs };
      return 0;
    }
    if (nowMs - cur.since >= TIEMPO_DETENCION_MS) {
      const confirmed = confirmarDescensoPorParada(unidadId, nearStop.id);
      if (confirmed > 0) _dwellByUnit[unidadId] = { stopId: nearStop.id, since: nowMs };
      return confirmed;
    }
    return 0;
  }
  delete _dwellByUnit[unidadId];
  return 0;
}

function setUnitSeats(unitId, seats) {
  const n = Math.min(40, Math.max(16, Math.round(Number(seats) || 32)));
  setState(s => ({
    ...s,
    unit: s.unit.id === unitId ? { ...s.unit, capacidad: n } : s.unit,
    fleet: s.fleet.map(u => u.id === unitId ? { ...u, capacidad: n } : u)
  }));
  return n;
}

function setVoiceNavigation(nav) {
  setState(s => ({ ...s, voiceNav: nav ? { ...nav, ts: Date.now() } : null }));
}
