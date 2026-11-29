let usbModelPromise;
function usbLoadScript(src) {
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;
    script.onload=resolve;
    script.onerror=()=>{script.remove();reject(Error('Faltan archivos locales del detector.'));};
    document.head.appendChild(script);
  });
}
function usbModel(){
  if(!usbModelPromise) usbModelPromise=(async()=>{
    if(!window.tf) await usbLoadScript('lib/tf.min.js');
    if(!window.cocoSsd) await usbLoadScript('lib/coco-ssd.min.js');
    return window.cocoSsd.load({base:'lite_mobilenet_v2',modelUrl:'models/ssdlite_mobilenet_v2/model.json'});
  })().catch(e=>{usbModelPromise=null;throw e;});
  return usbModelPromise;
}
function usbError(e){
  return ({NotAllowedError:'Autoriza la cámara en los permisos del navegador.',NotReadableError:'La cámara está ocupada o el enlace USB no admite esta resolución. Cierra otras apps o prueba 720p.',NotFoundError:'Dispositivo desconectado.',OverconstrainedError:'La cámara no admite esta resolución o ya no está disponible.'})[e.name]||e.message||'Error de captura.';
}
function useUsbDevices(){
  const [devices,list]=useState([]),[error,fail]=useState('');
  const generation=React.useRef(0);
  const refresh=React.useCallback(async(permission=false)=>{
    const seq=++generation.current;
    try{
      const md=navigator.mediaDevices;
      if(!md) throw Error('Abre la vista por HTTPS o localhost para usar las cámaras.');
      let items=await md.enumerateDevices();
      if(permission && !items.some(d=>d.kind==='videoinput' && d.label)){
        const probe=await md.getUserMedia({video:true,audio:false});
        probe.getTracks().forEach(t=>t.stop());
        items=await md.enumerateDevices();
      }
      if(seq===generation.current){list(items.filter(d=>d.kind==='videoinput' && d.deviceId));fail('');}
    }catch(e){if(seq===generation.current) fail(usbError(e));}
  },[]);
  useEffect(()=>{const change=()=>refresh();change();navigator.mediaDevices?.addEventListener('devicechange',change);
    return ()=>{generation.current++;navigator.mediaDevices?.removeEventListener('devicechange',change);};},[refresh]);
  return {devices,error,refresh};
}
function useUsbFeed(video,id,height,enabled,retry){
  const [state,status]=useState('Desconectada'),[error,fail]=useState('');
  useEffect(()=>{
    let closed=false,stream;
    const el=video.current;
    const stop=()=>stream?.getTracks().forEach(t=>t.stop());
    status('Desconectada');fail('');
    if(enabled && id)(async()=>{
      try{
        status('Conectando');
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{...(id==='auto'?{}:{deviceId:{exact:id}}),height:{ideal:height},width:{ideal:Math.round(height*16/9)},frameRate:{ideal:24}}});
        if(closed){stop();return;}
        stream.getVideoTracks()[0].onended=()=>{if(!closed){status('Desconectada');fail('Se desconectó la cámara.');stop();}};
        el.srcObject=stream;await el.play();if(!closed)status('Conectada');
      }catch(e){stop();if(!closed){status('Error');fail(usbError(e));}}
    })();
    return ()=>{closed=true;stop();el.srcObject=null;};
  },[id,height,enabled,retry]);
  return {state,error};
}
// Cada pista conserva su lado estable. Una banda muerta evita contar vibraciones en la línea.
function usbTracker(){
  let tracks=[];
  return (points,line,now)=>{
    tracks=tracks.filter(t=>now-t.time<1600);
    const pairs=[];
    points.forEach((p,i)=>tracks.forEach((t,j)=>{
      const distance=Math.hypot(t.x-p.x,t.y-p.y);
      if(distance<0.28)pairs.push({distance,i,j});
    }));
    const used=new Set(),match=new Map();
    for(const {i,j} of pairs.sort((a,b)=>a.distance-b.distance)){
      if(!used.has(j)&&!match.has(i)){match.set(i,tracks[j]);used.add(j);}
    }
    const delta={in:0,out:0};
    points.forEach((p,i)=>{
      const side=p.y>line+.025?1:p.y<line-.025?-1:0;
      let t=match.get(i);
      if(!t){t={side:0};tracks.push(t);}
      if(t.side && side && t.side!==side)delta[side===1?'in':'out']++;
      Object.assign(t,p,{side:side||t.side,time:now});
    });
    return delta;
  };
}
function useUsbCount(video,live,line,source){
  const [totals,count]=useState({in:0,out:0}),[notice,setNotice]=useState('');
  useEffect(()=>{count({in:0,out:0});},[source]);
  useEffect(()=>{
    if(!live){setNotice('');return;}
    let closed=false,timer;const track=usbTracker();
    async function run(){
      try{
        const model=await usbModel(),el=video.current;
        if(closed)return;
        if(el?.readyState>=2){
          const boxes=await model.detect(el);
          if(closed)return;
          const pts=boxes.filter(b=>b.class==='person' && b.score>=.5).map(({bbox:[x,y,w,h]})=>({x:(x+w/2)/el.videoWidth,y:(y+h/2)/el.videoHeight}));
          const d=track(pts,line,performance.now());
          if(d.in||d.out)count(n=>({in:n.in+d.in,out:n.out+d.out}));
          setNotice('');
        }
        timer=setTimeout(run,150);
      }catch(e){if(!closed)setNotice('Conteo interrumpido. Pulsa Reconectar.');}
    }
    setNotice('Iniciando detector local…');run();
    return ()=>{closed=true;clearTimeout(timer);};
  },[live,line,source]);
  return {totals,notice};
}