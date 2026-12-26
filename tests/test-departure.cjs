const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {num,localDate,localValue,departure,routeInfo,estimates}=require('../addon-departure.js');
let n=0;
const test=(name,fn)=>{fn();n++;console.log('PASS',name)};
test('Date locale et retour jour précédent',()=>{const d=departure('2027-01-01T01:00',90,20,10,0);assert.equal(localValue(d.date),'2026-12-31T23:00')});
test('Date impossible',()=>assert.equal(localDate('2027-02-30T10:00'),null));
test('Heure impossible',()=>assert.equal(localDate('2027-01-01T24:00'),null));
test('Mauvais type date',()=>assert.equal(localDate('2027-01-01'),null));
test('Durée négative ou vide',()=>{assert.equal(departure('2027-01-01T01:00',-2,0,0,0),null);assert.equal(departure('2027-01-01T01:00','',0,0,0),null)});
test('Retard et marge nulle',()=>{const d=departure('2027-02-01T10:00',60,0,0,new Date(2027,1,1,9,1).getTime());assert.equal(d.late,true);assert.equal(d.total,60)});
test('Prévision et trafic',()=>{let q=routeInfo({preview:{R:{total:25000,duration:1200,tomtom:true,trafficDelay:300},dest:{name:'X'}}});assert.equal(q.seconds,1200);assert.equal(q.delay,300);assert.equal(q.dest.name,'X')});
test('Guidage actif et données restantes',()=>{let q=routeInfo({nav:{R:{total:2000,duration:100},along:1000,car:{remaining:800,remTime:40}}});assert.equal(q.meters,800);assert.equal(q.seconds,40)});
test('Guidage sans compteur restant',()=>{let q=routeInfo({nav:{R:{total:2000,duration:100},along:1000}});assert.equal(q.meters,1000);assert.equal(q.seconds,50)});
test('Pas de trajet',()=>assert.equal(routeInfo({}),null));
test('Budget facultatif 0 valide',()=>assert.equal(estimates(50,'0',0,60,60).budget,0));
test('Autonomie déficitaire',()=>assert.equal(estimates(50,'',10,40,50).remaining,-10));
test('Temps des pauses',()=>assert.equal(estimates(50,'',12,'',40).total,52));
test('Valeurs invalides',()=>{assert.equal(num('Infinity',0,100),null);assert.equal(estimates(-10,-2,-5,-3,-2).total,null)});
function mock(lang,S){
 let html='',nodes={}; const win={ROUTA:{S,I18N:{lang,t:x=>x},esc:s=>String(s).replace(/</g,'&lt;').replace(/"/g,'&quot;'),fmtDur:s=>s/60+' min',fmtDist:m=>m/1000+' km',toast(){},veh:()=>({}),openSheet(title,h){html=h;nodes={};return {querySelector:id=>nodes[id]||(nodes[id]={value:'',innerHTML:''})}}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../addon-departure.js'),'utf8'),{window:win,Date,Number});
 return {win,html:()=>html,nodes:()=>nodes};
}
test('Rendu manuel FR et calcul',()=>{const m=mock('fr',{});m.win.ROUTA_ADDONS.arriveby();assert.match(m.html(),/Durée saisie manuellement/);let o=m.nodes();o['#adAt']={value:'2027-01-01T10:00'};o['#adTravel']={value:'60'};o['#adPause']={value:'5'};o['#adBuffer']={value:'15'};o['#adCalc'].onclick();assert.match(o['#adResult'].innerHTML,/Départ conseillé/)});
test('Rendu fiche EN avec trajet et texte échappé',()=>{const m=mock('en',{preview:{R:{total:2000,duration:120},dest:{name:'<script>'}}});m.win.ROUTA_ADDONS.preflight();assert.match(m.html(),/Before|Prepare|Estimated/);assert.match(m.html(),/&lt;script>/);assert.doesNotMatch(m.html(),/<script>/)});
test('57 chaînes traduites dans les 7 langues supplémentaires',()=>{
 const source=fs.readFileSync(require.resolve('../addon-departure.js'),'utf8');
 const dictionary=JSON.parse(source.match(/const L = (\{[\s\S]*?\});\nconst langs/)[1]);
 assert.equal(Object.keys(dictionary).length,57);
 const keys=[...source.matchAll(/(?:T|E)\('([^']*)','([^']*)'\)/g),...source.matchAll(/link\('[^']*','([^']*)','([^']*)'\)/g)].map(m=>m[1]);
 for(const key of keys) assert.ok(dictionary[key],key);
 for(const [key,translations] of Object.entries(dictionary)){
   assert.equal(translations.length,7,key);
   for(const t of translations){assert.ok(t.trim());assert.doesNotMatch(t,/<[a-z]/i);}
   if(key.endsWith(' ')) for(const t of translations) assert.ok(t.endsWith(' '),'Prefix trailing space: '+t);
 }
});
for(const [lang,arrival,summary] of [
 ['tr','Önerilen kalkış','Tahmini toplam süre'],['de','Empfohlene Abfahrt','Voraussichtliche Gesamtzeit'],
 ['it','Partenza consigliata','Tempo totale previsto'],['pt','Partida recomendada','Tempo total previsto'],
 ['es','Salida recomendada','Tiempo total previsto'],['sq','Nisja e rekomanduar','Koha totale e parashikuar'],
 ['sr','Preporučeni polazak','Očekivano ukupno vreme']
])test('Rendu et calcul '+lang,()=>{
 const m=mock(lang,{preview:{R:{total:2000,duration:120,tomtom:true,trafficDelay:300},dest:{name:'<img onerror="evil">'}}});
 m.win.ROUTA_ADDONS.arriveby();
 assert.match(m.html(),/&lt;img onerror=&quot;evil&quot;>/);assert.doesNotMatch(m.html(),/<img onerror=/);
 const p=m.nodes();p['#adAt']={value:'2027-01-01T10:00'};p['#adTravel']={value:'60'};p['#adPause']={value:'5'};p['#adBuffer']={value:'15'};p['#adCalc'].onclick();
 assert.ok(p['#adResult'].innerHTML.includes(arrival));assert.ok(!p['#adResult'].innerHTML.includes('Départ conseillé'));
 m.win.ROUTA_ADDONS.preflight();assert.match(m.html(),/&lt;img onerror=&quot;evil&quot;>/);assert.match(m.html(),/5 min/);
 const q=m.nodes();q['#pfKm']={value:'30'};q['#pfTime']={value:'40'};q['#pfPause']={value:'5'};q['#pfBudget']={value:'2.5'};q['#pfAvail']={value:'50'};q['#pfCalc'].onclick();
 assert.ok(q['#pfResult'].innerHTML.includes(summary));assert.match(q['#pfResult'].innerHTML,/45 min/);assert.match(q['#pfResult'].innerHTML,/20 km/);
});
console.log(n+' departure/preflight checks passed');
