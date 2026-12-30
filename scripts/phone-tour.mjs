// Opens tools on the connected phone through WebView DevTools (no touch input), prints fps, text and script errors, saves pictures.
// Usage: see COMO-RETOMAR.md. Pictures taken this way may miss canvas drawings: use adb screencap to judge those.
import {writeFileSync} from 'node:fs';
const out=process.argv[2], ids=process.argv.slice(3);
const t=(await (await fetch('http://127.0.0.1:9333/json')).json()).find(x=>x.type==='page');
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let n=0;const w=new Map();let where='start';const errs=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){w.get(d.id)(d.result||d.error);return}
 if(d.method==='Runtime.exceptionThrown')errs.push(where+': '+(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text));
 if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errs.push(where+': '+JSON.stringify(d.params.args.map(a=>a.description||a.value)))};
const cmd=(method,params={})=>new Promise(r=>{w.set(++n,r);ws.send(JSON.stringify({id:n,method,params}))});
const ev=async e=>(await cmd('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true})).result?.value;
await cmd('Runtime.enable');
console.log(await ev(`JSON.stringify({vis:document.visibilityState,w:innerWidth,h:innerHeight,dpr:devicePixelRatio,native:!!window.GRNative})`));
console.log(await ev(`(()=>{const i=JSON.parse(GRNative.info());return i.sensors.length+' sensores\\n'+i.sensors.map(s=>s.type+' '+s.name+(s.blocked?' BLOQ':'')).join('\\n')})()`));
for(const id of ids){where=id;await ev(`window.__open('${id}'==='home'?null:'${id}')`);await new Promise(r=>setTimeout(r,2500));
 const r=await ev(`(async()=>{let f=0,go=1;const k=()=>{f++;go&&requestAnimationFrame(k)};k();await new Promise(r=>setTimeout(r,1000));go=0;const b=document.querySelector('.body');return JSON.stringify({fps:f,over:b.scrollWidth>b.clientWidth+1,txt:b.innerText.replace(/\\s+/g,' ').slice(0,330)})})()`);
 console.log('## '+id+' '+r);const s=await cmd('Page.captureScreenshot',{format:'png'});if(s.data)writeFileSync(out+'/'+id+'.png',Buffer.from(s.data,'base64'));}
await ev(`window.__open(null)`);console.log('ERROS',errs);ws.close();
