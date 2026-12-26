/* ROUTACK – itinéraires téléchargés : données privées, aucune requête de recalcul. */
(function(root){
  'use strict';
  const KEY='routa.offlineGuides.v1', MAX_ROUTES=10, MAX_BYTES=1000000, MAX_POINTS=20000, MAX_STEPS=1500;
  const MODES=['car','bike','ebike','walk'];
  const MAX_AGE=7*86400000;
  const finite=n=>typeof n==='number'&&Number.isFinite(n);
  const text=(v,n=160)=>typeof v==='string'?v.slice(0,n):'';
  const pt=p=>!!p&&finite(p.lat)&&finite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
  const copyPt=p=>({lat:p.lat,lon:p.lon});
  function metres(a,b){const r=Math.PI/180;const dlat=(b.lat-a.lat)*r,dlon=(b.lon-a.lon)*r;const h=Math.sin(dlat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dlon/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
  function safeStep(s){
    if(!s||!s.maneuver||!text(s.maneuver.type,40)||!finite(s.distance)||s.distance<0)return null;
    const m=s.maneuver, man={type:text(m.type,40),modifier:text(m.modifier,30)};
    if(finite(m.exit)&&Number.isInteger(m.exit)&&m.exit>0&&m.exit<50)man.exit=m.exit;
    if(finite(m.angle)&&Math.abs(m.angle)<=360)man.angle=m.angle;
    if(m.uncertain===true)man.uncertain=true;
    // No route text is treated as HTML; safe display uses existing ROUTA escaping.
    return {maneuver:man,name:text(s.name),ref:text(s.ref,60),text:text(s.text,500),distance:s.distance};
  }
  function normalize(R,dest,mode,profile,at=Date.now(),id){
    if(!R||!pt(dest)||!MODES.includes(mode)||!finite(at)||at<=0||!Number.isFinite(new Date(at).getTime())||!R.coords||!Array.isArray(R.coords)||R.coords.length<2||R.coords.length>MAX_POINTS||!R.coords.every(pt))return null;
    if(!Array.isArray(R.steps)||R.steps.length<2||R.steps.length>MAX_STEPS||!Array.isArray(R.stepEnds)||R.stepEnds.length!==R.steps.length||!finite(R.total)||R.total<30||!finite(R.duration)||R.duration<=0||R.duration>172800)return null;
    if(!Array.isArray(R.cum)||R.cum.length!==R.coords.length||!R.cum.every(finite)||Math.abs(R.cum[0])>1||Math.abs(R.cum[R.cum.length-1]-R.total)>Math.max(2,R.total*.01))return null;
    if(!R.cum.every((v,i)=>v>=0&&(!i||v>=R.cum[i-1])&&(!i||Math.abs(v-R.cum[i-1]-metres(R.coords[i-1],R.coords[i]))<Math.max(2,metres(R.coords[i-1],R.coords[i])*.035))))return null;
    if(!R.stepEnds.every((v,i)=>finite(v)&&v>=0&&v<=R.total+2&&(!i||v>=R.stepEnds[i-1]))||Math.abs(R.stepEnds[R.stepEnds.length-1]-R.total)>2)return null;
    // Closed loops need separate progress handling and cannot be guided safely offline yet.
    if(R.balade||metres(R.coords[0],R.coords[R.coords.length-1])<=80||metres(R.coords[0],dest)<=80||metres(dest,R.coords[R.coords.length-1])>500)return null;
    const steps=R.steps.map(safeStep);if(steps.some(s=>!s)||steps[0].maneuver.type!=='depart'||steps[steps.length-1].maneuver.type!=='arrive')return null;
    return {id:text(id,80),savedAt:at,mode,profile:text(profile,300),dest:{...copyPt(dest),name:text(dest.name,120)||'Destination',sub:text(dest.sub)},R:{coords:R.coords.map(copyPt),cum:R.cum.slice(),total:R.total,duration:R.duration,steps,stepEnds:R.stepEnds.map(v=>Math.min(v,R.total)),mode,offlineGuide:true,offlineSavedAt:at,offlineProfile:text(profile,300)}};
  }
  function gate(entry,S,profile,now=Date.now()){
    if(!entry||!entry.R||!pt(S.pos)||!finite(S.fixAt)||now-S.fixAt>15000||now<S.fixAt||!finite(S.acc)||S.acc>30||S.acc<0)return 'gps';
    if(S.nav)return 'active';
    if(now-entry.savedAt>MAX_AGE||entry.savedAt>now)return 'expired';
    if(entry.profile!==profile)return 'vehicle';
    if(metres(S.pos,entry.R.coords[0])>80)return 'origin';
    return null;
  }
  function append(entries,entry){
    if(!entry||entries.length>=MAX_ROUTES)return null;
    const out=[entry,...entries];return JSON.stringify(out).length*2<=MAX_BYTES?out:null;
  }
  // Module-local language table, existing FR/EN remain the canonical string pair.
  const OTHER_LANGS=['tr','de','it','pt','es','sq','sr'];
  const STRINGS={
  "Save route geometry and instructions on this phone. No live traffic, closures, recalculation or guarantee of map availability. Also download the map under Offline map. Routes remain private and can be used for navigation for 7 days.": [
    "Rota çizgisini ve talimatları bu telefona kaydet. Canlı trafik, yol kapanışları veya yeniden rota hesaplama yoktur; haritanın kullanılabilirliği garanti edilmez. Haritayı da «Çevrimdışı harita» bölümünden indir. Rotalar gizli kalır ve 7 gün boyunca navigasyon için kullanılabilir.",
    "Speichere Streckenverlauf und Anweisungen auf diesem Telefon. Keine Live-Verkehrsdaten, Sperrungsmeldungen oder Neuberechnung; die Kartenverfügbarkeit ist nicht garantiert. Lade auch die Karte unter «Offline-Karte» herunter. Die Routen bleiben privat und können 7 Tage lang zur Navigation verwendet werden.",
    "Salva il tracciato e le istruzioni su questo telefono. Niente traffico in tempo reale, chiusure, ricalcolo o garanzia di disponibilità della mappa. Scarica anche la mappa in «Mappa offline». Gli itinerari restano privati e utilizzabili per la navigazione per 7 giorni.",
    "Guarda o trajeto e as instruções neste telefone. Sem trânsito em tempo real, informações sobre cortes de via, recálculo ou garantia de disponibilidade do mapa. Descarrega também o mapa em «Mapa offline». Os percursos permanecem privados e podem ser utilizados para navegação durante 7 dias.",
    "Guarda el trazado y las instrucciones en este teléfono. Sin tráfico en tiempo real, avisos de cortes, recálculo ni garantía de disponibilidad del mapa. Descarga también el mapa en «Mapa sin conexión». Las rutas son privadas y pueden utilizarse para navegar durante 7 días.",
    "Ruaj itinerarin dhe udhëzimet në këtë telefon. Pa trafik në kohë reale, njoftime për mbyllje rrugësh, rillogaritje apo garanci për disponueshmërinë e hartës. Shkarko edhe hartën te «Harta jashtë linje». Itineraret mbeten private dhe mund të përdoren për navigim për 7 ditë.",
    "Sačuvaj trasu i uputstva na ovom telefonu. Nema saobraćaja uživo, obaveštenja o zatvaranju puteva, ponovnog izračunavanja ni garancije dostupnosti mape. Preuzmi i mapu u odeljku „Mapa bez interneta“. Rute ostaju privatne i mogu se koristiti za navigaciju 7 dana."
  ],
  "Offline guidance": [
    "Çevrimdışı navigasyon",
    "Offline-Navigation",
    "Navigazione offline",
    "Navegação offline",
    "Navegación sin conexión",
    "Navigim jashtë linje",
    "Navigacija bez interneta"
  ],
  "Storage unavailable or data unreadable. No routes were deleted.": [
    "Depolama alanı kullanılamıyor veya veriler okunamıyor. Hiçbir rota silinmedi.",
    "Speicher nicht verfügbar oder Daten nicht lesbar. Es wurden keine Routen gelöscht.",
    "Archiviazione non disponibile o dati illeggibili. Nessun itinerario è stato eliminato.",
    "Armazenamento indisponível ou dados ilegíveis. Nenhum percurso foi eliminado.",
    "Almacenamiento no disponible o datos ilegibles. No se ha eliminado ninguna ruta.",
    "Ruajtja nuk është e disponueshme ose të dhënat nuk lexohen. Asnjë itinerar nuk është fshirë.",
    "Skladište nije dostupno ili su podaci nečitljivi. Nijedna ruta nije obrisana."
  ],
  "Save this route": [
    "Bu rotayı kaydet",
    "Diese Route speichern",
    "Salva questo itinerario",
    "Guardar este percurso",
    "Guardar esta ruta",
    "Ruaj këtë itinerar",
    "Sačuvaj ovu rutu"
  ],
  "Calculate a point-to-point route (not loops, heavy vehicles or public transport), then use Offline guidance in its preview.": [
    "Desteklenen bir rota hesapla (döngü, ağır vasıta ve toplu taşıma hariç), ardından ön izlemede «Çevrimdışı navigasyon» seçeneğini kullan.",
    "Berechne eine unterstützte Route (keine Rundstrecken, Schwerfahrzeuge oder öffentlichen Verkehrsmittel) und wähle in der Vorschau «Offline-Navigation».",
    "Calcola un itinerario compatibile (esclusi percorsi ad anello, mezzi pesanti e trasporto pubblico), quindi seleziona «Navigazione offline» nell’anteprima.",
    "Calcula um percurso compatível (excluindo circuitos, veículos pesados e transportes públicos) e seleciona «Navegação offline» na pré-visualização.",
    "Calcula una ruta compatible (no circular, ni para vehículos pesados o transporte público) y selecciona «Navegación sin conexión» en la vista previa.",
    "Llogarit një itinerar të mbështetur (jo itinerare rrethore, mjete të rënda ose transport publik), pastaj zgjidh «Navigim jashtë linje» në pamjen paraprake.",
    "Izračunaj podržanu rutu (ne kružne rute, niti za teška vozila ili javni prevoz), zatim u pregledu izaberi „Navigacija bez interneta“."
  ],
  "Preview": [
    "Ön izle",
    "Vorschau",
    "Anteprima",
    "Pré-visualizar",
    "Vista previa",
    "Pamje paraprake",
    "Pregled"
  ],
  "Delete": [
    "Sil",
    "Löschen",
    "Elimina",
    "Eliminar",
    "Eliminar",
    "Fshij",
    "Obriši"
  ],
  "My saved routes": [
    "Kaydedilen rotalarım",
    "Meine gespeicherten Routen",
    "I miei itinerari salvati",
    "Os meus percursos guardados",
    "Mis rutas guardadas",
    "Itineraret e mia të ruajtura",
    "Moje sačuvane rute"
  ],
  "No saved routes.": [
    "Kaydedilmiş rota yok.",
    "Keine gespeicherten Routen.",
    "Nessun itinerario salvato.",
    "Nenhum percurso guardado.",
    "No hay rutas guardadas.",
    "Nuk ka itinerare të ruajtura.",
    "Nema sačuvanih ruta."
  ],
  "Offline map": [
    "Çevrimdışı harita",
    "Offline-Karte",
    "Mappa offline",
    "Mapa offline",
    "Mapa sin conexión",
    "Harta jashtë linje",
    "Mapa bez interneta"
  ],
  "Preview expired.": [
    "Ön izleme süresi doldu.",
    "Vorschau abgelaufen.",
    "Anteprima scaduta.",
    "Pré-visualização expirada.",
    "La vista previa ha caducado.",
    "Pamja paraprake ka skaduar.",
    "Pregled je istekao."
  ],
  "Route or instructions incompatible with offline guidance.": [
    "Rota veya talimatlar çevrimdışı navigasyonla uyumlu değil.",
    "Route oder Anweisungen sind mit der Offline-Navigation nicht kompatibel.",
    "Itinerario o istruzioni non compatibili con la navigazione offline.",
    "Percurso ou instruções incompatíveis com a navegação offline.",
    "Ruta o instrucciones incompatibles con la navegación sin conexión.",
    "Itinerari ose udhëzimet nuk janë të përputhshme me navigimin jashtë linje.",
    "Ruta ili uputstva nisu kompatibilni sa navigacijom bez interneta."
  ],
  "Storage full or unavailable. Delete an old route.": [
    "Depolama alanı dolu veya kullanılamıyor. Eski bir rotayı sil.",
    "Speicher voll oder nicht verfügbar. Lösche eine alte Route.",
    "Memoria piena o non disponibile. Elimina un vecchio itinerario.",
    "Armazenamento cheio ou indisponível. Elimina um percurso antigo.",
    "Almacenamiento lleno o no disponible. Elimina una ruta antigua.",
    "Hapësira e ruajtjes është plot ose e padisponueshme. Fshij një itinerar të vjetër.",
    "Skladište je puno ili nedostupno. Obriši staru rutu."
  ],
  "Route saved.": [
    "Rota kaydedildi.",
    "Route gespeichert.",
    "Itinerario salvato.",
    "Percurso guardado.",
    "Ruta guardada.",
    "Itinerari u ruajt.",
    "Ruta je sačuvana."
  ],
  "Stop the active guidance before starting this route.": [
    "Bu rotayı başlatmadan önce mevcut navigasyonu durdur.",
    "Beende die laufende Navigation, bevor du diese Route startest.",
    "Interrompi la navigazione in corso prima di avviare questo itinerario.",
    "Termina a navegação em curso antes de iniciar este percurso.",
    "Detén la navegación activa antes de iniciar esta ruta.",
    "Ndalo navigimin në vazhdim para se të nisësh këtë itinerar.",
    "Zaustavi aktivnu navigaciju pre pokretanja ove rute."
  ],
  "Wait for a recent, precise GPS location.": [
    "Güncel ve hassas bir GPS konumu bekle.",
    "Warte auf eine aktuelle, genaue GPS-Position.",
    "Attendi una posizione GPS recente e precisa.",
    "Aguarda por uma posição GPS recente e precisa.",
    "Espera a tener una ubicación GPS reciente y precisa.",
    "Prit për një pozicion GPS të fundit dhe të saktë.",
    "Sačekaj svežu i preciznu GPS lokaciju."
  ],
  "Move near the recorded start (within 80 m).": [
    "Kaydedilen başlangıç noktasına yaklaş (en fazla 80 m).",
    "Begib dich zum gespeicherten Startpunkt (maximal 80 m entfernt).",
    "Avvicinati al punto di partenza salvato (entro 80 m).",
    "Aproxima-te do ponto de partida guardado (até 80 m).",
    "Acércate al punto de partida guardado (a 80 m como máximo).",
    "Afrohu te pika e nisjes e ruajtur (brenda 80 m).",
    "Priđi sačuvanom mestu polaska (najviše 80 m)."
  ],
  "Route too old: recalculate it online before departing.": [
    "Rota çok eski: yola çıkmadan önce çevrimiçi yeniden hesapla.",
    "Route zu alt: Berechne sie vor der Abfahrt online neu.",
    "Itinerario troppo vecchio: ricalcolalo online prima di partire.",
    "Percurso demasiado antigo: recalcula-o online antes de partir.",
    "Ruta demasiado antigua: vuelve a calcularla en línea antes de salir.",
    "Itinerari është shumë i vjetër: rillogarite në linjë para nisjes.",
    "Ruta je prestara: ponovo je izračunaj na internetu pre polaska."
  ],
  "Vehicle profile changed: use the original profile or recalculate.": [
    "Araç profili değişti: önceki profili kullan veya rotayı yeniden hesapla.",
    "Fahrzeugprofil geändert: Verwende das ursprüngliche Profil oder berechne die Route neu.",
    "Profilo del veicolo cambiato: usa il profilo originale o ricalcola l’itinerario.",
    "Perfil do veículo alterado: utiliza o perfil original ou recalcula o percurso.",
    "El perfil del vehículo ha cambiado: utiliza el perfil original o vuelve a calcular la ruta.",
    "Profili i mjetit ka ndryshuar: përdor profilin fillestar ose rillogarit itinerarin.",
    "Profil vozila je promenjen: koristi prvobitni profil ili ponovo izračunaj rutu."
  ],
  "Offline preview unavailable.": [
    "Çevrimdışı ön izleme kullanılamıyor.",
    "Offline-Vorschau nicht verfügbar.",
    "Anteprima offline non disponibile.",
    "Pré-visualização offline indisponível.",
    "Vista previa sin conexión no disponible.",
    "Pamja paraprake jashtë linje nuk është e disponueshme.",
    "Pregled bez interneta nije dostupan."
  ],
  "Delete this saved route from this phone?": [
    "Kaydedilen bu rota bu telefondan silinsin mi?",
    "Diese gespeicherte Route von diesem Telefon löschen?",
    "Eliminare questo itinerario salvato da questo telefono?",
    "Eliminar este percurso guardado deste telefone?",
    "¿Eliminar esta ruta guardada de este teléfono?",
    "Ta fshish këtë itinerar të ruajtur nga ky telefon?",
    "Obrisati ovu sačuvanu rutu sa ovog telefona?"
  ],
  "Could not delete.": [
    "Silinemedi.",
    "Löschen nicht möglich.",
    "Impossibile eliminare.",
    "Não foi possível eliminar.",
    "No se pudo eliminar.",
    "Nuk u fshi dot.",
    "Brisanje nije uspelo."
  ]
};
  const translate=(lang,fr,en)=>lang==='fr'?fr:lang==='en'?en:STRINGS[en]?.[OTHER_LANGS.indexOf(lang)]||en;
  if(typeof module==='object'&&module.exports){module.exports={normalize,gate,append,metres,MAX_ROUTES,MAX_BYTES,MAX_AGE,OTHER_LANGS,STRINGS,translate};return;}
  if(!root||!root.ROUTA)return;
  const A=root.ROUTA,S=A.S,Z=root.ROUTA_ADDONS||(root.ROUTA_ADDONS=Object.create(null));
  const t=(fr,en)=>translate(A.I18N.lang,fr,en);
  const E=v=>A.esc(v);const msg=(fr,en)=>A.toast(E(t(fr,en)));
  const profile=()=>{const v=A.veh();return JSON.stringify([v.type,!!v.heavy,!!v.hazmat,v.dims||{},!!S.settings.wheelchair]);};
  function load(){try{const raw=root.localStorage.getItem(KEY);if(!raw)return [];if(raw.length*2>MAX_BYTES)throw Error('capacity');const list=JSON.parse(raw);if(!Array.isArray(list)||list.length>MAX_ROUTES)throw Error('invalid');const parsed=list.map(e=>e&&normalize(e.R,e.dest,e.mode,e.profile,e.savedAt,e.id));if(parsed.some(e=>!e||!e.id)||new Set(parsed.map(e=>e.id)).size!==parsed.length)throw Error('invalid');return parsed;}catch(e){return null;}}
  function write(list){try{const raw=JSON.stringify(list);if(raw.length*2>MAX_BYTES)return false;root.localStorage.setItem(KEY,raw);return root.localStorage.getItem(KEY)===raw;}catch(e){return false;}}
  function render(){const list=load(), selected=S.preview&&!S.nav&&!S.preview.R.offlineGuide&&!S.preview.R.balade&&!A.veh().heavy?S.preview:null;
    const header='<p class="muted small">'+E(t('Enregistre le tracé et les instructions sur ce téléphone. Pas de trafic, fermetures, nouveau calcul ni garantie de disponibilité de la carte. Télécharge aussi la carte dans « Carte hors connexion ». Les itinéraires restent privés et valables pour le guidage pendant 7 jours.','Save route geometry and instructions on this phone. No live traffic, closures, recalculation or guarantee of map availability. Also download the map under Offline map. Routes remain private and can be used for navigation for 7 days.'))+'</p>';
    if(!list){A.openSheet(t('Guidage hors connexion','Offline guidance'),header+'<p>'+E(t('Stockage indisponible ou données illisibles. Aucun itinéraire n’a été supprimé.','Storage unavailable or data unreadable. No routes were deleted.'))+'</p>','offlineguide');return;}
    const save=selected?'<button id="ogNew" class="btn block">'+E(t('Enregistrer cet itinéraire','Save this route'))+'</button>':'<p class="muted small">'+E(t('Calcule un itinéraire point à point (hors boucles, poids lourds et transports publics), puis utilise « Guidage hors connexion » dans son aperçu.','Calculate a point-to-point route (not loops, heavy vehicles or public transport), then use Offline guidance in its preview.'))+'</p>';
    const rows=list.map((e,i)=>'<div class="card"><div class="grow"><b>'+E(e.dest.name)+'</b><div class="sub">'+E(A.fmtDist(e.R.total)+' · '+A.fmtDur(e.R.duration)+' · '+new Date(e.savedAt).toLocaleDateString())+'</div><div class="row wrap"><button class="btn small" data-oggo="'+i+'">'+E(t('Afficher','Preview'))+'</button><button class="btn ghost small" data-ogdel="'+i+'">'+E(t('Supprimer','Delete'))+'</button></div></div></div>').join('');
    const body=A.openSheet(t('Guidage hors connexion','Offline guidance'),header+save+'<h3>'+E(t('Mes itinéraires enregistrés','My saved routes'))+' ('+list.length+'/'+MAX_ROUTES+')</h3>'+(rows||'<div class="empty">'+E(t('Aucun itinéraire enregistré.','No saved routes.'))+'</div>')+'<button id="ogMaps" class="btn soft block">'+E(t('Carte hors connexion','Offline map'))+'</button>','offlineguide');
    const b=body.querySelector('#ogNew');if(b)b.onclick=()=>{if(!selected||S.preview!==selected||S.nav||A.veh().heavy){msg('Aperçu expiré.','Preview expired.');return;}const mode=selected.R.mode||S.mode||'car';const entry=normalize(selected.R,selected.dest,mode,profile(),Date.now(),A.uuid());const fresh=load();const out=fresh?append(fresh,entry):null;if(!entry){msg('Tracé ou instructions incompatibles avec le guidage hors connexion.','Route or instructions incompatible with offline guidance.');return;}if(!out||!write(out)){msg('Stockage plein ou indisponible. Supprime un ancien itinéraire.','Storage full or unavailable. Delete an old route.');return;}msg('Itinéraire enregistré.','Route saved.');render();};
    body.querySelectorAll('[data-oggo]').forEach(b=>b.onclick=()=>{const entry=list[+b.dataset.oggo];const error=gate(entry,S,profile());const messages={active:['Arrête le guidage en cours avant de lancer cet itinéraire.','Stop the active guidance before starting this route.'],gps:['Attends une position GPS précise et récente.','Wait for a recent, precise GPS location.'],origin:['Approche-toi du départ enregistré (80 m maximum).','Move near the recorded start (within 80 m).'],expired:['Itinéraire trop ancien : recalcule-le en ligne avant de repartir.','Route too old: recalculate it online before departing.'],vehicle:['Le profil du véhicule a changé : utilise le profil d’origine ou recalcule.','Vehicle profile changed: use the original profile or recalculate.']};if(error){msg(...messages[error]);return;}if(typeof A.addonPreviewRoute!=='function'){msg('Aperçu hors connexion indisponible.','Offline preview unavailable.');return;}A.addonPreviewRoute(entry.R,entry.dest);});
    body.querySelectorAll('[data-ogdel]').forEach(b=>b.onclick=()=>{const e=list[+b.dataset.ogdel];if(!root.confirm(t('Supprimer cet itinéraire enregistré de ce téléphone ?','Delete this saved route from this phone?')))return;const fresh=load();if(!fresh||!write(fresh.filter(x=>x.id!==e.id))){msg('Suppression impossible.','Could not delete.');return;}render();});
    body.querySelector('#ogMaps').onclick=()=>A.openK('offline');
  }
  Z.offlineguide=render;
  Z.canStartOffline=(R,dest)=>{const e=normalize(R,dest,R.mode,R.offlineProfile,R.offlineSavedAt,'check');return !!e&&!gate(e,S,profile());};
})(typeof window!=='undefined'?window:null);
