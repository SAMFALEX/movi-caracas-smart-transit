const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');const {createTelemetry}=require('../scripts/telemetry.cjs');
test('GPS compartido exige token por unidad y solo publica campos permitidos',async t=>{const api=createTelemetry({tokens:{'UNC-01':'test-token-abcdefghijklmnopqrstuvwxyz'}}),server=http.createServer(async(req,res)=>{if(!await api(req,res,new URL(req.url,'http://localhost')))res.end();});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r);}));const base='http://127.0.0.1:'+server.address().port;const send=(id,token,extra={})=>fetch(base+'/api/live/'+id,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({live:{lat:10.4,lon:-66.97,ts:Date.now(),src:'gps',nombre:'NO PUBLICAR',cedula:'123'},...extra})});assert.equal((await send('UNC-01','wrong')).status,401);assert.equal((await send('UNC-02','test-token-abcdefghijklmnopqrstuvwxyz')).status,401);assert.equal((await send('UNC-01','test-token-abcdefghijklmnopqrstuvwxyz',{live:{lat:100,lon:0,src:'gps'}})).status,400);assert.equal((await send('UNC-01','test-token-abcdefghijklmnopqrstuvwxyz')).status,200);const j=await(await fetch(base+'/api/live')).json();assert.equal(j.units.length,1);assert.equal(j.units[0].live.src,'gps');assert.equal(JSON.stringify(j).includes('NO PUBLICAR'),false);assert.equal(JSON.stringify(j).includes('cedula'),false);assert.equal((await fetch(base+'/api/live',{headers:{Origin:'https://ajeno.example'}})).status,403);});

