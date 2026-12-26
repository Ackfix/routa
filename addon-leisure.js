/* ROUTACK — boucles routées et découverte personnelle. Aucun envoi du carnet. */
(function () {
  'use strict';
  const A = window.ROUTA;
  if (!A) return;
  const Z = window.ROUTA_ADDONS || (window.ROUTA_ADDONS = Object.create(null));
  const { S, CFG, esc, store, openSheet, closeSheet, dist, fmtDist, fmtDur } = A;
  const LANGS = ["en","tr","de","it","pt","es","sq","sr"];
  const COPY = {
    "Point intermédiaire":["Waypoint", "Ara nokta", "Zwischenziel", "Tappa intermedia", "Ponto intermédio", "Punto intermedio", "Pikë ndërmjetëse", "Međutačka"],
    "Arrête d’abord la navigation en cours.":["Stop the current navigation first.", "Önce mevcut navigasyonu durdur.", "Beende zuerst die laufende Navigation.", "Interrompi prima la navigazione in corso.", "Primeiro termina a navegação atual.", "Detén primero la navegación en curso.", "Ndalo fillimisht navigimin aktual.", "Prvo zaustavi trenutnu navigaciju."],
    "Cette boucle utilise le profil voiture.":["This loop uses the car profile.", "Bu tur otomobil profilini kullanır.", "Diese Rundfahrt nutzt das Pkw-Profil.", "Questo giro usa il profilo auto.", "Este percurso utiliza o perfil automóvel.", "Este circuito usa el perfil de coche.", "Ky qark përdor profilin e makinës.", "Ova kružna ruta koristi profil automobila."],
    "Balade en voiture":["Scenic drive", "Arabayla gezi", "Rundfahrt", "Giro in auto", "Passeio de carro", "Paseo en coche", "Shëtitje me makinë", "Vožnja automobilom"],
    "Choisis une durée et une direction. La boucle emprunte des routes connues et revient au départ.":["Choose a duration and direction. The loop follows known roads and returns to the start.", "Süre ve yön seç. Tur bilinen yolları izler ve başlangıca döner.", "Wähle Dauer und Richtung. Die Runde folgt bekannten Straßen und führt zum Start zurück.", "Scegli durata e direzione. Il giro segue strade note e torna al punto di partenza.", "Escolhe uma duração e direção. O circuito segue estradas conhecidas e regressa ao início.", "Elige duración y dirección. El circuito sigue carreteras conocidas y vuelve al inicio.", "Zgjidh kohëzgjatjen dhe drejtimin. Qarku ndjek rrugë të njohura dhe kthehet në nisje.", "Izaberi trajanje i smer. Ruta prati poznate puteve i vraća se na početak."],
    "Durée souhaitée":["Preferred duration", "İstenen süre", "Gewünschte Dauer", "Durata desiderata", "Duração pretendida", "Duración deseada", "Kohëzgjatja e dëshiruar", "Željeno trajanje"],
    "Direction":["Direction", "Yön", "Richtung", "Direzione", "Direção", "Dirección", "Drejtimi", "Smer"],
    "Au hasard":["Random", "Rastgele", "Zufällig", "Casuale", "Aleatória", "Al azar", "Rastësisht", "Nasumično"],
    "Nord":["North", "Kuzey", "Nord", "Nord", "Norte", "Norte", "Veri", "Sever"],
    "Est":["East", "Doğu", "Ost", "Est", "Este", "Este", "Lindje", "Istok"],
    "Sud":["South", "Güney", "Süd", "Sud", "Sul", "Sur", "Jug", "Jug"],
    "Ouest":["West", "Batı", "West", "Ovest", "Oeste", "Oeste", "Perëndim", "Zapad"],
    "Calculer la balade":["Calculate the drive", "Turu hesapla", "Rundfahrt berechnen", "Calcola il giro", "Calcular passeio", "Calcular paseo", "Llogarit shëtitjen", "Izračunaj vožnju"],
    "Estimations sans trafic en temps réel. Le caractère panoramique, les péages, les restrictions locales et l’accès aux spots ne sont pas garantis. Vérifie avant de partir.":["Estimates exclude live traffic. Scenic quality, tolls, local restrictions and access to spots are not guaranteed. Check before leaving.", "Tahminler canlı trafiği içermez. Manzara, geçiş ücretleri, yerel kısıtlamalar ve noktalara erişim garanti edilmez. Yola çıkmadan kontrol et.", "Schätzungen ohne Echtzeitverkehr. Landschaftsqualität, Maut, örtliche Beschränkungen und Zugang zu Orten sind nicht garantiert. Prüfe dies vor der Abfahrt.", "Stime senza traffico in tempo reale. Panorama, pedaggi, restrizioni locali e accesso ai luoghi non sono garantiti. Verifica prima di partire.", "Estimativas sem trânsito em tempo real. A paisagem, portagens, restrições locais e acesso aos locais não são garantidos. Verifica antes de partir.", "Estimaciones sin tráfico en tiempo real. Las vistas, los peajes, las restricciones locales y el acceso a los lugares no están garantizados. Compruébalo antes de salir.", "Vlerësime pa trafik në kohë reale. Pamjet, tarifat, kufizimet lokale dhe qasja te vendet nuk garantohen. Kontrollo para nisjes.", "Procene bez saobraćaja u stvarnom vremenu. Panorame, putarine, lokalna ograničenja i pristup mestima nisu garantovani. Proveri pre polaska."],
    "Position GPS indisponible ou imprécise. Réessaie.":["GPS position unavailable or inaccurate. Try again.", "GPS konumu yok veya yeterince hassas değil. Tekrar dene.", "GPS-Position fehlt oder ist ungenau. Versuche es erneut.", "Posizione GPS non disponibile o imprecisa. Riprova.", "Posição GPS indisponível ou imprecisa. Tenta novamente.", "Posición GPS no disponible o imprecisa. Inténtalo de nuevo.", "Pozicioni GPS mungon ose është i pasaktë. Provo përsëri.", "GPS položaj nije dostupan ili je neprecizan. Pokušaj ponovo."],
    "Calcul en cours…":["Calculating…", "Hesaplanıyor…", "Berechnung läuft…", "Calcolo in corso…", "A calcular…", "Calculando…", "Duke llogaritur…", "Izračunavanje…"],
    "Départ et arrivée au même endroit.":["Start and finish at the same place.", "Başlangıç ve bitiş aynı yerde.", "Start und Ziel am selben Ort.", "Partenza e arrivo nello stesso luogo.", "Partida e chegada no mesmo local.", "Salida y llegada en el mismo lugar.", "Nisja dhe mbërritja në të njëjtin vend.", "Polazak i dolazak na istom mestu."],
    "Départ":["Start", "Başlangıç", "Start", "Partenza", "Partida", "Salida", "Nisja", "Polazak"],
    "Retour au départ":["Return to start", "Başlangıca dönüş", "Zurück zum Start", "Ritorno alla partenza", "Regresso à partida", "Volver al inicio", "Kthim në nisje", "Povratak na početak"],
    "Durée estimée par le moteur de navigation.":["Estimated duration from the routing engine.", "Navigasyon motorunun tahmini süresi.", "Vom Routendienst geschätzte Dauer.", "Durata stimata dal motore di navigazione.", "Duração estimada pelo motor de navegação.", "Duración estimada por el motor de navegación.", "Kohëzgjatja e vlerësuar nga sistemi i navigimit.", "Trajanje koje procenjuje navigacioni sistem."],
    "Afficher l’itinéraire":["Show route", "Rotayı göster", "Route anzeigen", "Mostra percorso", "Mostrar percurso", "Mostrar ruta", "Shfaq itinerarin", "Prikaži rutu"],
    "Le point de départ a changé. Recalcule la balade.":["The starting point changed. Recalculate the drive.", "Başlangıç noktası değişti. Turu yeniden hesapla.", "Der Startpunkt hat sich geändert. Berechne die Rundfahrt neu.", "Il punto di partenza è cambiato. Ricalcola il giro.", "O ponto de partida mudou. Recalcula o passeio.", "El punto de partida ha cambiado. Recalcula el paseo.", "Pika e nisjes ka ndryshuar. Rillogarit shëtitjen.", "Početna tačka se promenila. Ponovo izračunaj vožnju."],
    "Aperçu indisponible.":["Preview unavailable.", "Önizleme kullanılamıyor.", "Vorschau nicht verfügbar.", "Anteprima non disponibile.", "Pré-visualização indisponível.", "Vista previa no disponible.", "Parapamja nuk është e disponueshme.", "Pregled nije dostupan."],
    "Balade · retour au départ":["Drive · return to start", "Gezi · başlangıca dönüş", "Rundfahrt · zurück zum Start", "Giro · ritorno alla partenza", "Passeio · regresso à partida", "Paseo · vuelta al inicio", "Shëtitje · kthim në nisje", "Vožnja · povratak na početak"],
    "Impossible de calculer cette boucle. Essaie une autre direction ou durée.":["Could not calculate this loop. Try a different direction or duration.", "Bu tur hesaplanamadı. Başka bir yön veya süre dene.", "Diese Runde konnte nicht berechnet werden. Wähle eine andere Richtung oder Dauer.", "Impossibile calcolare il giro. Prova un'altra direzione o durata.", "Não foi possível calcular o circuito. Tenta outra direção ou duração.", "No se pudo calcular este circuito. Prueba otra dirección o duración.", "Qarku nuk mund të llogaritet. Provo drejtim ose kohëzgjatje tjetër.", "Nije moguće izračunati kružnu rutu. Pokušaj drugi smer ili trajanje."],
    "Aucun trajet enregistré à afficher.":["No recorded trips to show.", "Gösterilecek kayıtlı yolculuk yok.", "Keine aufgezeichneten Fahrten zum Anzeigen.", "Nessun viaggio registrato da mostrare.", "Sem trajetos registados para mostrar.", "No hay trayectos registrados que mostrar.", "Nuk ka udhëtime të regjistruara për të shfaqur.", "Nema zabeleženih vožnji za prikaz."],
    "Traces GPS personnelles. Les autres routes ne sont pas évaluées.":["Personal GPS tracks. Other roads are not assessed.", "Kişisel GPS izleri. Diğer yollar değerlendirilmez.", "Persönliche GPS-Spuren. Andere Straßen werden nicht bewertet.", "Tracce GPS personali. Le altre strade non sono valutate.", "Traços GPS pessoais. As outras estradas não são avaliadas.", "Trazas GPS personales. No se evalúan otras carreteras.", "Gjurmë personale GPS. Rrugët e tjera nuk vlerësohen.", "Lični GPS tragovi. Ostali putevi se ne procenjuju."],
    "Carte indisponible.":["Map unavailable.", "Harita kullanılamıyor.", "Karte nicht verfügbar.", "Mappa non disponibile.", "Mapa indisponível.", "Mapa no disponible.", "Harta nuk është e disponueshme.", "Mapa nije dostupna."],
    "Mes routes à découvrir":["My road discoveries", "Keşfedilecek yollarım", "Meine Straßenentdeckungen", "Le mie strade da scoprire", "As minhas estradas a descobrir", "Mis rutas por descubrir", "Rrugët e mia për të zbuluar", "Moji putevi za otkrivanje"],
    "Ta carte privée se construit à partir des positions GPS observées dans ROUTACK, au premier plan. Les traces sont approximatives et ne sont jamais envoyées par ce carnet.":["Your private map uses GPS positions observed while ROUTACK is in the foreground. Tracks are approximate and this log never sends them.", "Özel haritan ROUTACK ön plandayken gözlemlenen GPS konumlarından oluşur. İzler yaklaşık olup bu günlük tarafından asla gönderilmez.", "Deine private Karte basiert auf GPS-Positionen, die ROUTACK im Vordergrund erfasst. Spuren sind ungefähr und werden von diesem Logbuch nie übertragen.", "La tua mappa privata usa le posizioni GPS osservate quando ROUTACK è in primo piano. Le tracce sono approssimative e questo diario non le invia mai.", "O teu mapa privado usa as posições GPS observadas enquanto o ROUTACK está em primeiro plano. Os traços são aproximados e nunca enviados por este registo.", "Tu mapa privado usa las posiciones GPS observadas mientras ROUTACK está en primer plano. Las trazas son aproximadas y este registro nunca las envía.", "Harta jote private përdor pozicionet GPS të vëzhguara kur ROUTACK është në plan të parë. Gjurmët janë të përafërta dhe ky regjistër nuk i dërgon kurrë.", "Tvoja privatna mapa koristi GPS položaje zabeležene dok je ROUTACK u prvom planu. Tragovi su približni i ovaj dnevnik ih nikada ne šalje."],
    "Enregistrer mes nouvelles traces GPS":["Record my new GPS tracks", "Yeni GPS izlerimi kaydet", "Meine neuen GPS-Spuren aufzeichnen", "Registra le mie nuove tracce GPS", "Registar os meus novos traços GPS", "Registrar mis nuevas trazas GPS", "Regjistro gjurmët e mia të reja GPS", "Beleži moje nove GPS tragove"],
    "Distance GPS enregistrée (non dédupliquée)":["Recorded GPS distance (includes repeated sections)", "Kaydedilen GPS mesafesi (tekrarlar dahil)", "Aufgezeichnete GPS-Distanz (inklusive Wiederholungen)", "Distanza GPS registrata (include ripetizioni)", "Distância GPS registada (inclui repetições)", "Distancia GPS registrada (incluye repeticiones)", "Distanca e regjistruar GPS (përfshin përsëritjet)", "Zabeležena GPS udaljenost (uključuje ponavljanja)"],
    "Les traces bleues montrent uniquement tes déplacements observés. Une route non colorée n’est pas nécessairement inexplorée. Aucun enregistrement avant activation.":["Blue tracks show only observed trips. An uncoloured road is not necessarily unexplored. Nothing is recorded before activation.", "Mavi izler yalnızca gözlemlenen yolculuklarını gösterir. Renksiz yol mutlaka keşfedilmemiş değildir. Etkinleştirmeden önce kayıt yapılmaz.", "Blaue Spuren zeigen nur erfasste Fahrten. Eine ungefärbte Straße ist nicht zwingend unerforscht. Vor der Aktivierung wird nichts aufgezeichnet.", "Le tracce blu mostrano solo gli spostamenti osservati. Una strada non colorata non è necessariamente inesplorata. Nessuna registrazione prima dell'attivazione.", "Os traços azuis mostram apenas deslocações observadas. Uma estrada sem cor não é necessariamente inexplorada. Nada é registado antes da ativação.", "Las trazas azules muestran solo los desplazamientos observados. Una carretera sin color no está necesariamente sin explorar. No se registra nada antes de activar.", "Gjurmët blu tregojnë vetëm lëvizjet e vëzhguara. Një rrugë pa ngjyrë nuk është domosdoshmërisht e pazbuluar. Asgjë nuk regjistrohet para aktivizimit.", "Plavi tragovi prikazuju samo zabeležena kretanja. Put bez boje nije nužno neistražen. Ništa se ne beleži pre aktiviranja."],
    "Afficher mes traces sur la carte":["Show my tracks on the map", "İzlerimi haritada göster", "Meine Spuren auf der Karte anzeigen", "Mostra le mie tracce sulla mappa", "Mostrar os meus traços no mapa", "Mostrar mis trazas en el mapa", "Shfaq gjurmët e mia në hartë", "Prikaži moje tragove na mapi"],
    "Masquer mes traces":["Hide my tracks", "İzlerimi gizle", "Meine Spuren ausblenden", "Nascondi le mie tracce", "Ocultar os meus traços", "Ocultar mis trazas", "Fshih gjurmët e mia", "Sakrij moje tragove"],
    "Effacer mes traces":["Delete my tracks", "İzlerimi sil", "Meine Spuren löschen", "Cancella le mie tracce", "Eliminar os meus traços", "Borrar mis trazas", "Fshi gjurmët e mia", "Obriši moje tragove"],
    "Toucher encore pour effacer définitivement":["Tap again to permanently delete", "Kalıcı silmek için tekrar dokun", "Zum endgültigen Löschen erneut tippen", "Tocca ancora per eliminare definitivamente", "Toca novamente para eliminar definitivamente", "Toca de nuevo para borrar definitivamente", "Prek përsëri për fshirje të përhershme", "Dodirni ponovo za trajno brisanje"]
  };
  const T = (s) => { const i=A.I18N||window.ROUTA_I18N||{}, n=LANGS.indexOf(i.lang); return (n>=0 && Object.prototype.hasOwnProperty.call(COPY,s) && COPY[s][n]) || (i.t ? i.t(s) : s); };
  const key = 'routa.discovery.v1', srcId = 'routa-discovery-tracks', layerId = 'routa-discovery-lines';
  const durations = [30, 60, 120], valid = p => p && Number.isFinite(p.lat) && Math.abs(p.lat) <= 85 && Number.isFinite(p.lon) && Math.abs(p.lon) <= 180;
  const now = () => Date.now(), pos = () => valid(S.pos) && (S.acc == null || S.acc <= 100) ? { lat: S.pos.lat, lon: S.pos.lon } : null;
  const coord = p => [p.lon, p.lat];
  function offset(p, bearing, metres) {
    const b = bearing * Math.PI / 180, lat = p.lat * Math.PI / 180, lon = p.lon * Math.PI / 180, d = metres / 6371000;
    const lat2 = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(b));
    const lon2 = lon + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(lat2));
    return { lat: lat2 * 180 / Math.PI, lon: ((lon2 * 180 / Math.PI + 540) % 360) - 180 };
  }
  function loopPoints(p, min, dir, scaled, spots) {
    if (!valid(p) || !durations.includes(min) || !Number.isFinite(dir)) throw new Error('invalid circuit');
    // 45 km/h is only a rough target for choosing intermediate points; final time comes from road routing.
    const radius = Math.max(2000, Math.min(37000, min / 60 * 45000 / 4.2 * (scaled || 1)));
    const mids = [offset(p, dir - 35, radius), offset(p, dir + 35, radius)];
    // Prefer a named existing community spot close to a waypoint. Never assume access or scenic quality.
    const pool = Array.isArray(spots) ? spots.filter(s => valid(s) && s.name && /view|panorama|spot|col|tourism|route/i.test(String(s.category || '')) && !/danger/i.test(s.category)) : [];
    const places = mids.map((target, idx) => {
      const candidates = pool.filter(s => dist(s, target) < radius * 0.22 && dist(p, s) > radius * 0.45).sort((a, b) => dist(a, target) - dist(b, target));
      const hit = candidates[0];
      return hit ? {lat:hit.lat, lon:hit.lon, name:String(hit.name).slice(0,100)} : {...target, name:T('Point intermédiaire') + ' ' + (idx+1)};
    });
    if (dist(places[0], places[1]) < radius * 0.45) return mids.map((target, idx) => ({...target,name:T('Point intermédiaire')+' '+(idx+1)}));
    return places;
  }
  function routeFromOsrm(j, origin, vias) {
    if (!j || j.code !== 'Ok') throw new Error('no route');
    const r = j.routes && j.routes[0], requested = [origin, ...vias, origin], w = j.waypoints;
    if (!r || !Array.isArray(w) || w.length !== requested.length || !Array.isArray(r.legs) || r.legs.length !== requested.length - 1 || !Number.isFinite(r.duration) || r.duration <= 0) throw new Error('invalid route');
    const asPoint = a => Array.isArray(a) && a.length >= 2 ? {lon:a[0],lat:a[1]} : null;
    w.forEach((x,i) => {const p = asPoint(x.location); if (!valid(p) || dist(p,requested[i]) > (i===0 || i===w.length-1 ? 180 : 700)) throw new Error('far from point');});
    const coords = (r.geometry && Array.isArray(r.geometry.coordinates) ? r.geometry.coordinates.map(asPoint) : []);
    if (coords.length < 4 || coords.some(p => !valid(p)) || dist(coords[0],coords[coords.length-1]) > 200 || dist(coords[0],origin)>180) throw new Error('invalid geometry');
    const cum = [0];
    for (let i=1;i<coords.length;i++) cum.push(cum[i-1]+dist(coords[i-1],coords[i]));
    const total = cum[cum.length-1];
    if (!Number.isFinite(total) || total < 1000) throw new Error('too short');
    const steps = [], legEnds = [];
    r.legs.forEach((leg,i) => {
      if (!Array.isArray(leg.steps) || !leg.steps.length) throw new Error('no instructions');
      leg.steps.forEach((s, k) => {
        if (!s.maneuver || !Number.isFinite(s.distance) || s.distance < 0) throw new Error('bad instruction');
        // Intermediate arrival/departure must not announce final arrival prematurely.
        const m = {...s.maneuver}, n={...s,maneuver:m};
        if ((i<r.legs.length-1 && m.type==='arrive') || (i>0 && m.type==='depart')) { m.type='continue'; m.modifier=m.modifier||'straight'; }
        if (/roundabout|rotary/.test(m.type) && Number.isFinite(m.bearing_before) && Number.isFinite(m.bearing_after)) m.angle=((m.bearing_after-m.bearing_before+540)%360)-180;
        steps.push(n);
      });
      legEnds.push(steps.length-1);
    });
    const sum = steps.reduce((n,s)=>n+s.distance,0);
    if (!Number.isFinite(sum) || sum <= 0) throw new Error('bad distance');
    let acc = 0;
    const stepEnds = steps.map(s => (acc += s.distance * total / sum));
    return {coords,cum,total,duration:r.duration,steps,stepEnds,mode:'car',engine:'osrm',balade:{origin:{...origin},vias:vias.map(p=>({...p})),viaAlong:legEnds.slice(0,-1).map(i=>stepEnds[i])}};
  }
  async function getCircuit(origin, min, dir, signal) {
    if (!CFG || !CFG.routingUrl) throw new Error('service unavailable');
    let best=null, scale=1;
    const spots=S.spots instanceof Map ? [...S.spots.values()] : [];
    // Bound API usage to two calls per explicit click.
    for (let i=0;i<2;i++) {
      const vias=loopPoints(origin,min,dir,scale,spots);
      const qs=[origin,...vias,origin].map(p=>p.lon.toFixed(6)+','+p.lat.toFixed(6)).join(';');
      try {
        const r=await fetch(CFG.routingUrl.replace(/\/$/,'')+'/route/v1/driving/'+qs+'?overview=full&geometries=geojson&steps=true&alternatives=false', {signal});
        if (!r.ok) throw new Error('routing failure');
        const R=routeFromOsrm(await r.json(),origin,vias);
        if (!best || Math.abs(R.duration-min*60)<Math.abs(best.duration-min*60)) best=R;
        if (Math.abs(R.duration-min*60)<=min*60*0.18) break;
        scale=Math.max(0.45,Math.min(1.65,min*60/R.duration));
      } catch(e) { if (signal.aborted) throw e; if (i===0) {dir+=80; continue;} if(!best) throw e; }
    }
    if (!best) throw new Error('no circuit');
    return best;
  }
  let request=0, pending=null;
  function openBalade() {
    if (S.nav) { A.toast(T('Arrête d’abord la navigation en cours.')); return; }
    // The OSRM driving profile is for ordinary cars only; no heavy-vehicle routing claims.
    if (A.veh && (A.veh().heavy || A.veh().two || A.veh().cyclo)) { A.toast(T('Cette boucle utilise le profil voiture.')); return; }
    if (pending) pending.abort();
    const id=++request, view='leisure-balade', title=T('Balade en voiture');
    const body=openSheet(title,'<p class="muted small">'+esc(T('Choisis une durée et une direction. La boucle emprunte des routes connues et revient au départ.'))+'</p>'+
      '<label class="field"><span>'+esc(T('Durée souhaitée'))+'</span><select id="lbDuration">'+durations.map(m=>'<option value="'+m+'">'+esc(fmtDur(m*60))+'</option>').join('')+'</select></label>'+
      '<label class="field"><span>'+esc(T('Direction'))+'</span><select id="lbDir">'+[['?','Au hasard'],['0','Nord'],['90','Est'],['180','Sud'],['270','Ouest']].map(([k,v])=>'<option value="'+k+'">'+esc(T(v))+'</option>').join('')+'</select></label>'+
      '<button class="btn primary block" id="lbGo">'+esc(T('Calculer la balade'))+'</button><div id="lbResult" aria-live="polite"></div><p class="muted small">'+esc(T('Estimations sans trafic en temps réel. Le caractère panoramique, les péages, les restrictions locales et l’accès aux spots ne sont pas garantis. Vérifie avant de partir.'))+'</p>',view);
    const out=body.querySelector('#lbResult'), btn=body.querySelector('#lbGo');
    btn.onclick=async () => {
      const p=pos(); if (!p) {out.textContent=T('Position GPS indisponible ou imprécise. Réessaie.'); return;}
      if (S.nav || S.sheetView!==view || id!==request) return;
      if (pending) pending.abort();
      const controller=new AbortController(); pending=controller; const tm=setTimeout(()=>controller.abort(),17000);
      const m=+body.querySelector('#lbDuration').value, d=body.querySelector('#lbDir').value, dir=d==='?'?Math.random()*360:+d;
      btn.disabled=true; out.textContent=T('Calcul en cours…');
      try {
        const R=await getCircuit(p,m,dir,controller.signal);
        if(S.sheetView!==view || id!==request || S.nav || pending!==controller) return;
        out.innerHTML='<div class="card"><div class="grow"><b>'+esc(fmtDur(R.duration)+' · '+fmtDist(R.total))+'</b><div class="sub">'+esc(T('Départ et arrivée au même endroit.'))+'</div></div></div>'+
          '<div class="planline">'+[T('Départ'),...R.balade.vias.map(s=>s.name),T('Retour au départ')].map(n=>'<div class="plstop"><i></i><span>'+esc(n)+'</span></div>').join('')+'</div>'+
          '<p class="muted small">'+esc(T('Durée estimée par le moteur de navigation.'))+'</p><button id="lbPreview" class="btn block">'+esc(T('Afficher l’itinéraire'))+'</button>';
        out.querySelector('#lbPreview').onclick=()=>{
          if (S.nav || id!==request || S.sheetView!==view) return;
          const current=pos();
          if (!current || dist(current,p)>150) {out.textContent=T('Le point de départ a changé. Recalcule la balade.');return;}
          if(typeof A.addonPreviewRoute!=='function') {out.textContent=T('Aperçu indisponible.');return;}
          A.addonPreviewRoute(R,{...p,name:T('Balade · retour au départ')});
        };
      } catch(e) {if(S.sheetView===view && id===request && pending===controller) out.textContent=T('Impossible de calculer cette boucle. Essaie une autre direction ou durée.');}
      finally {clearTimeout(tm); if(pending===controller) pending=null; if(id===request)btn.disabled=false;}
    };
  }
  const MAX_TRACKS=80, MAX_POINTS=4000, GAP=120000;
  let shown=false, lastPoint=null, lastAt=0;
  function read() {
    const r=store.get(key,{enabled:false,tracks:[]});
    return {enabled:!!(r&&r.enabled),tracks:Array.isArray(r&&r.tracks)?r.tracks.filter(t=>t&&Array.isArray(t.points)):[]};
  }
  function recordPosition(state,p,time,previous,prevAt) {
    if(!state.enabled || !valid(p) || !Number.isFinite(time)) return false;
    const elapsed=time-prevAt, jump=previous?dist(previous,p):0;
    if(previous && elapsed<GAP && jump<35) return false;
    let t=state.tracks[state.tracks.length-1];
    if(!t || !previous || elapsed>GAP || jump>1500 || elapsed<0) {t={at:time,points:[]};state.tracks.push(t);}
    t.points.push(coord(p));
    state.tracks=state.tracks.slice(-MAX_TRACKS);
    let count=state.tracks.reduce((n,t)=>n+t.points.length,0);
    while(count>MAX_POINTS&&state.tracks.length>1)count-=state.tracks.shift().points.length;
    if(count>MAX_POINTS)state.tracks[0].points=state.tracks[0].points.slice(-MAX_POINTS);
    return true;
  }
  function features(state) {
    return {type:'FeatureCollection',features:state.tracks.filter(t=>t.points.length>=2&&t.points.every(c=>Array.isArray(c)&&valid({lon:c[0],lat:c[1]}))).map(t=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:t.points}}))};
  }
  function hideMap() {
    try {if(A.map.getLayer(layerId))A.map.removeLayer(layerId); if(A.map.getSource(srcId))A.map.removeSource(srcId);}catch(e){/* map reload */}
    shown=false;
  }
  function showMap() {
    if (S.nav) {A.toast(T('Arrête d’abord la navigation en cours.'));return;}
    const f=features(read());
    if(!f.features.length){A.toast(T('Aucun trajet enregistré à afficher.'));return;}
    try {
      hideMap(); A.map.addSource(srcId,{type:'geojson',data:f});
      const color=getComputedStyle(document.documentElement).getPropertyValue('--info').trim()||'#4DA3FF';
      A.map.addLayer({id:layerId,type:'line',source:srcId,layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':color,'line-width':4,'line-opacity':0.85}});
      const b=new window.maplibregl.LngLatBounds();
      f.features.forEach(x=>x.geometry.coordinates.forEach(c=>b.extend(c)));
      if(typeof A.addonStopFollow==='function')A.addonStopFollow();
      A.map.fitBounds(b,{padding:80,maxZoom:15,duration:500});
      shown=true; closeSheet(); A.toast(T('Traces GPS personnelles. Les autres routes ne sont pas évaluées.'));
    }catch(e){hideMap();A.toast(T('Carte indisponible.'));}
  }
  const refresh=()=>{
    if(document.hidden){lastPoint=null;lastAt=0;return;}
    if(shown&&S.nav)hideMap();
    const s=read(); if(!s.enabled){lastPoint=null;lastAt=0;return;}
    const p=pos(); if(!p)return;
    const at=now();
    if(recordPosition(s,p,at,lastPoint,lastAt)) {store.set(key,s); lastPoint=p;lastAt=at; if(shown){try{const source=A.map.getSource(srcId);if(source)source.setData(features(s));else shown=false;}catch(e){hideMap();}}}
  };
  setInterval(refresh,15000);
  function openDiscovery() {
    const s=read(), fc=features(s), total=fc.features.reduce((n,f)=>n+f.geometry.coordinates.reduce((d,c,i,a)=>i?d+dist({lon:a[i-1][0],lat:a[i-1][1]},{lon:c[0],lat:c[1]}):d,0),0);
    const body=openSheet(T('Mes routes à découvrir'),'<p class="muted small">'+esc(T('Ta carte privée se construit à partir des positions GPS observées dans ROUTACK, au premier plan. Les traces sont approximatives et ne sont jamais envoyées par ce carnet.'))+'</p>'+
      '<label class="switch"><span>'+esc(T('Enregistrer mes nouvelles traces GPS'))+'</span><input type="checkbox" id="ldEnabled" '+(s.enabled?'checked':'')+'></label>'+
      '<div class="card"><div class="grow"><b>'+esc(fmtDist(total))+'</b><div class="sub">'+esc(T('Distance GPS enregistrée (non dédupliquée)'))+'</div></div></div><p class="muted small">'+esc(T('Les traces bleues montrent uniquement tes déplacements observés. Une route non colorée n’est pas nécessairement inexplorée. Aucun enregistrement avant activation.'))+'</p>'+
      '<button class="btn block" id="ldMap" '+(!fc.features.length||S.nav?'disabled':'')+'>'+esc(T('Afficher mes traces sur la carte'))+'</button>'+
      (shown?'<button class="btn soft block" id="ldHide">'+esc(T('Masquer mes traces'))+'</button>':'')+
      '<button class="btn ghost block" id="ldClear" '+(!s.tracks.length?'disabled':'')+'>'+esc(T('Effacer mes traces'))+'</button>', 'leisure-discovery');
    body.querySelector('#ldEnabled').onchange=e=>{const d=read();d.enabled=e.target.checked;store.set(key,d); lastAt=0;lastPoint=null; if(d.enabled)refresh();};
    body.querySelector('#ldMap').onclick=showMap;
    const h=body.querySelector('#ldHide');if(h)h.onclick=()=>{hideMap();openDiscovery();};
    let armed=false;const c=body.querySelector('#ldClear');
    c.onclick=()=>{if(!armed){armed=true;c.textContent=T('Toucher encore pour effacer définitivement');return;} const a=read();a.tracks=[];store.set(key,a);lastAt=0;lastPoint=null;hideMap();openDiscovery();};
  }
  Z.balade=openBalade; Z.discoverroads=openDiscovery;
  // Public testable pure functions; no extra menu items.
  Z.leisure={loopPoints,routeFromOsrm,recordPosition,features,T,COPY};
})();
