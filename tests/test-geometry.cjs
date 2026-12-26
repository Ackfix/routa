const assert = require('node:assert/strict');
const fs = require('node:fs'); const vm = require('node:vm');
const extract = p => fs.readFileSync(p,'utf8').match(/function drawRoute\(R, doneIdx\) \{[\s\S]*?\n\}(?=\nfunction setDestMarker)/)[0];
const run = (source, coords, index, present = ['route','done']) => {
  const calls=[];
  const context = {map:{getSource: id=> present.includes(id) ? {setData: data=>calls.push([id,data])}:null}};
  vm.runInNewContext(source,context); context.drawRoute(coords===null?null:{coords},index);
  return JSON.parse(JSON.stringify(calls));
};
const p = [{lon:6.63,lat:46.52},{lon:6.64,lat:46.53},{lon:6.65,lat:46.54}];
const corrected = extract('app.js');
const empty = {type:'FeatureCollection',features:[]};
const line = coords=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:coords.map(c=>[c.lon,c.lat])}});
for(const [name,coords,i,expected] of [
 ['start',p,0,[line(p),empty]], ['progress',p,1,[line(p.slice(1)),line(p.slice(0,2))]], ['finish',p,2,[empty,line(p)]], ['cancel',null,0,[empty,empty]], ['one-point route',p.slice(0,1),0,[empty,empty]], ['empty route',[],0,[empty,empty]]]){
 assert.deepEqual(run(corrected,coords,i),[['route',expected[0]],['done',expected[1]]]); console.log('PASS',name);
}
assert.deepEqual(run(corrected,p,0,['route']),[]); assert.deepEqual(run(corrected,p,0,[]),[]); console.log('PASS partially loaded map');
