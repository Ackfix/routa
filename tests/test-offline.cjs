'use strict';
const assert=require('node:assert/strict');
const {normalize,gate,append,metres,MAX_ROUTES,MAX_BYTES,MAX_AGE,OTHER_LANGS,STRINGS,translate}=require('../addon-offline.js');
const orig={lat:46.5197,lon:6.6323}, mid={lat:46.5207,lon:6.6323},dest={lat:46.5217,lon:6.6323,name:'Test'};
const coords=[orig,mid,dest],cum=[0,metres(orig,mid),metres(orig,mid)+metres(mid,dest)],total=cum[2];
const r={coords,cum,total,duration:200,steps:[{distance:cum[1],maneuver:{type:'depart'}},{distance:total-cum[1],maneuver:{type:'arrive'}}],stepEnds:[cum[1],total],raw:{secrets:'discard'},trafficDelay:90};
const now=1700000000000,entry=normalize(r,dest,'car','profile',now,'test');
assert.ok(entry);assert.equal(entry.R.offlineGuide,true);assert.equal(entry.R.raw,undefined);assert.equal(entry.R.trafficDelay,undefined);assert.notEqual(entry.R.coords,coords);
for(const bad of [{coords:[orig]},{coords:[orig,{lat:NaN,lon:6}]},{total:0},{duration:0},{cum:[0,1,2]},{steps:[]},{stepEnds:[total,cum[1]]},{steps:[r.steps[0],{distance:1,maneuver:{type:'turn'}}]},{stepEnds:[cum[1],0]}])assert.equal(normalize({...r,...bad},dest,'car','profile',now,'x'),null);
assert.equal(normalize(r,dest,'transit','profile',now,'x'),null);
assert.equal(normalize(r,{lat:0,lon:0},'car','profile',now,'x'),null);
const S={pos:orig,fixAt:now,acc:12,nav:null};assert.equal(gate(entry,S,'profile',now),null);
assert.equal(gate(entry,{...S,acc:null},'profile',now),'gps');
assert.equal(gate(entry,{...S,fixAt:now-16000},'profile',now),'gps');
assert.equal(gate(entry,{...S,nav:{}},'profile',now),'active');
assert.equal(gate(entry,{...S,pos:dest},'profile',now),'origin');
assert.equal(gate(entry,S,'changed',now),'vehicle');
assert.equal(gate(entry,{...S,fixAt:now+MAX_AGE+1},'profile',now+MAX_AGE+1),'expired');
assert.equal(append(new Array(MAX_ROUTES).fill(entry),entry),null);
assert.equal(append([], {...entry,pad:'x'.repeat(MAX_BYTES)}),null);
assert.equal(append([],entry).length,1);
console.log('Offline guidance: 25 validation / persistence / start conditions passed.');

assert.equal(normalize({...r,balade:true},dest,'car','profile',now,'x'),null);
const loopCoords=[orig,mid,orig],loopCum=[0,cum[1],cum[1]*2];
assert.equal(normalize({...r,coords:loopCoords,cum:loopCum,total:loopCum[2],stepEnds:loopCum.slice(1)},orig,'car','profile',now,'loop'),null);
const source=require('node:fs').readFileSync(require.resolve('../addon-offline.js'),'utf8');
const calls=[...source.matchAll(/(?:\b(?:t|msg)\(|\b(?:active|gps|origin|expired|vehicle):\[)'([^']*)','([^']*)'/g)];
assert.equal(new Set(calls.map(x=>x[2])).size,Object.keys(STRINGS).length);
assert.equal(new Set(OTHER_LANGS).size,7);
for(const [,fr,en] of calls){
 assert.equal(translate('fr',fr,en),fr);assert.equal(translate('en',fr,en),en);
 assert.equal(STRINGS[en].length,7);
 for(const lang of OTHER_LANGS){const tr=translate(lang,fr,en); assert.ok(tr&&tr.trim()===tr&&tr!==en&&tr!==fr); assert.deepEqual(tr.match(/\{[^}]+\}|%[sd]|\d+\s*(?:m|km)\b/g)||[],en.match(/\{[^}]+\}|%[sd]|\d+\s*(?:m|km)\b/g)||[]);}
}
console.log('Offline guidance: closed loops rejected; 9-language UI completeness, placeholders and distance checks passed.');
