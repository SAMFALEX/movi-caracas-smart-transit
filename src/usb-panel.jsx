function UsbSeats({unit}){
  const [value,set]=useState(String(unit.capacidad)),[edit,editing]=useState(!unit.usbSeatsSaved);
  const save=()=>{const n=Number(value);if(!Number.isInteger(n)||n<16||n>40)return toast('Selecciona entre 16 y 40 puestos.','bad');
    const update=u=>u.id===unit.id?{...u,capacidad:n,usbSeatsSaved:true}:u;
    setState(s=>({...s,fleet:s.fleet.map(update),unit:update(s.unit)}));editing(false);};
  return <div className="row wrap">{edit?<><label>Puestos de {unit.id} <input type="number" min="16" max="40" value={value} onChange={e=>set(e.target.value)}/></label><button className="btn" onClick={save}>Guardar puestos</button></>:<button className="btn" onClick={()=>editing(true)}>{unit.capacidad} puestos · Editar</button>}</div>;
}
function UsbSlot({slot,patch,remove,devices,taken}){
  const video=React.useRef(null),stage=React.useRef(null);
  const [on,power]=useState(false),[rev,retry]=useState(0);
  const available=slot.device==='auto'||devices.some(d=>d.deviceId===slot.device);
  const {state,error}=useUsbFeed(video,slot.device,slot.height,on&&available,rev);
  const {totals,notice}=useUsbCount(video,state==='Conectada',slot.line,slot.device);
  const reconnect=()=>{power(true);retry(n=>n+1);};
  const snap=()=>{const v=video.current;if(!v.videoWidth)return;
    const c=document.createElement('canvas'),odd=slot.angle%180!==0;c.width=odd?v.videoHeight:v.videoWidth;c.height=odd?v.videoWidth:v.videoHeight;
    const ctx=c.getContext('2d');ctx.translate(c.width/2,c.height/2);ctx.rotate(slot.angle*Math.PI/180);ctx.scale(slot.mirror?-1:1,1);ctx.drawImage(v,-v.videoWidth/2,-v.videoHeight/2);
    c.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(slot.name||'Cámara')+'.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);},'image/jpeg',.92);};
  return <article className="card usb-slot"><div className="row"><input aria-label="Nombre de cámara" value={slot.name} onChange={e=>patch({name:e.target.value})}/><span role="status">{state}</span><button className="btn sm" disabled={!remove} aria-label="Quitar espacio" onClick={remove}>×</button></div>
  <div className="row"><select aria-label="Dispositivo" value={slot.device} onChange={e=>{patch({device:e.target.value});power(!!e.target.value);}}><option value="">Elegir cámara</option><option value="auto" disabled={taken.includes("auto")}>Cámara predeterminada del equipo</option>{slot.device&&!available&&<option value={slot.device}>Cámara desconectada</option>}{devices.map((d,i)=><option key={d.deviceId} value={d.deviceId} disabled={taken.includes(d.deviceId)}>{d.label||'Cámara '+(i+1)}</option>)}</select>
  <select aria-label="Resolución" value={slot.height} onChange={e=>patch({height:Number(e.target.value)})}>{[720,1080,1440].map(h=><option value={h} key={h}>{h}p</option>)}</select></div>
  <div className="usb-stage" ref={stage}><div className="usb-image" style={{transform:'rotate('+slot.angle+'deg) scale('+(slot.angle%180?9/16:1)+') scaleX('+(slot.mirror?-1:1)+')'}}><video ref={video} muted playsInline/><div className="usb-line" style={{top:(100*slot.line)+'%'}}>↓ IN · ↑ OUT</div></div><span className="usb-total">IN {totals.in} · OUT {totals.out}</span></div>
  <label>Línea de cruce <input type="range" min="10" max="90" value={Math.round(slot.line*100)} onChange={e=>patch({line:Number(e.target.value)/100})}/></label>
  <div className="row wrap">{[[on?'Pausar':'Encender',()=>power(!on),!available],['Reconectar',reconnect,!available],['Foto',snap,state!=='Conectada'],['Rotar',()=>patch({angle:(slot.angle+90)%360})],['Espejo',()=>patch({mirror:!slot.mirror})],['Pantalla completa',()=>stage.current.requestFullscreen().catch(()=>toast('Pantalla completa no disponible.','bad'))]].map(([label,fn,disabled])=><button className="btn sm" key={label} disabled={disabled} onClick={fn}>{label}</button>)}</div>
  {(error||notice||slot.device&&!available)&&<p role="status">{error||notice||'Dispositivo desconectado.'}</p>}</article>;
}
function UsbPanel({unit}){
  const key='movi-usb:'+unit.id;
  const fresh=n=>({id:uid(),name:'Cámara '+n,device:n===1?'auto':'',height:720,line:.5,angle:0,mirror:false});
  const [slots,set]=useState(()=>{try{const saved=JSON.parse(localStorage.getItem(key));if(Array.isArray(saved)&&saved.length)return saved;}catch{}return [fresh(1),fresh(2)];});
  const {devices,error,refresh}=useUsbDevices();
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(slots));}catch{}},[slots,key]);
  return <section className="usb-panel"><div className="card"><h2>Cámaras USB</h2><UsbSeats unit={unit}/><div className="row wrap"><button className="btn primary" onClick={()=>refresh(true)}>Actualizar cámaras</button><button className="btn" onClick={()=>set(s=>[...s,fresh(s.length+1)])}>Agregar espacio</button></div>{error&&<p role="alert">{error}</p>}</div><div className="usb-grid">{slots.map(slot=><UsbSlot key={slot.id} slot={slot} devices={devices} taken={slots.filter(s=>s.id!==slot.id).map(s=>s.device)} patch={v=>set(s=>s.map(x=>x.id===slot.id?{...x,...v}:x))} remove={slots.length>1?()=>set(s=>s.filter(x=>x.id!==slot.id)):null}/>)}</div></section>;
}