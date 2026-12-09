import { useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Button } from './Button';
import { browserFormats, browserScan, releaseTracks } from '../scan/browserBarcode';
type Hit={format:string;rawValue:string};
type Detector={detect(source:HTMLVideoElement | Blob):Promise<Hit[]>};
type Factory={new(options:{formats:string[]}):Detector;getSupportedFormats():Promise<string[]>};
export type WebScannerProps={onScan:(type:string,data:string)=>void;labels:{start:string;stop:string;aim:string;unavailable:string;error:string;photo:string;reading:string;noBarcode:string;permission:string}};
async function createDecoder(forceLocal=false):Promise<Detector>{
  const Native=(globalThis as unknown as {BarcodeDetector?:Factory}).BarcodeDetector;
  if(!forceLocal&&Native){
    try{
      const formats=await Native.getSupportedFormats();
      if(browserFormats.every(format=>formats.includes(format)))return new Native({formats:browserFormats});
    }catch{/* Use the bundled reader if the browser detector is unavailable. */}
  }
  const {BarcodeDetector,prepareZXingModule}=await import('barcode-detector/ponyfill');
  prepareZXingModule({overrides:{
    locateFile:(path:string,prefix:string)=>path.endsWith('.wasm')?new URL('/zxing_reader.wasm',window.location.origin).href:prefix+path,
  }});
  return new BarcodeDetector({formats:browserFormats});
}

/** Prefer native decoding only when all required formats are supported; otherwise use local WASM. */
export default function WebScanner({onScan,labels}:WebScannerProps){
  const focused=useRef(false);
  const video=useRef<HTMLVideoElement>(null);
  const photoInput=useRef<HTMLInputElement>(null);
  const stream=useRef<MediaStream|null>(null);
  const generation=useRef(0);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const callback=useRef(onScan);
  callback.current=onScan;
  const [state,setState]=useState<'idle'|'opening'|'running'|'unsupported'|'denied'|'reading'|'noBarcode'|'error'>('idle');
  const stop=()=>{
    generation.current++;
    if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}
    releaseTracks(stream.current);stream.current=null;
    if(video.current)video.current.srcObject=null;
  };
  useEffect(()=>{
    const pause=()=>{stop();setState('idle');};
    const visibility=()=>{if(document.hidden)pause();};
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pause);
    return ()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);stop();};
  },[]);
  useFocusEffect(useCallback(()=>{focused.current=true;return ()=>{focused.current=false;stop();setState('idle');};},[]));
  const start=async()=>{
    stop();const id=generation.current;setState('opening');
    const current=()=>id===generation.current;
    try{
      if(!navigator.mediaDevices?.getUserMedia||!window.isSecureContext||!focused.current){setState('unsupported');return;}
      const acquired=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
      if(!current()){releaseTracks(acquired);return;}
      stream.current=acquired;
      const v=video.current;if(!v){stop();setState('error');return;}
      v.srcObject=acquired;await v.play();if(!current())return;
      const reader=await createDecoder();if(!current())return;
      setState('running');
      const tick=async()=>{
        if(!current())return;
        try{
          if(v.readyState>=2){
            const hits=await reader.detect(v);if(!current())return;
            for(const hit of hits){const scan=browserScan(hit.format,hit.rawValue);if(scan){stop();setState('idle');callback.current(scan.type,scan.data);return;}}
          }
          if(current())timer.current=setTimeout(tick,150);
        }catch{if(current()){stop();setState('error');}}
      };
      void tick();
    }catch(error){
      if(current()){
        stop();
        setState(error instanceof DOMException&&error.name==='NotAllowedError'?'denied':'error');
      }
    }
  };
  const readPhoto=async(file:File)=>{
    stop();
    const id=generation.current;
    setState('reading');
    try{
      const reader=await createDecoder(true);
      if(id!==generation.current)return;
      const hits=await reader.detect(file);
      if(id!==generation.current)return;
      for(const hit of hits){
        const scan=browserScan(hit.format,hit.rawValue);
        if(scan){setState('idle');callback.current(scan.type,scan.data);return;}
      }
      setState('noBarcode');
    }catch{
      if(id===generation.current)setState('error');
    }
  };
  const cameraActive=state==='opening'||state==='running';
  return <div>
    <video ref={video} muted playsInline style={{width:'100%',maxHeight:260,display:state==='running'||state==='opening'?'block':'none',background:'#111'}}/>
    {state==='running'&&<p role="status">{labels.aim}</p>}
    {state==='unsupported'&&<p role="status">{labels.unavailable}</p>}
    {state==='error'&&<p role="alert">{labels.error}</p>}
    {state==='denied'&&<p role="alert">{labels.permission}</p>}
    {state==='noBarcode'&&<p role="status">{labels.noBarcode}</p>}
    <div style={{display:'grid',gap:8}}>
      <Button title={cameraActive?labels.stop:labels.start} disabled={state==='reading'}
        onPress={cameraActive?()=>{stop();setState('idle');}:()=>void start()} />
      <Button title={state==='reading'?labels.reading:labels.photo} variant="ghost" busy={state==='reading'}
        onPress={()=>photoInput.current?.click()} />
    </div>
    <input ref={photoInput} type="file" accept="image/*" hidden onChange={event=>{
      const file=event.currentTarget.files?.[0];
      event.currentTarget.value='';
      if(file)void readPhoto(file);
    }} />
  </div>;
}
