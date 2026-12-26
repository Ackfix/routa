/* ROUTACK — planificateur de recharge sur un trajet (indications, pas une garantie d'autonomie). */
(function () {
'use strict';
const A = window.ROUTA; if (!A) return;
const Z = window.ROUTA_ADDONS || (window.ROUTA_ADDONS = Object.create(null));
const X = window.ROUTA_X || {};
const { S, esc, fmtDist, dist, openSheet } = A;
// Module-local strings in app language order: TR, DE, IT, PT, ES, SQ, SR.
const langs = ['tr','de','it','pt','es','sq','sr'];
const words = {
 'EV trip planner':['Elektrikli araç rota planlayıcısı','E-Auto-Routenplaner','Pianificatore per auto elettriche','Planeador de viagem elétrica','Planificador de ruta eléctrica','Planifikues rruge për automjete elektrike','Planer rute za električna vozila'],
 'Plan charging stops while parked.':['Şarj duraklarını araç park hâlindeyken planla.','Plane Ladestopps im Stand.','Pianifica le soste di ricarica a veicolo fermo.','Planeia as paragens de carregamento com o veículo parado.','Planifica las paradas de recarga con el vehículo estacionado.','Planifiko ndalesat e karikimit kur mjeti është i parkuar.','Planiraj stajanja za punjenje dok je vozilo parkirano.'],
 'Calculate a driving route first to find chargers along it.':['Güzergâhtaki şarj istasyonlarını bulmak için önce bir araç rotası hesapla.','Berechne zuerst eine Autoroute, um Ladestationen entlang der Strecke zu finden.','Calcola prima un itinerario in auto per trovare le colonnine lungo il percorso.','Calcula primeiro um percurso de automóvel para encontrar postos de carregamento ao longo da rota.','Calcula primero una ruta en coche para encontrar puntos de recarga en el trayecto.','Llogarit fillimisht një rrugë me makinë për të gjetur pika karikimi përgjatë saj.','Prvo izračunaj automobilsku rutu da pronađeš punjače duž puta.'],
 'Choose a destination':['Varış noktası seç','Ziel auswählen','Scegli una destinazione','Escolher um destino','Elegir un destino','Zgjidh një destinacion','Izaberi odredište'],
 'Choose a car route.':['Bir araç rotası seç.','Wähle eine Autoroute.','Scegli un percorso in auto.','Escolhe uma rota de automóvel.','Elige una ruta en coche.','Zgjidh një rrugë me makinë.','Izaberi automobilsku rutu.'],
 'Selected route':['Seçilen rota','Gewählte Route','Percorso selezionato','Rota selecionada','Ruta seleccionada','Rruga e zgjedhur','Izabrana ruta'],
 'Enter actual estimated remaining range, not the official maximum range.':['Resmî azami menzili değil, gerçekçi tahmini kalan menzili gir.','Gib die realistisch geschätzte Restreichweite ein, nicht die offizielle Maximalreichweite.','Inserisci l’autonomia residua effettivamente stimata, non quella massima dichiarata.','Introduz a autonomia restante estimada real, não a autonomia máxima oficial.','Introduce la autonomía restante estimada real, no la autonomía máxima oficial.','Shëno autonominë reale të mbetur të vlerësuar, jo autonominë maksimale zyrtare.','Unesi procenjeni stvarni preostali domet, a ne zvanični maksimalni domet.'],
 'Current range (km)':['Mevcut menzil (km)','Aktuelle Reichweite (km)','Autonomia attuale (km)','Autonomia atual (km)','Autonomía actual (km)','Autonomia aktuale (km)','Trenutni domet (km)'],
 'Minimum reserve (km)':['Asgari rezerv (km)','Mindestreserve (km)','Riserva minima (km)','Reserva mínima (km)','Reserva mínima (km)','Rezerva minimale (km)','Minimalna rezerva (km)'],
 'Range after each charge (km)':['Her şarjdan sonraki menzil (km)','Reichweite nach jeder Ladung (km)','Autonomia dopo ogni ricarica (km)','Autonomia após cada carregamento (km)','Autonomía tras cada recarga (km)','Autonomia pas çdo karikimi (km)','Domet nakon svakog punjenja (km)'],
 'Calculate stops':['Durakları hesapla','Stopps berechnen','Calcola le soste','Calcular paragens','Calcular paradas','Llogarit ndalesat','Izračunaj stajanja'],
 'For planning only. Verify connector compatibility, opening hours, availability and actual range (weather, elevation, speed). No stop is added automatically.':['Yalnızca planlama amaçlıdır. Soket uyumluluğunu, çalışma saatlerini, istasyon müsaitliğini ve gerçek menzili (hava, yükselti, hız) kontrol et. Hiçbir durak otomatik olarak eklenmez.','Nur zur Planung. Prüfe Steckerkompatibilität, Öffnungszeiten, Verfügbarkeit und tatsächliche Reichweite (Wetter, Höhenprofil, Geschwindigkeit). Es wird kein Stopp automatisch hinzugefügt.','Solo a scopo di pianificazione. Verifica la compatibilità dei connettori, gli orari, la disponibilità e l’autonomia reale (meteo, dislivello, velocità). Nessuna sosta viene aggiunta automaticamente.','Apenas para planeamento. Verifica a compatibilidade dos conectores, os horários, a disponibilidade e a autonomia real (meteorologia, relevo, velocidade). Não é adicionada automaticamente nenhuma paragem.','Solo para planificar. Comprueba la compatibilidad de conectores, los horarios, la disponibilidad y la autonomía real (tiempo, desnivel, velocidad). No se añade ninguna parada automáticamente.','Vetëm për planifikim. Kontrollo përputhshmërinë e lidhësve, oraret, disponueshmërinë dhe autonominë reale (moti, relievi, shpejtësia). Asnjë ndalesë nuk shtohet automatikisht.','Samo za planiranje. Proveri kompatibilnost priključaka, radno vreme, dostupnost i stvarni domet (vreme, reljef, brzina). Nijedno stajanje se ne dodaje automatski.'],
 'Invalid values: reserve must be at least 5 km and below both range values.':['Geçersiz değerler: rezerv en az 5 km ve her iki menzil değerinden küçük olmalı.','Ungültige Werte: Die Reserve muss mindestens 5 km betragen und unter beiden Reichweiten liegen.','Valori non validi: la riserva deve essere di almeno 5 km e inferiore a entrambe le autonomie.','Valores inválidos: a reserva deve ser de pelo menos 5 km e inferior a ambas as autonomias.','Valores no válidos: la reserva debe ser de al menos 5 km e inferior a ambas autonomías.','Vlera të pavlefshme: rezerva duhet të jetë të paktën 5 km dhe më e vogël se të dyja autonomitë.','Nevažeće vrednosti: rezerva mora biti najmanje 5 km i manja od oba dometa.'],
 'No stop is theoretically needed at this range and reserve.':['Bu menzil ve rezervle teorik olarak durak gerekmiyor.','Bei dieser Reichweite und Reserve ist theoretisch kein Stopp nötig.','Con questa autonomia e questa riserva, in teoria non serve alcuna sosta.','Com esta autonomia e reserva, em teoria não é necessária nenhuma paragem.','Con esta autonomía y reserva, en teoría no hace falta ninguna parada.','Me këtë autonomi dhe rezervë, teorikisht nuk nevojitet asnjë ndalesë.','Sa ovim dometom i rezervom, teoretski nije potrebno stajanje.'],
 'Charging data unavailable. No reliable plan can be suggested.':['Şarj istasyonu verileri kullanılamıyor. Güvenilir bir plan önerilemiyor.','Ladedaten nicht verfügbar. Es kann kein zuverlässiger Plan vorgeschlagen werden.','Dati di ricarica non disponibili. Non è possibile proporre un piano affidabile.','Dados de carregamento indisponíveis. Não é possível sugerir um plano fiável.','Datos de recarga no disponibles. No se puede sugerir un plan fiable.','Të dhënat e karikimit nuk janë të disponueshme. Nuk mund të sugjerohet një plan i besueshëm.','Podaci o punjačima nisu dostupni. Pouzdan plan se ne može predložiti.'],
 'Route is too long: plan in segments of no more than 750 km.':['Rota çok uzun: en fazla 750 km’lik bölümler hâlinde planla.','Route zu lang: Plane in Abschnitten von höchstens 750 km.','Percorso troppo lungo: pianifica in tratte di massimo 750 km.','Rota demasiado longa: planeia em etapas de até 750 km.','Ruta demasiado larga: planifica en tramos de hasta 750 km.','Rruga është tepër e gjatë: planifiko në etapa jo më të gjata se 750 km.','Ruta je predugačka: planiraj deonice do 750 km.'],
 'Finding chargers along the route…':['Rota boyunca şarj istasyonları aranıyor…','Ladestationen entlang der Route werden gesucht…','Ricerca delle colonnine lungo il percorso…','A procurar postos de carregamento ao longo da rota…','Buscando puntos de recarga en la ruta…','Po kërkohen pika karikimi përgjatë rrugës…','Traženje punjača duž rute…'],
 'No complete plan could be verified with this reserve. Increase the range or plan in shorter segments.':['Bu rezervle eksiksiz bir plan doğrulanamadı. Menzili artır veya daha kısa bölümler hâlinde planla.','Mit dieser Reserve konnte kein vollständiger Plan geprüft werden. Erhöhe die Reichweite oder plane kürzere Abschnitte.','Non è stato possibile verificare un piano completo con questa riserva. Aumenta l’autonomia o pianifica tratte più brevi.','Não foi possível verificar um plano completo com esta reserva. Aumenta a autonomia ou planeia etapas mais curtas.','No se ha podido verificar un plan completo con esta reserva. Aumenta la autonomía o planifica tramos más cortos.','Nuk u verifikua një plan i plotë me këtë rezervë. Rrit autonominë ose planifiko etapa më të shkurtra.','Sa ovom rezervom nije moguće proveriti potpun plan. Povećaj domet ili planiraj kraće deonice.'],
 'Suggested stops':['Önerilen duraklar','Vorgeschlagene Stopps','Soste suggerite','Paragens sugeridas','Paradas sugeridas','Ndalesa të sugjeruara','Predložena stajanja'],
 'available when checked':['kontrol anında boş','bei Abfrage frei','liberi al momento del controllo','livres no momento da consulta','libres al consultar','të lira në çastin e kontrollit','slobodnih u trenutku provere'],
 'Availability unknown':['Müsaitlik bilinmiyor','Verfügbarkeit unbekannt','Disponibilità sconosciuta','Disponibilidade desconhecida','Disponibilidad desconocida','Disponueshmëri e panjohur','Dostupnost nepoznata'],
 'Charger':['Şarj istasyonu','Ladestation','Colonnina','Posto de carregamento','Punto de recarga','Pikë karikimi','Punjač'],
 'Leg':['Etap','Etappe','Tappa','Etapa','Etapa','Etapë','Deonica'],
 'round-trip detour':['gidiş-dönüş sapması','Umweg hin und zurück','deviazione A/R','desvio ida e volta','desvío ida y vuelta','devijim vajtje-ardhje','skretanje tamo i nazad'],
 'Destination':['Varış noktası','Ziel','Destinazione','Destino','Destino','Destinacioni','Odredište'],
 'Final leg':['Son etap','Letzte Etappe','Ultima tappa','Última etapa','Última etapa','Etapa e fundit','Poslednja deonica'],
 'Detours calculated by the routing service with a margin. Recheck the plan after each charge.':['Sapmalar rota hizmetiyle emniyet payı eklenerek hesaplandı. Her şarjdan sonra planı tekrar kontrol et.','Umwege vom Routendienst mit Sicherheitspuffer berechnet. Prüfe den Plan nach jeder Ladung erneut.','Deviazioni calcolate dal servizio di navigazione con un margine. Verifica di nuovo il piano dopo ogni ricarica.','Desvios calculados pelo serviço de rotas com uma margem. Volta a verificar o plano após cada carregamento.','Desvíos calculados por el servicio de rutas con un margen. Revisa el plan después de cada recarga.','Devijimet llogariten nga shërbimi i rrugëve me një rezervë sigurie. Rikontrollo planin pas çdo karikimi.','Skretanja su izračunata putem servisa za rute uz rezervu. Ponovo proveri plan nakon svakog punjenja.'],
 'Some charger searches failed.':['Bazı şarj istasyonu aramaları yanıt vermedi.','Einige Ladestationssuchen sind fehlgeschlagen.','Alcune ricerche di colonnine non hanno risposto.','Algumas pesquisas de postos não obtiveram resposta.','Algunas búsquedas de puntos de recarga no han respondido.','Disa kërkime për pika karikimi dështuan.','Neke pretrage punjača nisu uspele.'],
 'Calculation unavailable. Try again later.':['Hesaplama yapılamıyor. Daha sonra tekrar dene.','Berechnung nicht verfügbar. Versuche es später erneut.','Calcolo non disponibile. Riprova più tardi.','Cálculo indisponível. Tenta de novo mais tarde.','Cálculo no disponible. Vuelve a intentarlo más tarde.','Llogaritja nuk është e disponueshme. Provo përsëri më vonë.','Izračunavanje nije dostupno. Pokušaj ponovo kasnije.'],
 'The route or your position changed. Recalculate the plan while parked.':['Rota veya konumun değişti. Araç park hâlindeyken planı yeniden hesapla.','Die Route oder deine Position hat sich geändert. Berechne den Plan im Stand neu.','Il percorso o la tua posizione sono cambiati. Ricalcola il piano a veicolo fermo.','A rota ou a tua posição mudou. Volta a calcular o plano com o veículo parado.','La ruta o tu posición ha cambiado. Recalcula el plan con el vehículo estacionado.','Rruga ose pozicioni yt ka ndryshuar. Rillogarit planin kur mjeti është i parkuar.','Ruta ili tvoj položaj su se promenili. Ponovo izračunaj plan dok je vozilo parkirano.']
};
const tr = (fr, en) => {
  const lang = A.I18N?.lang;
  if (lang === 'fr') return A.I18N.t(fr);
  return words[en]?.[langs.indexOf(lang)] || en;
};
const pointOK = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) < 85 && Math.abs(p.lon) <= 180;
function routeRemaining(N) {
  if (!N || !N.R || !Array.isArray(N.R.coords) || N.R.coords.length < 2 || !N.R.coords.every(pointOK)) return null;
  const p = N.R.coords, cum = [0];
  for (let i=1;i<p.length;i++) cum.push(cum[i-1] + dist(p[i-1],p[i]));
  const total = cum[cum.length-1];
  const offset = Math.max(0,Math.min(total,Number(N.along)||0));
  if (total-offset < 1) return null;
  let i=0; while (i+1<cum.length && cum[i+1]<=offset) i++;
  const a=p[i], b=p[i+1], fraction=(offset-cum[i])/Math.max(1,cum[i+1]-cum[i]);
  const coords = [{lat:a.lat+(b.lat-a.lat)*fraction,lon:a.lon+(b.lon-a.lon)*fraction}, ...p.slice(i+1)];
  const steps=[0]; for (let j=1;j<coords.length;j++) steps.push(steps[j-1]+dist(coords[j-1],coords[j]));
  return { coords, cum: steps, total:steps.at(-1) };
}
function at(R,m) {
  let i=1; while(i<R.cum.length-1 && R.cum[i]<m)i++;
  const a=R.coords[i-1],b=R.coords[i],t=Math.max(0,Math.min(1,(m-R.cum[i-1])/Math.max(1,R.cum[i]-R.cum[i-1])));
  return {lat:a.lat+(b.lat-a.lat)*t,lon:a.lon+(b.lon-a.lon)*t};
}
function locate(R,p) {
  if (!pointOK(p)) return null;
  // Approximation locale utilisée seulement pour filtrer les stations proches; vérifier le détour routier ensuite.
  let best=null;
  const c=Math.cos(p.lat*Math.PI/180)*111320;
  for(let i=1;i<R.coords.length;i++){
    const a=R.coords[i-1],b=R.coords[i],ax=(a.lon-p.lon)*c,ay=(a.lat-p.lat)*111000,bx=(b.lon-p.lon)*c,by=(b.lat-p.lat)*111000;
    const dx=bx-ax,dy=by-ay, t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
    const d=Math.hypot(ax+t*dx,ay+t*dy);
    if(!best || d<best.near) best={near:d,along:R.cum[i-1]+t*(R.cum[i]-R.cum[i-1]),anchor:{lat:a.lat+(b.lat-a.lat)*t,lon:a.lon+(b.lon-a.lon)*t}};
  }
  return best;
}
function valid(first, reserve, charged) {
  return [first,reserve,charged].every(Number.isFinite) && first>0 && first<=1200 && charged>0 && charged<=1200 && reserve>=5 && reserve<Math.min(first,charged);
}
function solve(total, candidates, first, reserve, charged) {
  if (!valid(first,reserve,charged) || !Number.isFinite(total) || total<0) return null;
  // Inputs in km, geometry and detours in metres. Keep reserve after reaching destination/station.
  const f=(first-reserve)*1000, c=(charged-reserve)*1000;
  if(total<=f) return [];
  const list=candidates.filter(p=>Number.isFinite(p.along)&&p.along>0&&p.along<total&&Number.isFinite(p.inbound)&&p.inbound>=0&&Number.isFinite(p.outbound)&&p.outbound>=0).sort((a,b)=>a.along-b.along);
  const paths=[];
  for(let i=0;i<list.length;i++){
    const s=list[i]; let best=s.along+s.inbound<=f?[s]:null;
    for(let j=0;j<i;j++){
      const p=list[j];
      if(paths[j] && s.along-p.along>=1000 && p.outbound+s.along-p.along+s.inbound<=c && (!best || paths[j].length+1<best.length)) best=[...paths[j],s];
    }
    paths[i]=best;
  }
  let result=null;
  for(let i=0;i<list.length;i++){
    const p=list[i];
    if(paths[i] && p.outbound+total-p.along<=c && (!result || paths[i].length<result.length)) result=paths[i];
  }
  return result;
}
async function verifyDetour(station) {
  const root=String(A.CFG?.routingUrl||'').replace(/\/$/,'');
  if(!root || !pointOK(station.anchor) || !pointOK(station)) throw new Error('routing unavailable');
  const a=station.anchor,s=station;
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),9000);
  try {
    const pos=p=>p.lon+','+p.lat;
    const r=await fetch(root+'/route/v1/driving/'+[a,s,a].map(pos).join(';')+'?overview=false&steps=false&alternatives=false',{signal:controller.signal});
    if(!r.ok) throw new Error('route unavailable');
    const j=await r.json(), legs=j.routes?.[0]?.legs, way=j.waypoints;
    if(!legs || legs.length!==2 || !way || way.length!==3 || way.some(w=>!Number.isFinite(w.distance)||w.distance>350)) throw new Error('station road access unavailable');
    const inbound=Number(legs[0].distance),outbound=Number(legs[1].distance);
    if(!Number.isFinite(inbound)||!Number.isFinite(outbound)||inbound<0||outbound<0||inbound+outbound>30000) throw new Error('detour exceeds limit');
    // Include margin for snapped position/access within the charging site.
    return {inbound: inbound+500, outbound:outbound+500, checked:true};
  } finally {clearTimeout(timer)}
}
let generation=0;
Z.ev = () => {
  const token=++generation;
  const N=S.nav||S.preview, R=routeRemaining(N);
  const title=tr('Planificateur électrique','EV trip planner');
  const e=(a,b)=>esc(tr(a,b));
  if(S.moving || (Number(S.speed)||0)>2){openSheet(title,'<p class="muted">'+e('Prépare les recharges à l’arrêt.','Plan charging stops while parked.')+'</p>','evplanner');return;}
  const field=(id,label,en,value,min,max)=>'<label class="field">'+e(label,en)+'<input id="'+id+'" type="number" inputmode="decimal" min="'+min+'" max="'+max+'" step="any" value="'+value+'"></label>';
  if(!R){
    const body=openSheet(title,'<p class="muted">'+e('Calcule d’abord un itinéraire en voiture pour rechercher les bornes sur ce trajet.','Calculate a driving route first to find chargers along it.')+'</p><button id="evSearch" class="btn primary block">'+e('Choisir une destination','Choose a destination')+'</button>','evplanner');
    body.querySelector('#evSearch').onclick=()=>{A.closeSheet(); A.enterSearch();};return;
  }
  if(N.R.mode && !['car','driving','auto'].includes(N.R.mode)){
    openSheet(title,'<p class="muted">'+e('Choisis un trajet en voiture.','Choose a car route.')+'</p>','evplanner'); return;
  }
  const html='<div class="card"><div class="grow"><b>'+e('Trajet sélectionné','Selected route')+'</b><div class="sub">'+esc(fmtDist(R.total))+'</div></div></div><p class="muted small">'+e('Saisis les autonomies estimées réellement disponibles, pas l’autonomie officielle maximale.','Enter actual estimated remaining range, not the official maximum range.')+'</p>'+
    field('evFirst','Autonomie actuelle (km)','Current range (km)','',1,1200)+
    field('evReserve','Réserve minimale (km)','Minimum reserve (km)',35,5,1000)+
    field('evCharged','Autonomie après chaque recharge (km)','Range after each charge (km)','',1,1200)+
    '<button id="evGo" class="btn primary block">'+e('Calculer les arrêts','Calculate stops')+'</button><div id="evResult"></div><p class="muted small">'+e('Indicatif uniquement. Vérifie les prises compatibles, les horaires, la disponibilité des bornes et l’autonomie réelle (météo, relief, vitesse). Aucun arrêt n’est ajouté automatiquement.','For planning only. Verify connector compatibility, opening hours, availability and actual range (weather, elevation, speed). No stop is added automatically.')+'</p>';
  const body=openSheet(title,html,'evplanner');
  const button=body.querySelector('#evGo'), result=body.querySelector('#evResult');
  let run=0;
  const alive=()=>generation===token && S.sheetView==='evplanner' && (S.nav||S.preview)?.R===N.R && result.isConnected && !S.moving && (Number(S.speed)||0)<=2;
  const msg=(fr,en)=>{result.innerHTML='<p class="muted">'+e(fr,en)+'</p>'};
  button.onclick=async()=>{
    const current=++run, fresh=()=>alive()&&run===current;
    if(!fresh()) return;
    const v=id=>{const x=body.querySelector('#'+id).value.trim();return x===''?NaN:Number(x)};
    const first=v('evFirst'), reserve=v('evReserve'), charged=v('evCharged');
    if(!valid(first,reserve,charged)){msg('Valeurs invalides : réserve d’au moins 5 km, inférieure aux deux autonomies.','Invalid values: reserve must be at least 5 km and below both range values.');return;}
    if(R.total<=(first-reserve)*1000){msg('Aucun arrêt théoriquement nécessaire avec cette autonomie et cette réserve.','No stop is theoretically needed at this range and reserve.');return;}
    if(typeof X.evNearby!=='function'){msg('Service de bornes non disponible. Aucun plan fiable ne peut être proposé.','Charging data unavailable. No reliable plan can be suggested.');return;}
    // Bound requests and route size. Never present partial coverage as a complete plan.
    if(R.total>750000){msg('Trajet trop long pour ce calcul : planifie en plusieurs étapes de 750 km au maximum.','Route is too long: plan in segments of no more than 750 km.');return;}
    button.disabled=true;msg('Recherche des bornes le long du trajet…','Finding chargers along the route…');
    try {
      const unique=new Map(); let failed=0;
      const count=Math.max(1,Math.ceil(R.total/30000));
      // Batches of four at most, bounded 25 searches.
      for(let i=0;i<count;i+=4){
        const batch=Array.from({length:Math.min(4,count-i)},(_,k)=>at(R,R.total*(i+k+.5)/count));
        const sets=await Promise.all(batch.map(p=>X.evNearby(p,20000,20).catch(()=>{failed++;return []})));
        if(!fresh()) return;
        for(const xs of sets)for(const p of xs){
          if(!pointOK(p))continue;
          const id=p.id||p.lat.toFixed(5)+','+p.lon.toFixed(5);if(unique.has(id))continue;
          const q=locate(R,p);
          if(!q||q.near>4500||q.along<1000||q.along>R.total-500)continue;
          unique.set(id,{...p,...q,id,inbound:2*q.near+2000,outbound:2*q.near+2000,checked:false});
        }
      }
      if(!fresh())return;
      const candidates=[...unique.values()];let path=null, checks=0;
      // Initial estimates only guide candidate selection. All final legs require checked road detours.
      while(fresh()){
        path=solve(R.total,candidates,first,reserve,charged);
        if(!path||path.every(p=>p.checked))break;
        if(checks>=12){path=null;break}
        const p=path.find(s=>!s.checked);checks++;
        try{Object.assign(p,await verifyDetour(p))}catch(err){const i=candidates.indexOf(p);if(i>=0)candidates.splice(i,1)}
      }
      if(!fresh())return;
      if(!path || !path.every(p=>p.checked)){
        msg('Aucun plan complet n’a pu être vérifié avec cette réserve. Augmente l’autonomie ou prépare le trajet en plusieurs étapes.','No complete plan could be verified with this reserve. Increase the range or plan in shorter segments.');return;
      }
      const availability=await Promise.all(path.map(p=>p.avId && typeof X.evAvail==='function' ? X.evAvail(p.avId).catch(()=>null):null));
      if(!fresh())return;
      let prev=0,back=0;
      result.innerHTML='<h3>'+e('Arrêts proposés','Suggested stops')+'</h3>'+path.map((p,i)=>{
        const km=back+p.along-prev+p.inbound;prev=p.along;back=p.outbound;
        const st=availability[i],status=st&&st.tot?esc(st.av+'/'+st.tot)+' '+e('libres à la consultation','available when checked'):e('Disponibilité inconnue','Availability unknown');
        const plugs=(Array.isArray(p.connectors)?p.connectors:[]).map(c=>c.connectorType||c.type).filter(Boolean).slice(0,5).join(', ');
        return '<div class="card"><div class="grow"><b>'+esc((i+1)+'. '+(p.name||tr('Borne','Charger')))+'</b><div class="sub">'+esc(p.addr||'')+'<br>'+e('Étape','Leg')+' : '+esc(fmtDist(km))+' · '+e('détour aller/retour','round-trip detour')+' : '+esc(fmtDist(p.inbound+p.outbound))+'<br>'+status+(plugs?'<br>'+esc(plugs):'')+'</div></div></div>';
      }).join('')+'<div class="card"><div class="grow"><b>'+e('Destination','Destination')+'</b><div class="sub">'+e('Dernière étape','Final leg')+' : '+esc(fmtDist(back+R.total-prev))+'</div></div></div><p class="muted small">'+e('Détours calculés via le service routier, avec marge. Reprends le plan après chaque recharge.','Detours calculated by the routing service with a margin. Recheck the plan after each charge.')+(failed?'<br>'+e('Certaines recherches de bornes n’ont pas répondu.','Some charger searches failed.'):'')+'</p>';
    }catch(err){if(fresh())msg('Calcul indisponible pour le moment. Réessaie plus tard.','Calculation unavailable. Try again later.')}
    finally{if(fresh())button.disabled=false;else if(generation===token && S.sheetView==='evplanner' && result.isConnected && run===current){msg('Le trajet ou ta position a changé. Recalcule le plan à l’arrêt.','The route or your position changed. Recalculate the plan while parked.');button.disabled=false;button.onclick=Z.ev;}}
  };
};
// Pure functions exported only for the isolated test harness, not for application navigation.
if (typeof module==='object' && module.exports) module.exports={valid,solve,locate,at,routeRemaining,words,langs,tr};
})();
