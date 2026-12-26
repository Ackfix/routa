const assert = require('node:assert/strict');
const fs = require('node:fs'); const vm=require('node:vm');
const distance=(a,b)=>Math.hypot((a.lat-b.lat)*111000,(a.lon-b.lon)*75000);
const ctx={window:{ROUTA:{S:{},dist:distance}},module:{exports:{}}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../addon-ev.js','utf8'),ctx);
const {valid,solve,locate,at,routeRemaining,words,langs,tr}=ctx.module.exports;
// Every visible pair (including input fields) must have local translations.
const source=fs.readFileSync(__dirname+'/../addon-ev.js','utf8');
const pairs=[...source.matchAll(/(?:\b(?:e|msg|tr)\(|\bfield\('[^']*',)'([^']*)','([^']*)'/g)].map(m=>[m[1],m[2]]);
assert.equal(pairs.length,30);
assert.equal(Object.keys(words).length,new Set(pairs.map(p=>p[1])).size);
assert.equal(langs.length,7);
for(const [fr,en] of pairs){
  assert.equal(words[en].length,7,en);
  for(const lang of ['fr','en',...langs]){
    ctx.window.ROUTA.I18N={lang,t:s=>s};
    const translated=tr(fr,en);
    assert.ok(translated && translated.trim()===translated,en+' '+lang);
    assert.equal(translated,lang==='fr'?fr:lang==='en'?en:words[en][langs.indexOf(lang)],en+' '+lang);
    if(lang!=='fr' && lang!=='en')assert.notEqual(translated,en,en+' '+lang);
  }
}
const eq=(x,y)=>assert.deepEqual(JSON.parse(JSON.stringify(x)),y);
assert.equal(valid(0,10,100),false);
assert.equal(valid(100,100,150),false);
assert.equal(valid(NaN,10,150),false);
assert.equal(valid(100,20,150),true);
eq(solve(79000,[],100,20,150),[]);
assert.equal(solve(81000,[],100,20,150),null);
const p=(id,along,inbound=0,outbound=0)=>({id,along,inbound,outbound});
const s1=p('A',70000,5000,5000),s2=p('B',180000,2000,2000);
eq(solve(270000,[s1,s2],100,20,150).map(s=>s.id),['A','B']);
assert.equal(solve(270000,[s1,p('B',180000,20000,2000)],100,20,150),null);
assert.equal(solve(200000,[p('barely',79000,2000,0)],100,20,150),null);
assert.equal(solve(200000,[p('far',70000,0,40000)],100,20,150),null);
eq(solve(150000,[p('late',75000),p('early',30000)],100,20,150).map(s=>s.id),['early']);
const R=routeRemaining({R:{coords:[{lat:46,lon:6},{lat:46.1,lon:6},{lat:46.2,lon:6}]},along:5550});
assert.ok(Math.abs(R.coords[0].lat-46.05)<1e-8);
assert.ok(Math.abs(R.total-16650)<1e-6);
assert.ok(Math.abs(at(R,5550).lat-46.1)<1e-8);
const l=locate(R,{lat:46.1,lon:6.001});
assert.ok(l.near<100 && l.near>50 && Math.abs(l.along-5550)<1);
assert.equal(routeRemaining({R:{coords:[{lat:0,lon:0},{lat:0,lon:0}]}}),null);
assert.equal(routeRemaining({R:{coords:[{lat:95,lon:0},{lat:1,lon:0}]}}),null);
(async()=>{
 // stale provider response must not write after sheet closed.
 let go={disabled:false}, result={innerHTML:'',isConnected:true};let resolve;
 const inputs={evFirst:{value:'100'},evReserve:{value:'10'},evCharged:{value:'150'}};
 const S={sheetView:'evplanner',preview:{R:{coords:[{lat:46,lon:6},{lat:47,lon:6}]}}};
 const body={querySelector(id){return id==='#evGo'?go:id==='#evResult'?result:inputs[id.slice(1)]}};
 const sandbox={window:{ROUTA:{S,esc:String,fmtDist:String,dist:distance,openSheet(){return body},I18N:{lang:'en'}},ROUTA_X:{evNearby:()=>new Promise(r=>{resolve=r})}}};
 // Route shorter than several batches, resolve *all* search promises.
 const resolves=[];sandbox.window.ROUTA_X.evNearby=()=>new Promise(r=>resolves.push(r));
 vm.runInNewContext(fs.readFileSync(__dirname+'/../addon-ev.js','utf8'),sandbox);
 sandbox.window.ROUTA_ADDONS.ev();const pending=go.onclick();const original=result.innerHTML;
 S.sheetView='menu';result.isConnected=false;for(const r of resolves)r([]);
 await pending;assert.equal(result.innerHTML,original);
 // Run a synthetic complete plan: no network access; real promise path, availability unknown and route verification.
 const station={id:'station',name:'Test station',lat:46.6,lon:6,addr:'Test address',avId:'AV'};
 let fetchCount=0;
 const S2={sheetView:'evplanner',preview:{R:{coords:[{lat:46,lon:6},{lat:47,lon:6}]}}};
 const go2={disabled:false}, res2={innerHTML:'',isConnected:true};
 const body2={querySelector(id){return id==='#evGo'?go2:id==='#evResult'?res2:inputs[id.slice(1)]}};
 const mock={AbortController,setTimeout,clearTimeout,fetch:async()=>{fetchCount++;return {ok:true,json:async()=>({routes:[{legs:[{distance:1000},{distance:1500}]}],waypoints:[{distance:20},{distance:10},{distance:20}]})}},window:{ROUTA:{S:S2,esc:String,fmtDist:String,dist:distance,CFG:{routingUrl:'https://example.invalid'},openSheet(){return body2},I18N:{lang:'en'}},ROUTA_X:{evNearby:async()=>[station],evAvail:async()=>({av:0,tot:0})}}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../addon-ev.js','utf8'),mock);
 mock.window.ROUTA_ADDONS.ev();await go2.onclick();
 assert.match(res2.innerHTML,/Test station/);assert.match(res2.innerHTML,/Availability unknown/);
 assert.equal(fetchCount,1);assert.equal(go2.disabled,false);
 // Missing source must not fabricate suggestions.
 mock.window.ROUTA_X.evNearby=null;mock.window.ROUTA_ADDONS.ev();await go2.onclick();
 assert.match(res2.innerHTML,/No reliable plan/);
 console.log('EV tests passed: nine-language coverage, ranges, detour gaps, path search, geometry, stale response, mocked route and availability, missing source');
})().catch(e=>{console.error(e);process.exitCode=1});
