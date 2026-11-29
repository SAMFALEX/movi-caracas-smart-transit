// ============ Componentes comunes y mapa ============
const LR=window.LucideReact||{};
function Ic({n,s=18,c}){const C=LR[n]||LR.Circle;return C?<C size={s} color={c} strokeWidth={2.1} aria-hidden="true"/>:null;}
function Logo({size=32,tone}){const lt=tone==='light';const m=lt?'#FFF4EC':'var(--logo-m)',g=lt?'#E2BC74':'var(--gold)';return(
  <svg height={size} width={Math.round(size*1.237)} viewBox="205 218 485 392" aria-hidden="true" style={{flex:'none',display:'block'}}>
    <path d="M244,539C289,452 326,383 352,340C359,316 391,291 404,326L437,387C448,419 461,441 488,400L591,284C609,253 648,245 651,288L648,353" fill="none" style={{stroke:m}} strokeWidth="67.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M341,580C459,532 459,532 579,535" fill="none" style={{stroke:g}} strokeWidth="48.5" strokeLinecap="round"/>
    <circle cx="643" cy="448" r="38.5" style={{fill:g}}/>
  </svg>);}
function Hills(){return(
  <svg className="hills" viewBox="0 0 600 150" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
    <path className="h1" d="M0 150V118C58 108 104 72 160 62C204 54 236 28 288 20C330 14 360 42 402 48C452 56 482 32 530 38C562 42 586 56 600 62V150Z"/>
    <path className="h2" d="M0 150V134C82 124 146 100 226 96C304 92 344 114 424 108C504 102 560 90 600 94V150Z"/>
  </svg>);}
function Ridge(){return(
  <svg className="ridge" viewBox="0 0 300 110" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
    <path d="M0 110C40 96 70 70 104 62C130 56 146 34 176 28C204 23 222 46 246 50C268 54 286 44 300 40V110Z" fill="#fff" opacity=".08"/>
    <g fill="#fff" opacity=".1"><rect x="150" y="66" width="9" height="44"/><rect x="162" y="56" width="7" height="54"/><rect x="172" y="72" width="12" height="38"/><rect x="188" y="48" width="8" height="62"/><rect x="199" y="64" width="11" height="46"/><rect x="214" y="76" width="9" height="34"/></g>
    <path d="M40 110C90 98 128 88 168 86C210 84 238 72 270 74C284 75 294 79 300 81V110Z" fill="#fff" opacity=".1"/>
  </svg>);}
function Scenery(){const id='sc'+React.useId().replace(/[^a-zA-Z0-9]/g,'');return(
  <svg className="scenery" viewBox="0 0 420 124" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
    <defs><linearGradient id={id+'f'} x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0"/><stop offset=".42" stopColor="#fff" stopOpacity="1"/></linearGradient>
      <linearGradient id={id+'v'} x1="0" x2="0" y1="0" y2="1"><stop offset=".7" stopColor="#fff" stopOpacity="1"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
      <mask id={id+'m'}><rect width="420" height="124" fill={'url(#'+id+'f)'}/></mask><mask id={id+'n'}><rect width="420" height="124" fill={'url(#'+id+'v)'}/></mask></defs>
    <g mask={'url(#'+id+'m)'}><g mask={'url(#'+id+'n)'}>
      <path fill="#B9C6B3" d="M0 96C50 80 92 58 140 50C176 44 200 18 240 14C272 11 292 34 322 36C352 38 384 22 420 26V124H0Z"/>
      <path fill="#8EA77D" d="M0 108C60 92 112 80 170 78C226 76 258 56 300 58C344 60 380 72 420 70V124H0Z"/>
      <g fill="#D8C8B6"><rect x="250" y="70" width="9" height="40"/><rect x="262" y="58" width="8" height="52"/><rect x="273" y="74" width="13" height="36"/><rect x="290" y="50" width="9" height="60"/><rect x="302" y="66" width="12" height="44"/><rect x="318" y="76" width="9" height="34"/><rect x="330" y="62" width="10" height="48"/></g>
      <path fill="#6F8D5E" d="M0 118C70 104 140 100 210 104C280 108 350 96 420 100V124H0Z"/>
    </g></g>
  </svg>);}
