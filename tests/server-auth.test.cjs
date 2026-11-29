const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('hashPassword y verifyPassword usan PBKDF2-SHA256 con salt aleatorio y verificación constante', async () => {
  const { hashPassword, verifyPassword, sha256Hex, normalizePublicRole } = await import(
    'file:///' + path.join(root, 'functions/_lib/auth.js').replace(/\\/g, '/')
  );

  const h1 = await hashPassword('ClaveSegura2026!');
  const h2 = await hashPassword('ClaveSegura2026!');
  assert.match(h1, /^pbkdf2_sha256\$100000\$/);
  assert.notEqual(h1, h2, 'Cada hash debe usar salt único');

  assert.equal(await verifyPassword('ClaveSegura2026!', h1), true);
  assert.equal(await verifyPassword('Incorrecta!', h1), false);

  const th1 = await sha256Hex('token-secreto');
  assert.equal(th1.length, 64);

  // Nunca permitir elevación de privilegios a admin/conductor desde registro público
  assert.equal(normalizePublicRole('admin'), 'estudiante');
  assert.equal(normalizePublicRole('conductor'), 'estudiante');
  assert.equal(normalizePublicRole('docente'), 'docente');
});