const crypto = require('node:crypto');
const {Readable} = require('node:stream');
function pass(i='UNC-abcdefghijklmnop') {
 const body=Buffer.from(JSON.stringify({v:2,i})).toString('base64url');
 return 'MUNC2.'+body+'.'+crypto.createHmac('sha256','MOVI-UNC-PILOTO-DEMO-2026').update(body).digest().subarray(0,16).toString('base64url');
}
function fixture() {
 let time=1800000000000;
 const api=createTelemetry({tokens:{'UNC-01':'token','UNC-02':'token'},now:()=>time});
 const route={id:'ruta',nombre:'Campus',paradas:['Física','Ingeniería','Terminal'],nextStop:0,tripId:'trip-1',stops:[
  {id:'fisica',nombre:'Física',orden:0,opcional:true,lat:10,lng:-66},
  {id:'ingenieria',nombre:'Ingeniería',orden:1,opcional:true,lat:11,lng:-66},
  {id:'terminal',nombre:'Terminal',orden:2,opcional:false,lat:12,lng:-66}
 ],activeStopIds:['terminal']};
 async function call(path,body,method='POST') {
  const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);req.method=method;req.headers={authorization:'Bearer token'};
  let status,result;
  const res={setHeader(){},writeHead(s){status=s;},end(s){result=s?JSON.parse(s):undefined;}};
  await api(req,res,new URL(path,'http://localhost'));
  return {status,body:result};
 }
 return {route,call,advance:n=>{time+=n;},publish:(r=route,id='UNC-01')=>call('/api/live/'+id,{live:{lat:10,lon:-66,ts:time,src:'gps'},route:r}),request:(extra={})=>call('/api/stop-requests',{unidad:'UNC-01',tripId:'trip-1',routeId:'ruta',stopId:'fisica',qr:pass(),...extra})};
}
test('solicitudes idempotentes, agregadas, reemplazadas y canceladas sin publicar credenciales',async()=>{
 const f=fixture();assert.equal((await f.publish()).status,200);
 assert.deepEqual((await f.request()).body.stopCounts,{fisica:1});
 assert.deepEqual((await f.request()).body.stopCounts,{fisica:1});
 assert.deepEqual((await f.request({qr:pass('UNC-ponmlkjihgfedcba')})).body.stopCounts,{fisica:2});
 assert.deepEqual((await f.request({stopId:'ingenieria'})).body.stopCounts,{fisica:1,ingenieria:1});
 assert.deepEqual((await f.publish()).body.stopCounts,{fisica:1,ingenieria:1});
 assert.deepEqual((await f.request({stopId:null})).body.stopCounts,{fisica:1});
 assert.deepEqual((await f.request({stopId:null})).body.stopCounts,{fisica:1});
 const publicData=(await f.call('/api/live',undefined,'GET')).body;
 assert.equal(publicData.units[0].route.stops[0].nombre,'Física');
 assert.equal(publicData.units[0].route.stops[1].nombre,'Ingeniería');
 assert.deepEqual(publicData.units[0].stopCounts,{fisica:1});
 assert.equal(/MUNC2|abcdefghijklmnop|ponmlkjihgfedcba|token/.test(JSON.stringify(publicData)),false);
});
test('rechaza fija, pasada, firma inválida, unidad y salida incorrectas y live caducado',async()=>{
 const f=fixture();await f.publish();
 for(const stopId of ['terminal','inexistente'])assert.equal((await f.request({stopId})).status,400);
 assert.equal((await f.request({qr:pass().slice(0,-2)+'xx'})).status,401);
 assert.equal((await f.request({qr:'x'.repeat(2049)})).status,401);
 assert.equal((await f.request({unidad:'UNC-02'})).status,409);
 assert.equal((await f.request({tripId:'otra'})).status,409);
 assert.equal((await f.request({routeId:'otra'})).status,409);
 await f.publish({...f.route,nextStop:1});
 assert.equal((await f.request()).status,400);
 assert.equal((await f.request({stopId:'ingenieria'})).status,200);
 f.advance(30000);assert.equal((await f.request({stopId:null})).status,409);
});
test('aísla unidades y limpia solicitudes al publicar una nueva salida',async()=>{
 const f=fixture();await f.publish();await f.publish(f.route,'UNC-02');await f.request();
 assert.deepEqual((await f.publish(f.route,'UNC-02')).body.stopCounts,{});
 await f.request({unidad:'UNC-02',stopId:'ingenieria'});
 assert.deepEqual((await f.publish()).body.stopCounts,{fisica:1});
 assert.deepEqual((await f.publish({...f.route,tripId:'trip-2'})).body.stopCounts,{});
 assert.equal((await f.request()).status,409);
 assert.deepEqual((await f.request({tripId:'trip-2'})).body.stopCounts,{fisica:1});
 assert.deepEqual((await f.publish(f.route,'UNC-02')).body.stopCounts,{ingenieria:1});
});
test('conserva legacy nextStop y valida catálogo y límites',async()=>{
 const f=fixture(),legacy={nombre:'Anterior',paradas:['A','B'],nextStop:2};
 await f.publish(legacy);
 assert.deepEqual((await f.call('/api/live',undefined,'GET')).body.units[0].route,legacy);
 for(const route of [
  {...f.route,nextStop:4}, {...f.route,tripId:''},
  {...f.route,stops:[f.route.stops[0],f.route.stops[0]]},
  {...f.route,activeStopIds:['desconocida']},
  {...f.route,stops:[{...f.route.stops[0],opcional:'true'}]},
  {...f.route,paradas:Array(81).fill('A')}
 ])assert.equal((await f.publish(route)).status,400);
 assert.equal((await f.call('/api/live/UNC-01',{padding:'x'.repeat(16001)})).status,413);
 const route={...f.route,secret:'NO PUBLICAR',stops:f.route.stops.map(s=>({...s,cedula:'NO PUBLICAR'}))};
 await f.publish(route);
 assert.equal(JSON.stringify((await f.call('/api/live',undefined,'GET')).body).includes('NO PUBLICAR'),false);
});

test('flujo y logs operativos solo se exponen con la clave ADMIN',async()=>{
 const api=createTelemetry({tokens:{'UNC-01':'unit-test'},adminToken:'admin-test'});
 async function call(method,path,token,body){
  const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
  req.method=method;
  req.headers={authorization:'Bearer '+token};
  let status,result;
  await api(req,{writeHead(s){status=s;},end(data){result=JSON.parse(data);}},new URL(path,'http://localhost'));
  return {status,result};
 }
 const hours=Array(24).fill(0);
 hours[8]=2;
 const sent=await call('POST','/api/live/UNC-01','unit-test',{
  live:{lat:10.4,lon:-66.97,src:'gps',ts:Date.now()},
  operations:{day:'2026-11-26',up:hours,down:Array(24).fill(0),driverId:'driver-demo',secret:'never-return'}
 });
 assert.equal(sent.status,200);
 const publicUnit=(await call('GET','/api/live','')).result.units[0];
 assert.equal(publicUnit.flow,undefined);
 assert.equal(publicUnit.driverId,undefined);
 assert.equal((await call('GET','/api/admin/operations','unit-test')).status,401);
 const admin=await call('GET','/api/admin/operations','admin-test');
 assert.equal(admin.result.units[0].flow.up[8],2);
 assert.equal(admin.result.logs[0].unit,'UNC-01');
 assert.equal(JSON.stringify(admin.result).includes('never-return'),false);
});
