const http=require('http'),fs=require('fs'),path=require('path');
const {createTelemetry}=require('./telemetry.cjs');
const base=path.resolve(__dirname,'../dist'),port=Number(process.env.PORT||4173);let tokens={};try{tokens=JSON.parse(process.env.PILOT_UNIT_TOKENS||'{}');if(!tokens||Array.isArray(tokens)||Object.values(tokens).some(k=>typeof k!=='string'||k.length<24))throw Error();}catch{throw Error('PILOT_UNIT_TOKENS debe ser JSON con tokens de al menos 24 caracteres.');}
const adminToken=process.env.PILOT_ADMIN_TOKEN||'';
if(adminToken&&adminToken.length<24)throw Error('PILOT_ADMIN_TOKEN debe tener al menos 24 caracteres.');
const api=createTelemetry({tokens,adminToken,allowedOrigin:process.env.PILOT_ALLOWED_ORIGIN||''});
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{let url;try{url=new URL(req.url,'http://localhost');}catch{res.writeHead(400);res.end();return;}if(await api(req,res,url))return;let p;try{p=decodeURIComponent(url.pathname);}catch{res.writeHead(400);res.end();return;}const f=path.resolve(base,'.'+(p==='/'?'/index.html':p));if(f!==base&&!f.startsWith(base+path.sep)){res.writeHead(403);res.end();return;}fs.readFile(f,(e,data)=>{if(e){res.writeHead(404);res.end('No encontrado. Ejecuta npm run build.');return;}res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});});
server.requestTimeout=10000;server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Piloto: http://localhost:'+port+' · '+Object.keys(tokens).length+' unidades con acceso GPS configurado'));