function SeatSimulation({onb,cap}){
  const info=publicOccupancyInfo(onb,cap);
  const total=Math.min(48,Math.max(0,info.cap));
  const cells=useMemo(()=>Array.from({length:total},(_,i)=>i<info.asientosOcupados),[total,info.asientosOcupados]);
  return(
    <div className="seat-sim" aria-label="Simulación gráfica de asientos">
      <div className="seat-sim-head">
        <span>Asientos ocupados: <b>{info.asientosOcupados}/{info.cap}</b></span>
        <span>Disponibles: <b>{info.puestosDisponibles}</b></span>
      </div>
      {total>0&&(
        <div className="seat-grid" role="img" aria-label={info.asientosOcupados+' asientos ocupados y '+info.puestosDisponibles+' disponibles'}>
          {cells.map((occ,idx)=><span key={idx} className={'seat-cell'+(occ?' occ':' free')} title={'Asiento '+(idx+1)+': '+(occ?'Ocupado':'Disponible')}/>)}
        </div>
      )}
      {info.usuariosParados>0&&(
        <div className="standing-alert" role="status">
          <Ic n="Users" s={15}/> <strong>Unidad llena · {info.usuariosParados} usuario{info.usuariosParados===1?'':'s'} parado{info.usuariosParados===1?'':'s'}</strong>
        </div>
      )}
    </div>
  );
}

function Seats({onb,cap,showGrid=true}){
  const info=publicOccupancyInfo(onb,cap);
  return(
    <div className="col" style={{gap:'8px'}}>
      <div className="seats">
        <span className="lights" aria-hidden="true"><i className={'g'+(info.lvl===0?' on':'')}/><i className={'y'+(info.lvl===1?' on':'')}/><i className={'r'+(info.lvl===2?' on':'')}/></span>
        <div className="grow">
          <b className="small">Aforo en vivo (QR/NFC)</b>
          <div className="xs muted">{info.label} · {info.asientosOcupados}/{info.cap} asientos · {info.puestosDisponibles} disponibles</div>
        </div>
        <b className="mono">{info.puestosDisponibles}/{info.cap}</b>
      </div>
      {showGrid&&<SeatSimulation onb={onb} cap={cap}/>}
    </div>
  );
}
function Avatar({u,foto,size}){const cls=u&&u.rol?ROLES[u.rol]&&ROLES[u.rol].cls:'x';return <div className={'avatar '+(cls||'')} style={size?{width:size,height:size}:null}>{foto?<img src={foto} alt=""/>:initials(u&&(u.nombre||fullName(u)))}</div>;}
function RoleChip({rol}){const r=ROLES[rol];if(!r)return <span className="chip mute">Sin rol</span>;return <span className={'chip '+(rol==='estudiante'?'brand':rol==='administrativo'?'info':'warn')}>{r.label}</span>;}
function ResultChip({r}){const i=RESULT_INFO[r]||{k:'mute',t:r};return <span className={'chip '+i.k}>{i.t}</span>;}
function QRSvg({text,label}){const svg=useMemo(()=>{try{const q=qrcode(0,'L');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true});}catch(e){return '';}},[text]);
  return <div className="qrbox" role="img" aria-label={label||'Código QR'} dangerouslySetInnerHTML={{__html:svg}}/>;}

// toasts
let toastFn=null;const toast=(msg,kind)=>toastFn&&toastFn(msg,kind);
function Toasts(){const [list,setList]=useState([]);useEffect(()=>{toastFn=(msg,kind)=>{const id=uid();setList(l=>[...l.slice(-3),{id,msg,kind}]);setTimeout(()=>setList(l=>l.filter(t=>t.id!==id)),3600);};return ()=>{toastFn=null;};},[]);
  return <div className="toasts" role="status" aria-live="polite">{list.map(t=><div key={t.id} className={'toast '+(t.kind||'')}>{t.msg}</div>)}</div>;}

function useNow(ms=1000){const [n,setN]=useState(Date.now());useEffect(()=>{const t=setInterval(()=>setN(Date.now()),ms);return ()=>clearInterval(t);},[ms]);return n;}
function useOnline(){const [o,setO]=useState(navigator.onLine!==false);useEffect(()=>{const a=()=>setO(true),b=()=>setO(false);window.addEventListener('online',a);window.addEventListener('offline',b);return ()=>{window.removeEventListener('online',a);window.removeEventListener('offline',b);};},[]);return o;}

