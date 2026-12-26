/* Offline deterministic tests. ElementTree-backed DOM adapter validates real XML semantics in Node; browser uses native DOMParser. */
const assert=require('node:assert/strict'), {execFileSync}=require('node:child_process'), A=require('../addon-export.js');
class Node {constructor(c){Object.assign(this,c);this.children=(c.children||[]).map(x=>new Node(x))}getAttribute(k){return Object.hasOwn(this.attrs||{},k)?this.attrs[k]:null}}
class Parser {parseFromString(s){try{const json=execFileSync('python3',['-c',`import sys, json, xml.etree.ElementTree as E
r=E.fromstring(sys.stdin.read())
def conv(n):
 t=n.tag; ns,tag=t[1:].split('}',1) if t.startswith('{') else (None,t)
 return dict(localName=tag,namespaceURI=ns,attrs=n.attrib,textContent=''.join(n.itertext()),children=[conv(c) for c in n])
print(json.dumps(conv(r)))`],{input:s,encoding:'utf8',stdio:['pipe','pipe','ignore']});return {documentElement:new Node(JSON.parse(json)),getElementsByTagNameNS:()=>[]};}catch(e){return {documentElement:new Node({localName:'parsererror'}),getElementsByTagNameNS:()=>[1]};}}}
const T=(f,e)=>e;
const drive=[{s:10000,e:12000,km:1.4,nm:'Trip'},{s:30000,e:60000,km:20.5,nm:'=2+2'},{s:30000,km:20.5,nm:'duplicate'},{s:0,km:10},{s:14000,km:NaN}];const d=A.records(drive,'drives');assert.equal(d.length,2);assert.equal(d[0].key,'drives:30000');assert.equal(d[0].name,'=2+2');
assert.equal(A.records([{at:30000,km:20.5,name:'same trip'}],'trips')[0].key,'trips:30000');
const labels={'drives:30000':'pro','drives:10000':'private'};assert.deepEqual(A.totals(d,labels,0.65),{pro:20.5,private:1.4,none:0,reimbursement:13.33});assert.equal(A.totals(d,{},null).none,21.9);assert.equal(A.validRate('0,70'),0.7);assert.equal(A.validRate(''),null);for(const n of ['-1','20.1','foo','0x10','1e1'])assert.throws(()=>A.validRate(n));
const report=A.csvReport(d,labels,.65,T,'recorded');assert.match(report,/'=2\+2/);assert.match(report,/13\.33/);assert.ok(!report.includes('latitude'));assert.equal(A.csv('x";y'),'"x"";y"');
const doc='<gpx xmlns="http://www.topografix.com/GPX/1/1"><rte><name>Route &amp; road</name><rtept lat="46.5" lon="6.6"/><rtept lat="46.51" lon="6.61"/></rte><trk><name>Track</name><trkseg><trkpt lat="46.5" lon="6.6"/></trkseg><trkseg><trkpt lat="46.6" lon="6.7"/></trkseg></trk></gpx>';
const items=A.fromGPX(doc,Parser);assert.equal(items.length,2);assert.equal(items[0].kind,'route');assert.equal(items[0].name,'Route & road');assert.equal(items[1].segments.length,2);assert.equal(items[1].points,2);assert.equal(A.fromGPX(A.toGPX(items[1]),Parser)[0].segments.length,2);
assert.throws(()=>A.fromGPX('<gpx><rte></gpx>',Parser));assert.throws(()=>A.fromGPX('<!DOCTYPE gpx SYSTEM "file:///etc/passwd"><gpx/>',Parser));assert.throws(()=>A.fromGPX('<gpx><trk><trkseg><trkpt lat="91" lon="0"/></trkseg></trk></gpx>',Parser));assert.throws(()=>A.fromGPX('<gpx><rte><rtept lat=" " lon="1"/></rte></gpx>',Parser));assert.throws(()=>A.fromGPX('<gpx><wpt lat="1" lon="2"/></gpx>',Parser));assert.throws(()=>A.fromGPX('x'.repeat(2*1024*1024+1),Parser));
assert.throws(()=>A.toGPX({kind:'track',segments:[[{lat:0,lon:Infinity}]]}));assert.match(A.toGPX({...items[0],name:'<evil> & "x"'}),/&lt;evil&gt; &amp; &quot;x&quot;/);assert.ok(!A.diagram(items[1]).includes('polyline'));assert.match(A.diagram(items[0]),/polyline/);
assert.equal(A.routeItem({nav:null,preview:null}),null);assert.equal(A.routeItem({preview:{R:{coords:[{lat:46,lon:6},{lat:47,lon:7}]},dest:{name:'Route'}}}).kind,'track');
console.log('PASS mileage source separation, stable IDs, classification, totals, numeric validation, CSV escaping, real XML parse adapter, GPX segments/roundtrip, malformed/oversized/DTD/coordinate checks, geometry export');
const sourceCode=require('node:fs').readFileSync(require.resolve('../addon-export.js'),'utf8');
const pairs=Array.from(sourceCode.matchAll(/(?:\btr|\bE)\('([^']*)','([^']*)'\)/g), m=>m.slice(1));
const keys=new Set(pairs.map(([fr])=>fr));assert.equal(keys.size,57);assert.equal(Object.keys(A.dictionary).length,keys.size);
for (const [fr,en] of pairs) {
  assert.equal(A.translate('fr',fr,en),fr);
  assert.equal(A.translate('en',fr,en),en);
  assert.equal(A.translate('unsupported',fr,en),en);
  assert.equal(A.dictionary[fr].length,7+1);
  for (const lang of A.languages) {
    const output=A.translate(lang,fr,en);
    assert.equal(typeof output,'string');assert.ok(output.trim(),lang+': '+fr);
    assert.ok(!/[<>{}\u0000-\u001f]/.test(output),lang+': '+fr);
    for (const unit of ['CHF/km','CSV','GPX','PDF','ROUTACK']) if(en.includes(unit)) assert.ok(output.includes(unit),lang+': '+fr+' '+unit);
  }
}
for(const lang of ['fr',...A.languages]){
  const localized=(fr,en)=>A.translate(lang,fr,en);
  const csv=A.csvReport(d,labels,.65,localized,'source',lang==='sr'?'sr-Latn':lang);
  assert.ok(csv.includes(localized('Catégorie','Category')));assert.ok(csv.includes(localized('Professionnel','Business')));assert.ok(csv.includes('13.33'));
}
console.log('PASS 57 unique UI strings across all nine supported languages; FR/EN preserved, fallback stable, no injected markup or placeholders, CSV units and app locale retained');
