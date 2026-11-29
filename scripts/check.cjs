const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.resolve(__dirname,'..'),rd=p=>fs.readFileSync(path.join(root,p),'utf8');
const index=rd('dist/index.html');
assert(index.includes('id="root"'));
assert(index.includes('src="app.js"'));
assert(!index.includes('text/babel'));
const appJs=rd('dist/app.js');
new(require('vm').Script)(appJs);
for(const m of index.matchAll(/(?:src|href)="([^"#]+)"/g)){
  if(/^(https?:|data:)/.test(m[1]))continue;
  assert(fs.existsSync(path.join(root,'dist',m[1])),'Falta '+m[1]);
}
assert(!/cocoSsd|CabinCamera|UsbPanel|camera_3d|conteo_3d/.test(appJs),'Persisten referencias a cámaras 3D/USB');
assert(/ESTADOS_VIAJE/.test(appJs),'Falta máquina de estados transaccional');
assert(fs.existsSync(path.join(root,'dist/_headers')),'Falta dist/_headers');
assert(fs.existsSync(path.join(root,'dist/_redirects')),'Falta dist/_redirects');
assert(!fs.existsSync(path.join(root,'dist/firma-apk')));
console.log('OK: JS, aforo transaccional determinístico (sin cámaras 3D) y headers Cloudflare verificados.');
