import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const adb=(...args)=>execFileSync('adb',['-s','emulator-5554',...args],{encoding:'utf8',timeout:15000}).trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const retry=async(fn,label,n=45)=>{let err;for(let i=0;i<n;i++){try{const v=await fn();if(v)return v}catch(e){err=e}await sleep(1000)}throw Error(label+(err?' : '+err.message:''))};
async function connect(){const pid=await retry(()=>adb('shell','pidof','com.ackfix.routa'),'ROUTACK not running');adb('forward','tcp:9222',`localabstract:webview_devtools_remote_${pid.split(/\s+/)[0]}`);const page=await retry(async()=>{const r=await fetch('http://127.0.0.1:9222/json/list');return (await r.json()).find(x=>x.type==='page'&&x.webSocketDebuggerUrl)},'WebView not available');let ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,bad)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',bad,{once:true})});let n=0;const pending=new Map();ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {ok,bad,t}=pending.get(m.id);clearTimeout(t);pending.delete(m.id);m.error?bad(Error(m.error.message)):ok(m.result)}});const call=(method,params={})=>new Promise((ok,bad)=>{const id=++n,t=setTimeout(()=>{pending.delete(id);bad(Error(method+' timeout'))},120000);pending.set(id,{ok,bad,t});ws.send(JSON.stringify({id,method,params}))});const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error('JS exception '+(r.exceptionDetails.text||''));return r.result.value};return {ws,ev,call};}
let c=await connect();await retry(()=>c.ev('!!window.ROUTA && !!window.ROUTA_PRO'),'app startup');console.log('PASS embedded app initialises');
await c.ev(`localStorage.setItem('routa.me',JSON.stringify({id:crypto.randomUUID(),code:'TESTAA',pseudo:'ROUTA',vis:'invisible',friends:[],color:'#4DA3FF'}));localStorage.setItem('routa.notice1','true');localStorage.setItem('routa.protoSeen','true');location.reload();true`).catch(()=>{});c.ws.close();await sleep(3);c=await connect();await retry(()=>c.ev('!!window.ROUTA && ROUTA.S.me?.pseudo === "ROUTA" && !!window.ROUTA_PRO'),'local profile');assert.equal(await c.ev('ROUTA.S.online===false && ROUTA_PRO.active() && !ROUTA_PRO.payOn()'),true);console.log('PASS profile invisible, shared backend disabled, PRO free');
adb('emu','geo','fix','6.6323','46.5197');await retry(()=>c.ev('!!ROUTA.S.pos && Math.abs(ROUTA.S.pos.lat-46.5197)<0.02 && !!ROUTA.map.getSource("route")'),'GPS and cartography');console.log('PASS native map sources and simulated GPS');
for(const k of ['settings','vehicle','profile','favs','mapview','feedback','plan','checklists','docs','drive','dash']){await c.ev(`ROUTA.openK(${JSON.stringify(k)});true`);assert.equal(await c.ev('!document.getElementById("sheetWrap").hidden && document.getElementById("sheetBody").textContent.trim().length>0'),true,k);await c.ev('ROUTA.userClose();true');console.log('PASS screen',k)}
await c.ev('ROUTA.enterSearch();true');assert.equal(await c.ev('document.body.classList.contains("searching")'),true);await c.ev('ROUTA.exitSearch();true');console.log('PASS search UI');
const routeStart=`(()=>{const a=ROUTA,from={lat:46.5197,lon:6.6323},mid={lat:46.5207,lon:6.6323},to={lat:46.5217,lon:6.6323,name:'Demo destination'};const coords=[from,mid,to],cum=[0,a.dist(from,mid),a.dist(from,mid)+a.dist(mid,to)];const R={coords,cum,total:cum[2],duration:120,steps:[{maneuver:{type:'depart',modifier:'straight'},name:'Test',distance:cum[1]},{maneuver:{type:'arrive'},name:'Test',distance:cum[2]-cum[1]}],stepEnds:[cum[1],cum[2]],mode:'car'};a.S.pos=from;a.S.settings.voice=false;a.startNav(R,to);return !!a.S.nav&&!document.getElementById('navBar').hidden;})()`;
assert.equal(await c.ev(routeStart),true);console.log('PASS start guidance');await sleep(12);assert.equal(await c.ev('!!ROUTA.S.nav && !document.getElementById("navBar").hidden'),true);adb('emu','geo','fix','6.6323','46.5207');await sleep(8);assert.equal(await c.ev('!!ROUTA.S.nav'),true);console.log('PASS guidance survives movement');await c.ev('document.getElementById("btnStop").click();true');assert.equal(await c.ev('!ROUTA.S.nav && document.getElementById("navBar").hidden'),true);console.log('PASS stop guidance');
const addons=['budget','split','balade','discoverroads','arriveby','preflight','ev','offlineguide','mileage','gpx'];
assert.equal(await c.ev('Object.keys(ROUTA_ADDONS).filter(k=>'+JSON.stringify(addons)+'.includes(k)&&typeof ROUTA_ADDONS[k]===\"function\").length'),10);
for(const k of addons){await c.ev('document.getElementById(\"btnProfile\").click();true');const key='addon-'+k;const found=await c.ev('(()=>{const b=document.querySelector(\"[data-k='+key+']\");if(!b)return false;b.click();return true})()');assert.equal(found,true,k);assert.notEqual(await c.ev('ROUTA.S.sheetView'),'menu',k);assert.equal(await c.ev('!document.getElementById(\"sheetWrap\").hidden && document.getElementById(\"sheetBody\").textContent.trim().length>0'),true,k);await c.ev('ROUTA.userClose();true');console.log('PASS added screen',k);}
assert.equal(await c.ev('ROUTA_PRO.active()&&!ROUTA_PRO.payOn()'),true);console.log('PASS beta remains free');
assert.equal(await c.ev('Capacitor.isPluginAvailable("RoutaExport")'),true);
async function saveNative(input, prefix){
  let settled=false, failure=null, response=null;
  const pending=c.ev('Capacitor.Plugins.RoutaExport.save('+JSON.stringify(input)+')').then(v=>{settled=true;response=v},e=>{settled=true;failure=e});
  await sleep(1500);
  console.log('PICKER',input.name,adb('shell','dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | tail -3'));
  // Save only the synthetic test document in this clean emulator. No account or provider.
  const button=await retry(()=>{
    if(settled){if(failure)throw failure;throw Error('Picker returned before user selection: '+JSON.stringify(response));}
    adb('shell','rm','-f','/data/local/tmp/rk-ci.xml');
    adb('shell','uiautomator','dump','--compressed','/data/local/tmp/rk-ci.xml');
    const xml=adb('shell','cat','/data/local/tmp/rk-ci.xml');
    console.log('PICKER VISIBLE', (xml.match(/(?:text|content-desc)="[^"]+"/g)||[]).filter(x=>/save|download|folder|recent|ROUTACK/i.test(x)).slice(0,20).join(' '));
    const nodes=xml.match(/<node[^>]+>/g)||[];
    for(const el of nodes){if((el.includes('text="Save"')||el.includes(':id/action_menu_save"'))&&/enabled="true"/.test(el)){
      const b=el.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);if(b)return [Math.floor((+b[1]+ +b[3])/2),Math.floor((+b[2]+ +b[4])/2)];}}
    return false;
  },'document picker save unavailable',10);
  adb('shell','input','tap',String(button[0]),String(button[1]));
  await pending;if(failure)throw failure;assert.equal(response?.saved,true,input.name);
  const exported=await retry(()=>adb('shell','find /sdcard/Download /sdcard/Documents -name '+input.name+' 2>/dev/null || true').split('\n').find(x=>x.endsWith('/'+input.name)),'Export file missing',5);
  assert.ok(adb('shell','head','-c',String(prefix.length),exported).startsWith(prefix),input.name);
  console.log('PASS real Android document save',input.name);
}
await saveNative({name:'ROUTACK-ci.csv',mime:'text/csv',data:'test,date\n1,2026-12-26\n'},'test,date');
await saveNative({name:'ROUTACK-ci.gpx',mime:'application/gpx+xml',data:'<?xml version="1.0"?><gpx version="1.1"></gpx>'},'<?xml');
await saveNative({name:'ROUTACK-ci.pdf',mime:'application/pdf',lines:['ROUTACK','Trajet 10 km · exemple']},'%PDF-');
c.ws.close();