// ---------------- Mapa vectorial (OpenStreetMap, sin teselas externas) ----------------
const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const dec=(a,start=0)=>{const o=[];let la=0,lo=0;for(let i=start;i<a.length;i+=2){la+=a[i];lo+=a[i+1];o.push([la/1e5,lo/1e5]);}return o;};
const G=window.UNC_GEO||{roads:{},bld:[],areas:[],water:[],poi:[]};
const IVIC_ROADS=Object.fromEntries(Object.entries(G.roads).map(([k,arr])=>[k,arr.map(it=>typeof it[0]==='string'?{name:it[0],pts:dec(it,1)}:{pts:dec(it)})]));
const IVIC_BLD=G.bld.map(([name,cls,e])=>({name,cls,pts:dec(e)}));
const IVIC_AREAS=G.areas.map(([kind,name,e])=>({kind,name,pts:dec(e)}));
const IVIC_WATER=G.water.map(e=>dec(e));
const IVIC_BOUNDS=[[10.3839,-66.99],[10.4095,-66.958]];
const CCS=window.MC_GEO||null;
const centroid=pts=>{let a=0,b=0;pts.forEach(p=>{a+=p[0];b+=p[1];});return [a/pts.length,b/pts.length];};
const BUS_SVG='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>';
const KEY_LABELS=['Administración','Biblioteca "Marcel Roche"','Comedor IVIC','Centro de Física','Centro de Química','Centro de Ecología','Centro de Microbiología','Centro de Ingenieria','Edificio de Matemáticas','Centro de Biofísica y BioQuimica','Centro de Medicina Experimental','Servicio Médico IVIC','Unidad de Tecnología Nuclear','Estación Satelital IVIC','Alcabala Principal IVIC','Quimbiotec'];

