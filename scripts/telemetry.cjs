// API del piloto: datos públicos permitidos y solicitudes agregadas, nunca pases ni PII.
const crypto = require('node:crypto');
// Clave demo visible en el cliente: no constituye autenticación segura de producción.
const DEMO_KEY = 'MOVI-UNC-PILOTO-DEMO-2026';
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const identifier = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
const label = (value, max) => typeof value === 'string' && value.length <= max;
const equal = (a, b) => {
 const x = Buffer.from(a), y = Buffer.from(b);
 return x.length === y.length && crypto.timingSafeEqual(x, y);
};
function credential(qr) {
 if (typeof qr !== 'string' || qr.length > 2048) throw Error('Pase inválido');
 const parts = qr.split('.');
 if (parts.length !== 3 || parts[0] !== 'MUNC2' || !/^[A-Za-z0-9_-]+$/.test(parts[1]) || !/^[A-Za-z0-9_-]{22}$/.test(parts[2])) throw Error('Pase inválido');
 const signature = crypto.createHmac('sha256', DEMO_KEY).update(parts[1]).digest().subarray(0, 16).toString('base64url');
 if (!equal(parts[2], signature)) throw Error('Pase inválido');
 const bytes = Buffer.from(parts[1], 'base64url');
 if (bytes.toString('base64url') !== parts[1]) throw Error('Pase inválido');
 const p = JSON.parse(bytes.toString('utf8'));
 if (!object(p) || p.v !== 2 || typeof p.i !== 'string' || !/^UNC-[A-Za-z0-9_-]{16}$/.test(p.i) || Object.keys(p).some(k => !['v', 'i'].includes(k))) throw Error('Pase inválido');
 return p.i;
}
function sanitizeRoute(r) {
 if (!object(r) || !label(r.nombre, 100) || !Array.isArray(r.paradas) || r.paradas.length > 80 || r.paradas.some(p => !label(p, 140)) || !Number.isInteger(r.nextStop) || r.nextStop < 0) throw Error('Ruta inválida');
 const route = {nombre:r.nombre, paradas:[...r.paradas], nextStop:r.nextStop};
 const modern = ['id', 'tripId', 'stops', 'activeStopIds'].some(k => Object.hasOwn(r, k));
 if (!modern) {
  if (r.nextStop > r.paradas.length) throw Error('Ruta inválida');
  return route;
 }
 if (!identifier(r.id) || !identifier(r.tripId) || !Array.isArray(r.stops) || r.stops.length > 80 || r.nextStop > r.stops.length || !Array.isArray(r.activeStopIds) || r.activeStopIds.length > 80) throw Error('Ruta inválida');
 const ids = new Set(), orders = new Set();
 const stops = r.stops.map(s => {
  if (!object(s) || !identifier(s.id) || ids.has(s.id) || !label(s.nombre,140) || !Number.isInteger(s.orden) || s.orden < 0 || orders.has(s.orden) || typeof s.opcional !== 'boolean' || !Number.isFinite(s.lat) || Math.abs(s.lat)>90 || !Number.isFinite(s.lng) || Math.abs(s.lng)>180) throw Error('Parada inválida');
  ids.add(s.id); orders.add(s.orden);
  return {id:s.id,nombre:s.nombre,orden:s.orden,opcional:s.opcional,lat:s.lat,lng:s.lng};
 });
 if (new Set(r.activeStopIds).size !== r.activeStopIds.length || r.activeStopIds.some(id => !ids.has(id))) throw Error('Paradas activas inválidas');
 return {...route,id:r.id,tripId:r.tripId,stops,activeStopIds:[...r.activeStopIds]};
}
function createTelemetry({tokens={},allowedOrigin='',adminToken='',now=Date.now}={}) {
 const units = new Map(), requests = new Map(), operations = new Map(), logs = [];
 const validHours = values => Array.isArray(values) && values.length === 24
   && values.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000);
 const json = (res,status,body) => {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
 const counts = id => {
  const result = Object.create(null), unit = units.get(id);
  if (!unit?.route?.tripId) return result;
  for (const stopId of requests.get(id)?.values() || []) {
   if (unit.route.stops.some((s,index) => s.id === stopId && s.opcional && index >= unit.route.nextStop)) result[stopId] = (result[stopId] || 0) + 1;
  }
  return result;
 };
 return async (req,res,url) => {
  if (!url.pathname.startsWith('/api/')) return false;
  const origin=req.headers.origin;
  if(origin){const own=req.headers.host&&origin===new URL('http://'+req.headers.host).origin;const secureOwn=req.headers.host&&origin==='https://'+req.headers.host;if(!own&&!secureOwn&&origin!==allowedOrigin){json(res,403,{error:'Origen no permitido'});return true;}res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'});res.end();return true;}
  if(url.pathname==='/api/live'&&req.method==='GET') {json(res,200,{units:[...units.values()].filter(u=>now()-u.live.ts<86400000).map(u=>({...u,stopCounts:counts(u.id)}))});return true;}
  if (url.pathname === '/api/admin/operations' && req.method === 'GET') {
   if (!adminToken) {json(res,503,{error:'Configura PILOT_ADMIN_TOKEN en el servidor.'});return true;}
   if (!equal(req.headers.authorization || '', 'Bearer '+adminToken)) {json(res,401,{error:'Clave operativa incorrecta.'});return true;}
   json(res,200,{units:[...operations.values()],logs});return true;
  }
  const requesting = url.pathname === '/api/stop-requests';
  const match = url.pathname.match(/^\/api\/live\/([A-Z0-9-]{2,20})$/);
  if(req.method!=='POST'||(!requesting&&!match)){json(res,404,{error:'No encontrado'});return true;}
  const id=match?.[1];
  if(!requesting){const key=Object.hasOwn(tokens,id)&&tokens[id],auth=req.headers.authorization||'';if(typeof key!=='string'||!key||!equal(auth,'Bearer '+key)){json(res,401,{error:'Token de unidad requerido'});return true;}}
  try {
   const chunks=[];let size=0;
   for await(const chunk of req){const bytes=Buffer.from(chunk);size+=bytes.length;if(size>16000){json(res,413,{error:'Solicitud demasiado grande'});return true;}chunks.push(bytes);}
   const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!object(b)) throw Error('Datos inválidos');
   if(requesting){
    let identity;try{identity=credential(b.qr);}catch{json(res,401,{error:'Pase inválido'});return true;}
    if(typeof b.unidad!=='string'||! /^[A-Z0-9-]{2,20}$/.test(b.unidad)||!identifier(b.tripId)||!identifier(b.routeId)||(b.stopId!==null&&!identifier(b.stopId))) throw Error('Solicitud inválida');
    const unit=units.get(b.unidad),route=unit?.route;
    if(!route?.stops||route.id!==b.routeId||route.tripId!==b.tripId||now()-unit.live.ts>=30000){json(res,409,{error:'Salida no activa'});return true;}
    if(b.stopId!==null&&!route.stops.some((s,index)=>s.id===b.stopId&&s.opcional&&index>=route.nextStop)){json(res,400,{error:'Parada no disponible'});return true;}
    let entries=requests.get(b.unidad);if(!entries){entries=new Map();requests.set(b.unidad,entries);}
    if(b.stopId===null)entries.delete(identity);else entries.set(identity,b.stopId);
    json(res,200,{ok:true,stopCounts:counts(b.unidad)});return true;
   }
   const l=b.live;
   if(!object(l)||!Number.isFinite(l.lat)||!Number.isFinite(l.lon)||Math.abs(l.lat)>90||Math.abs(l.lon)>180||!['gps','sim'].includes(l.src)||!Number.isFinite(l.ts)||l.ts>now()+60000||now()-l.ts>300000)throw Error('Posición inválida');
   const live={lat:l.lat,lon:l.lon,ts:Math.min(now(),l.ts),src:l.src,speed:Number.isFinite(l.speed)&&l.speed>=0?Math.min(l.speed,100):null,acc:Number.isFinite(l.acc)&&l.acc>=0?l.acc:null,heading:Number.isFinite(l.heading)?l.heading:null,unidad:id};
   const route=b.route?sanitizeRoute(b.route):null;
   const old=units.get(id);
   if(old&&live.ts<old.live.ts){json(res,409,{error:'Posición anterior a la última recibida'});return true;}
   if(old?.route?.tripId!==route?.tripId||old?.route?.id!==route?.id)requests.delete(id);
   const trail=[...(old?.trail||[]),[live.lat,live.lon,live.ts]].slice(-120);
   const count = b.occupancy;
   const occupancy = object(count) && Number.isSafeInteger(count.aboard) && count.aboard >= 0
    && Number.isSafeInteger(count.capacity) && count.capacity > 0
    ? {aboard:count.aboard,capacity:count.capacity} : null;
   units.set(id,{id,live,trail,route,occupancy});
   const op = b.operations;
   let flow = null;
   if (object(op) && /^\d{4}-\d{2}-\d{2}$/.test(op.day) && validHours(op.up) && validHours(op.down)) {
    flow = {day:op.day,up:[...op.up],down:[...op.down]};
    operations.set(id,{id,driverId:identifier(op.driverId)?op.driverId:null,flow});
   }
   logs.unshift({receivedAt:now(),unit:id,live,route:route?.nombre || null,occupancy,flow});
   if(logs.length>30) logs.pop();
   json(res,200,{ok:true,stopCounts:counts(id)});
  }catch{json(res,400,{error:'Datos no válidos'});}return true;
 };
}
module.exports={createTelemetry};
