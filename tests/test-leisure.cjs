const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function dist(a,b) { const rad=x=>x*Math.PI/180;const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,h))); }
let interval;
const window={ROUTA:{S:{},CFG:{},esc:String,store:{get:(_,d)=>d},openSheet(){},closeSheet(){},fmtDist:String,fmtDur:String,dist}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../addon-leisure.js','utf8'),{window,setInterval:f=>interval=f});
const Z=window.ROUTA_ADDONS,L=Z.leisure;
assert.equal(typeof Z.balade,'function');assert.equal(typeof Z.discoverroads,'function');assert.equal(typeof interval,'function');
const origin={lat:46.5197,lon:6.6323};
for(const min of [30,60,120]) { const v=L.loopPoints(origin,min,35,1,[]);assert.equal(v.length,2);assert.ok(dist(origin,v[0])>1000);assert.ok(dist(v[0],v[1])>1000); }
assert.throws(()=>L.loopPoints(origin,12,50,1,[]));
const vias=L.loopPoints(origin,30,90,1,[]);
const ps=[origin,...vias,origin],a=p=>[p.lon,p.lat];
const legs=ps.slice(1).map((p,i)=>({steps:[{distance:dist(ps[i],p),maneuver:{type:'depart'}},{distance:0,maneuver:{type:'arrive'}}]}));
const response={code:'Ok',waypoints:ps.map(p=>({location:a(p)})),routes:[{duration:1810,geometry:{coordinates:ps.map(a)},legs}]};
const route=L.routeFromOsrm(response,origin,vias);
assert.equal(route.duration,1810);assert.equal(route.mode,'car');assert.equal(route.balade.viaAlong.length,2);assert.equal(route.steps.filter(x=>x.maneuver.type==='arrive').length,1);
assert.equal(route.coords.length,4);assert.ok(route.cum.every((v,i,a)=>!i||v>=a[i-1]));
assert.throws(()=>L.routeFromOsrm({...response,code:'NoRoute'},origin,vias));assert.throws(()=>L.routeFromOsrm({...response,waypoints:response.waypoints.slice(1)},origin,vias));assert.throws(()=>L.routeFromOsrm({...response,routes:[{...response.routes[0],geometry:{coordinates:ps.slice(0,3).map(a)}}]},origin,vias));
let state={enabled:false,tracks:[]};
assert.equal(L.recordPosition(state,origin,1000,null,0),false);
state.enabled=true;assert.equal(L.recordPosition(state,origin,1000,null,0),true);
assert.equal(L.recordPosition(state,origin,2000,origin,1000),false);
const p={...origin,lon:origin.lon+0.001};assert.equal(L.recordPosition(state,p,16000,origin,1000),true);assert.equal(L.features(state).features.length,1);
assert.equal(L.features(state).features[0].geometry.type,'LineString');
assert.equal(L.recordPosition(state,origin,200000,p,16000),true);assert.equal(state.tracks.length,2);
assert.equal(L.features(state).features.length,1);
let large={enabled:true,tracks:[]};for(let i=0;i<170;i++)L.recordPosition(large,origin,1000+i*180000,null,0);
assert.ok(large.tracks.length<=80);
console.log('PASS leisure: registrations, requested durations, real geometry, return endpoint, intermediary instructions, consent, GPS segmentation and bounded storage');
// Verify every visible translation in each supported language; untranslated fallback and numbering preserved.
const code=fs.readFileSync(__dirname+'/../addon-leisure.js','utf8');
for(const m of code.matchAll(/T\('([^']+)'\)/g)) assert.ok(Object.hasOwn(L.COPY,m[1]),m[1]);
for(const [i,lang] of ['en','tr','de','it','pt','es','sq','sr'].entries()){
  window.ROUTA.I18N={lang,t:s=>'fallback:'+s};
  for(const [source,entries] of Object.entries(L.COPY)){
    assert.equal(entries.length,8,source); assert.ok(entries.every(s=>typeof s==='string'&&s.trim()),source);
    assert.equal(L.T(source),entries[i],source);
    assert.deepEqual(Array.from(L.T(source).matchAll(/\{[^}]+\}/g), m=>m[0]),Array.from(source.matchAll(/\{[^}]+\}/g),m=>m[0]));
  }
  const points=L.loopPoints(origin,30,35,1,[]);
  assert.equal(points[0].name,L.T('Point intermédiaire')+' 1'); assert.equal(points[1].name,L.T('Point intermédiaire')+' 2');
  assert.equal(L.T('unknown {count}'),'fallback:unknown {count}');
}
window.ROUTA.I18N={lang:'fr',t:s=>s};
assert.equal(L.T('Balade en voiture'),'Balade en voiture');
console.log('PASS leisure localization: 9 languages, every literal covered, numbering and placeholders preserved');