const MapView = React.memo(function MapView({
  height=360, live, trail, unitId, initialMode='ivic', follow:followInit=false, compact,
  route=null, fleet=null, onPickUnit, selectedStopId=null, onSelectStop=null, onRequestStop=null,
  originStopId=null, destStopId=null, onUserPos=null
}){
  const el=useRef(null),mapRef=useRef(null),busRef=useRef(null),trailRef=useRef(null),ccsRef=useRef(null),styled=useRef([]),routeLayer=useRef(null),routeFit=useRef(null);
  const voiceNav=useStore(s=>s.voiceNav),voiceLayerRef=useRef(null),userLocRef=useRef(null),stopMarkersRef=useRef(new Map()),userMovedRef=useRef(false);
  const [userPos,setUserPos]=useState(null),[geoErr,setGeoErr]=useState('');
  const [mode,setMode]=useState(initialMode);const modeRef=useRef(initialMode);modeRef.current=mode;const syncRef=useRef(null);const [follow,setFollow]=useState(followInit);
  const onSelectRef=useRef(onSelectStop);onSelectRef.current=onSelectStop;
  const onRequestRef=useRef(onRequestStop);onRequestRef.current=onRequestStop;

  useEffect(()=>{
    const map=L.map(el.current,{zoomControl:false,zoomAnimation:false,minZoom:11,maxZoom:19,attributionControl:true,preferCanvas:false,zoomSnap:.25});
    mapRef.current=map;L.control.zoom({position:'topleft'}).addTo(map);L.control.scale({position:'bottomright',imperial:false,maxWidth:100}).addTo(map);
    map.attributionControl.setPrefix(false);map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL)');
    [['ccs',240],['ccsr',248],['mask',255],['areas',262],['water',266],['bld',272],['roads',300],['labels',460],['routeplan',540],['stops',580],['trail',560],['live',620]].forEach(([n,z])=>{map.createPane(n);map.getPane(n).style.zIndex=z;});
    map.getPane('labels').style.pointerEvents='none';
    map.on('dragstart',()=>{userMovedRef.current=true;});
    const rr=L.canvas({pane:'roads',padding:.4});
    const add=(lyr,role)=>{styled.current.push([lyr,role]);return lyr;};
    IVIC_AREAS.forEach(a=>{const pl=L.polygon(a.pts,{pane:'areas',className:'a-'+a.kind,interactive:!!a.name});if(a.name)pl.bindTooltip(a.name,{sticky:true,className:'tt'});pl.addTo(map);});
    IVIC_WATER.forEach(w=>L.polyline(w,{pane:'water',className:'wtr',interactive:false}).addTo(map));
    IVIC_BLD.forEach(b=>{const pl=L.polygon(b.pts,{pane:'bld',className:'bld '+b.cls,interactive:!!b.name});if(b.name)pl.bindTooltip(b.name,{sticky:true,className:'tt'});pl.addTo(map);});
    const W={p:[9,5.6],s:[7,4.4],r:[6,3.8],v:[4.4,2.8],t:[0,1.6]};
    ['p','s','r','v'].forEach(k=>(IVIC_ROADS[k]||[]).forEach(it=>add(L.polyline(it.pts,{renderer:rr,interactive:false,weight:W[k][0],lineCap:'round',lineJoin:'round'}),k+'e').addTo(map)));
    ['t','v','r','s','p'].forEach(k=>(IVIC_ROADS[k]||[]).forEach(it=>{const pl=add(L.polyline(it.pts,{renderer:rr,interactive:!!it.name,weight:W[k][1],lineCap:'round',lineJoin:'round',dashArray:k==='t'?'3 4':null}),k);if(it.name)pl.bindTooltip(it.name,{sticky:true,className:'tt'});pl.addTo(map);}));
    const lblLayer=L.layerGroup().addTo(map);const bigLayer=L.layerGroup().addTo(map);
    IVIC_BLD.filter(b=>KEY_LABELS.includes(b.name)).forEach(b=>L.marker(centroid(b.pts),{pane:'labels',interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="lbl" style="transform:translate(-50%,-50%)">'+b.name.replace(/"/g,'')+'</div>'})}).addTo(lblLayer));
    G.poi.filter(p=>p[3]==='peak'||['Alto de Pipe','Transporte Interno IVIC'].includes(p[0])).forEach(p=>L.marker([p[1],p[2]],{pane:'labels',interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="lbl '+(p[3]==='peak'?'peak':'')+'" style="transform:translate(-50%,-50%)">'+p[0]+'</div>'})}).addTo(lblLayer));
    L.marker([10.3992,-66.9745],{pane:'labels',interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="lbl big" style="transform:translate(-50%,-50%)">IVIC · Universidad Nacional de las Ciencias</div>'})}).addTo(bigLayer);
    const syncLbl=()=>{const z=map.getZoom();if(z>=16){if(!map.hasLayer(lblLayer))lblLayer.addTo(map);}else if(map.hasLayer(lblLayer))map.removeLayer(lblLayer);if(z<16.5&&modeRef.current!=='ccs'){if(!map.hasLayer(bigLayer))bigLayer.addTo(map);}else if(map.hasLayer(bigLayer))map.removeLayer(bigLayer);};syncRef.current=syncLbl;
    map.on('zoomend',syncLbl);
    if(CCS){const g=L.layerGroup();const rc=L.canvas({pane:'ccsr',padding:.3});
      Object.values(CCS.munis).forEach(polys=>polys.forEach(p=>L.polygon(p.map(r=>dec(r)),{pane:'ccs',className:'mz',interactive:false}).addTo(g)));
      (CCS.avila||[]).forEach(p=>L.polygon(p.map(r=>dec(r)),{pane:'ccs',className:'avila',interactive:false}).addTo(g));
      const holes=[];Object.values(CCS.munis).forEach(polys=>polys.forEach(p=>holes.push(dec(p[0]))));
      L.polygon([[[-89,-179],[-89,179],[89,179],[89,-179]],...holes],{pane:'mask',className:'mask',interactive:false}).addTo(g);
      holes.forEach(h=>L.polyline(h,{pane:'mask',className:'mz-edge',interactive:false}).addTo(g));
      const CW={m:[6,3.6],p:[4.6,2.8],s:[3.4,2]};
      ['m','p','s'].forEach(k=>(CCS.roads[k]||[]).forEach(it=>{const pts=typeof it[0]==='string'?dec(it,1):dec(it);add(L.polyline(pts,{renderer:rc,interactive:false,weight:CW[k][0],lineCap:'round'}),'c'+k+'e').addTo(g);}));
      ['s','p','m'].forEach(k=>(CCS.roads[k]||[]).forEach(it=>{const pts=typeof it[0]==='string'?dec(it,1):dec(it);add(L.polyline(pts,{renderer:rc,interactive:false,weight:CW[k][1],lineCap:'round'}),'c'+k).addTo(g);}));
      [['Libertador',[10.445,-67.02]],['Chacao',[10.5055,-66.861]],['Baruta',[10.405,-66.885]],['Sucre',[10.47,-66.80]],['El Hatillo',[10.405,-66.82]]].forEach(([n,ll])=>L.marker(ll,{pane:'labels',interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="lbl big" style="transform:translate(-50%,-50%)">'+n+'</div>'})}).addTo(g));
      L.marker([10.388,-66.977],{pane:'labels',interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="lbl big" style="transform:translate(-50%,0);color:var(--unc-blue,#004AAD)">IVIC · Altos de Pipe</div>'})}).addTo(g);
      ccsRef.current=g;}
    const restyle=()=>{const col={pe:cssv('--r-main-edge'),p:cssv('--r-main'),se:cssv('--r-edge'),s:cssv('--r-col'),re:cssv('--r-edge'),r:cssv('--r-std'),ve:cssv('--r-edge'),v:cssv('--r-svc'),t:cssv('--r-path'),cme:cssv('--r-main-edge'),cm:cssv('--r-main'),cpe:cssv('--r-edge'),cp:cssv('--r-std'),cse:cssv('--r-edge'),cs:cssv('--r-std')};
      styled.current.forEach(([l,role])=>l.setStyle({color:col[role]||'#999',opacity:1}));};
    restyle();const mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;let restyleTimer;const rs=()=>{clearTimeout(restyleTimer);restyleTimer=setTimeout(restyle,40);};
    if(mq&&mq.addEventListener)mq.addEventListener('change',rs);const mo=new MutationObserver(rs);mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    trailRef.current=L.polyline([],{pane:'trail',color:cssv('--unc-blue')||'#004AAD',weight:3,opacity:.45,dashArray:'2 6',interactive:false}).addTo(map);
    map.fitBounds(IVIC_BOUNDS,{padding:[20,20]});syncLbl();
    const ro=new ResizeObserver(()=>{if(mapRef.current===map)map.invalidateSize({pan:false,debounceMoveend:true});});
    ro.observe(el.current);
    return ()=>{
      clearTimeout(restyleTimer);ro.disconnect();mo.disconnect();
      if(mq&&mq.removeEventListener)mq.removeEventListener('change',rs);
      stopMarkersRef.current.clear();
      mapRef.current=null;busRef.current=null;routeLayer.current=null;routeFit.current=null;voiceLayerRef.current=null;userLocRef.current=null;
      map.stop();map.remove();styled.current=[];
    };
  },[]);

  useEffect(()=>{
    const map=mapRef.current;if(!map)return;const g=ccsRef.current;
    userMovedRef.current=false;
    if(mode==='ccs'&&g){g.addTo(map);map.setMinZoom(10.5);map.fitBounds(CCS?[[CCS.bbox[0],CCS.bbox[1]],[CCS.bbox[2],CCS.bbox[3]]]:IVIC_BOUNDS,{padding:[18,18]});}
    else{if(g&&map.hasLayer(g))map.removeLayer(g);map.setMinZoom(13);map.fitBounds(IVIC_BOUNDS,{padding:[20,20]});}
    if(syncRef.current)syncRef.current();
  },[mode]);

  useEffect(()=>{
    const map=mapRef.current;if(!map)return;
    if(trailRef.current)trailRef.current.setLatLngs((trail||[]).map(t=>[t[0],t[1]]));
    if(live&&live.src==='gps'&&(Date.now()-live.ts<30000)){
      const label=(unitId||'Bus')+' · GPS';
      const html='<div class="bus-wrap"><div class="pulse"></div><div class="busm" title="'+label+'">'+BUS_SVG+'</div><span class="bus-tag">'+label+'</span></div>';
      if(!busRef.current){
        busRef.current=L.marker([live.lat,live.lon],{pane:'live',keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html})}).addTo(map);
        busRef.current.bindTooltip(label,{direction:'top',offset:[0,-22],className:'tt'});
      }else{
        busRef.current.setTooltipContent(label);
        busRef.current.setLatLng([live.lat,live.lon]);
        busRef.current.setIcon(L.divIcon({className:'',iconSize:[0,0],html}));
      }
      if(follow&&!userMovedRef.current)map.panTo([live.lat,live.lon],{animate:true});
    }else if(busRef.current){
      busRef.current.remove();busRef.current=null;
    }
  },[live&&live.ts,live&&live.lat,live&&live.lon,trail&&trail.length,follow,unitId]);

  useEffect(()=>{
    const map=mapRef.current;if(!map)return;
    if(routeLayer.current)routeLayer.current.remove();
    stopMarkersRef.current.clear();
    const layer=L.layerGroup().addTo(map);routeLayer.current=layer;
    const stops=routeStops(route).filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lng));
    if(!stops.length){routeFit.current=null;return ()=>layer.remove();}

    const uncBlue=cssv('--unc-blue')||'#004AAD';
    const uncDeep=cssv('--unc-blue-deep')||'#002D6B';
    const activeIds=new Set([...(route?.activeStopIds||[]),...stops.filter(s=>!s.opcional||Number(route?.stopCounts?.[s.id])>0).map(s=>s.id)]),active=stops.filter(s=>activeIds.has(s.id));

    for(let i=1;i<active.length;i++){
      const a=active[i-1],b=active[i],road=window.IVIC_ROAD_PATHS?.pairs[a.id+':'+b.id];
      const pts=road?.road?road.path:[[a.lat,a.lng],[b.lat,b.lng]];
      L.polyline(pts,{pane:'routeplan',color:'#FFFFFF',weight:10,opacity:.92,interactive:false}).addTo(layer);
      L.polyline(pts,{pane:'routeplan',color:uncDeep,weight:7,opacity:.95,interactive:false}).addTo(layer);
      L.polyline(pts,{pane:'routeplan',color:uncBlue,weight:4.5,opacity:1,dashArray:road?.road?null:'6 8',interactive:false}).addTo(layer);
      const mid=pts[Math.floor(pts.length/2)];
      if(mid&&pts.length>=2){
        const p1=pts[Math.max(0,Math.floor(pts.length/2)-1)],p2=pts[Math.min(pts.length-1,Math.floor(pts.length/2)+1)];
        const ang=Math.atan2(p2[0]-p1[0],p2[1]-p1[1])*180/Math.PI;
        L.marker(mid,{pane:'routeplan',interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[16,16],iconAnchor:[8,8],html:'<div class="unc-dir-arrow" style="transform:rotate('+(-ang)+'deg)">▸</div>'})}).addTo(layer);
      }
    }

    let cumMin=0;
    stops.forEach((stop,idx)=>{
      if(idx>0){
        const prev=stops[idx-1];
        cumMin+=Math.max(1,estimateTravelMinutes(haversineMeters(prev.lat,prev.lng,stop.lat,stop.lng)));
      }
      const isOrigin=originStopId?stop.id===originStopId:idx===0;
      const isDest=destStopId?stop.id===destStopId:idx===stops.length-1;
      const isSel=selectedStopId===stop.id;
      const cls='unc-stop-pin'+(isOrigin?' is-origin':'')+(isDest?' is-dest':'')+(isSel?' is-selected':'');
      const m=L.marker([stop.lat,stop.lng],{
        pane:'stops',
        icon:L.divIcon({className:'',iconSize:[30,30],iconAnchor:[15,15],html:'<div class="'+cls+'">'+stop.orden+'</div>'})
      }).addTo(layer);

      const popEl=document.createElement('div');
      popEl.style.minWidth='170px';
      const title=document.createElement('strong');
      title.textContent=stop.orden+'. '+stop.nombre;
      const meta=document.createElement('div');
      meta.className='xs muted';
      meta.style.margin='4px 0';
      const cnt=Number(route?.stopCounts?.[stop.id])||0;
      meta.textContent='~'+cumMin+' min desde inicio'+(isOrigin?' · Origen':isDest?' · Destino':'')+(cnt?' · '+cnt+' bajadas':'');
      popEl.appendChild(title);popEl.appendChild(meta);
      if(onRequestRef.current){
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='btn sm primary';
        btn.style.marginTop='4px';
        btn.textContent='Bajar aquí / Pedir parada';
        btn.onclick=()=>onRequestRef.current(stop);
        popEl.appendChild(btn);
      }
      m.bindPopup(popEl);
      m.on('click',()=>{onSelectRef.current?.(stop);});
      stopMarkersRef.current.set(stop.id,m);
    });

    if(routeFit.current!==route.id&&!userMovedRef.current){
      routeFit.current=route.id;setFollow(false);
      map.fitBounds(stops.map(s=>[s.lat,s.lng]),{padding:[32,36]});
    }
    return ()=>layer.remove();
  },[route,selectedStopId,originStopId,destStopId]);

  useEffect(()=>{
    if(!selectedStopId||!mapRef.current)return;
    const m=stopMarkersRef.current.get(selectedStopId);
    if(m){
      mapRef.current.panTo(m.getLatLng(),{animate:true});
      m.openPopup();
    }
  },[selectedStopId]);

  useEffect(()=>{
    const map=mapRef.current;if(!map||!fleet)return;
    const layer=L.layerGroup().addTo(map);
    for(const unit of fleet){
      if(!unit.live||unit.live.src!=='gps')continue;
      const name=document.createElement('span');
      name.textContent=unit.id+' · '+unit.driverName;
      const marker=L.marker([unit.live.lat,unit.live.lon],{
        pane:'live',title:unit.id,
        icon:L.divIcon({className:'',iconSize:[34,34],iconAnchor:[17,17],
          html:'<div class="bus-wrap"><div class="busm">'+BUS_SVG+'</div><span class="bus-tag">'+unit.id+'</span></div>'})
      }).addTo(layer);
      marker.bindTooltip(name);
      marker.on('click',()=>onPickUnit?.(unit.id));
    }
    return ()=>layer.remove();
  },[fleet,onPickUnit]);

  useEffect(()=>{
    const map=mapRef.current;if(!map)return;
    if(voiceLayerRef.current){voiceLayerRef.current.remove();voiceLayerRef.current=null;}
    const dest=voiceNav?.destination;if(!dest)return;
    const targetMode=dest.modo==='ccs'?'ccs':'ivic';
    if(modeRef.current!==targetMode)setMode(targetMode);
    setFollow(false);userMovedRef.current=false;
    const layer=L.layerGroup().addTo(map);voiceLayerRef.current=layer;
    const placePin=(lat,lng,label)=>{
      if(!mapRef.current)return;
      const m=L.marker([lat,lng],{pane:'stops',icon:L.divIcon({className:'route-endpoint-icon',iconSize:[34,42],iconAnchor:[17,40],html:'<span class="route-pin voice-pin"><b>★</b></span>'})}).addTo(layer);
      const txt=document.createElement('span');
      txt.textContent=(voiceNav.origin?voiceNav.origin.nombre+' → ':'')+label;
      m.bindTooltip(txt,{permanent:true,direction:'top',offset:[0,-36],className:'tt'});
      map.setView([lat,lng],targetMode==='ccs'?14:17,{animate:true});
    };
    if(Number.isFinite(dest.lat)&&Number.isFinite(dest.lng)){
      setTimeout(()=>placePin(dest.lat,dest.lng,dest.nombre),60);
    }else if(dest.tipo==='geocoder'&&dest.query&&navigator.onLine){
      const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),4500);
      fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ve&q='+encodeURIComponent(dest.query+', Caracas, Venezuela'),{signal:ac.signal})
        .then(r=>r.ok?r.json():[])
        .then(arr=>{const hit=arr?.[0];if(hit&&Number.isFinite(Number(hit.lat))&&Number.isFinite(Number(hit.lon)))placePin(Number(hit.lat),Number(hit.lon),dest.nombre);})
        .catch(()=>{}).finally(()=>clearTimeout(tm));
      return ()=>{clearTimeout(tm);ac.abort();layer.remove();};
    }
    return ()=>layer.remove();
  },[voiceNav?.ts]);

  useEffect(()=>{
    if(typeof navigator==='undefined'||!navigator.geolocation)return;
    const wid=navigator.geolocation.watchPosition(
      pos=>{const p={lat:pos.coords.latitude,lon:pos.coords.longitude,acc:pos.coords.accuracy,ts:Date.now()};setGeoErr('');setUserPos(p);onUserPos?.(p);},
      err=>{if(err?.code===1)setGeoErr('Permiso de ubicación denegado.');else if(err?.code===2)setGeoErr('Ubicación no disponible.');else if(err?.code===3)setGeoErr('Tiempo de espera agotado.');},
      {enableHighAccuracy:true,maximumAge:5000,timeout:12000}
    );
    return ()=>{try{navigator.geolocation.clearWatch(wid);}catch{}};
  },[]);

  useEffect(()=>{
    const map=mapRef.current;if(!map)return;
    if(!userPos){if(userLocRef.current){userLocRef.current.remove();userLocRef.current=null;}return;}
    const html='<div class="user-loc-pin" title="Tu ubicación"><span class="user-loc-dot"></span></div>';
    if(!userLocRef.current){
      userLocRef.current=L.marker([userPos.lat,userPos.lon],{pane:'live',keyboard:false,icon:L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,11],html})}).addTo(map);
      userLocRef.current.bindTooltip('Tu ubicación',{direction:'top',offset:[0,-12],className:'tt'});
    }else{
      userLocRef.current.setLatLng([userPos.lat,userPos.lon]);
    }
  },[userPos?.lat,userPos?.lon]);

  const centerOnUser=()=>{
    userMovedRef.current=false;
    if(userPos&&mapRef.current){setFollow(false);mapRef.current.setView([userPos.lat,userPos.lon],Math.max(mapRef.current.getZoom(),16),{animate:true});return;}
    if(typeof navigator==='undefined'||!navigator.geolocation){toast('Este navegador no soporta geolocalización.','warn');return;}
    navigator.geolocation.getCurrentPosition(
      pos=>{const p={lat:pos.coords.latitude,lon:pos.coords.longitude,acc:pos.coords.accuracy,ts:Date.now()};setGeoErr('');setUserPos(p);onUserPos?.(p);setFollow(false);mapRef.current?.setView([p.lat,p.lon],16,{animate:true});},
      err=>{const m=err?.code===1?'Activa el permiso de ubicación para centrar el mapa.':err?.code===2?'Señal GPS no disponible.':'No se pudo obtener tu ubicación.';setGeoErr(m);toast(m,'warn');},
      {enableHighAccuracy:true,timeout:10000}
    );
  };

  return(<div className="map" style={{height}}>
    <div ref={el} style={{position:'absolute',inset:0}}/>
    <div className="map-tools">
      {!!fleet?.length&&<button type="button" onClick={()=>{const map=mapRef.current;if(!map)return;userMovedRef.current=false;map.setMinZoom(10.5);map.fitBounds(fleet.map(unit=>[unit.live.lat,unit.live.lon]),{padding:[40,40],maxZoom:16});}}>Ver flota</button>}
      <button type="button" onClick={centerOnUser} title={geoErr||'Centrar en mi ubicación'}>Centrar en mi ubicación</button>
      <button type="button" aria-pressed={mode==='ivic'} onClick={()=>setMode('ivic')}>Campus IVIC</button>
      {CCS&&<button type="button" aria-pressed={mode==='ccs'} onClick={()=>setMode('ccs')}>Gran Caracas</button>}
      {routeStops(route).some(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lng))&&<button type="button" onClick={()=>{userMovedRef.current=false;setFollow(false);mapRef.current?.fitBounds(routeStops(route).filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lng)).map(s=>[s.lat,s.lng]),{padding:[32,36]});}}>Ver ruta</button>}
      {!compact&&<button type="button" aria-pressed={follow} onClick={()=>{userMovedRef.current=false;setFollow(f=>!f);}}>Seguir unidad</button>}
    </div>
  </div>);
});

function LiveStatus({live,unit}){useNow(2000);
  if(!live||live.src!=='gps')return <span className="chip mute"><Ic n="MapPinOff" s={14}/>GPS Inactivo</span>;
  const stale=Date.now()-live.ts>30000;
  return <span className={'chip '+(stale?'mute':'ok')}><span className="dot"/>{stale?'GPS sin señal':'GPS en vivo'} · {ago(live.ts)}{live.speed!=null?' · '+Math.round(live.speed*3.6)+' km/h':''}</span>;}

