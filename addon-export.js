/* ROUTACK – carnet kilométrique et échange GPX, données locales uniquement. */
(function (root) {
  'use strict';
  const LABEL_KEY = 'routa.mileage.labels.v1', RATE_KEY = 'routa.mileage.rate.v1';
  const MAX_BYTES = 2 * 1024 * 1024, MAX_POINTS = 10000;
  const finite = x => typeof x === 'number' && Number.isFinite(x);
  const coordsOK = p => p && finite(p.lat) && finite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
  const xml = v => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const csv = v => { let s = String(v == null ? '' : v); if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  function records(raw, source) {
    const list = [], seen = new Set();
    for (const x of Array.isArray(raw) ? raw : []) {
      if (!x || typeof x !== 'object') continue;
      const ts = source === 'drives' ? x.s : x.at;
      if (!finite(ts) || !Number.isFinite(new Date(ts).getTime()) || ts <= 0 || !finite(x.km) || x.km <= 0 || x.km > 100000) continue;
      // Both sources have an immutable start timestamp. Don't use mutable memo/title.
      const key = source + ':' + ts;
      if (seen.has(key)) continue;
      seen.add(key);
      const min = source === 'drives' ? (finite(x.mv) ? Math.max(0, x.mv / 60) : null) : (finite(x.min) ? Math.max(0, x.min) : null);
      list.push({ key, ts, km: x.km, min, name: String((source === 'drives' ? x.nm : x.name) || '').slice(0, 200), done: source === 'drives' || !!x.done });
    }
    return list.sort((a,b) => b.ts - a.ts);
  }
  const classification = (labels, key) => ['pro','private'].includes(labels && labels[key]) ? labels[key] : 'none';
  function totals(list, labels, rate) {
    const t = {pro:0, private:0, none:0, reimbursement:null};
    for (const r of list) t[classification(labels, r.key)] += r.km;
    if (finite(rate) && rate >= 0 && rate <= 20) t.reimbursement = Math.round(t.pro * rate * 100) / 100;
    return t;
  }
  const validRate = value => { const s = String(value).trim().replace(',','.'); if(!s) return null; if(!/^\d+(?:\.\d{1,3})?$/.test(s) || +s>20) throw Error('rate'); return +s; };
  const localDay = ts => { const d=new Date(ts); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  function csvReport(list, labels, rate, tr, source, locale) {
    const row = [tr('Date','Date'),tr('Départ','Start'),tr('Libellé','Label'),tr('Km','Km'),tr('Durée min','Duration min'),tr('Catégorie','Category'),tr('Source','Source'),tr('Taux indicatif CHF/km','Indicative CHF/km rate'),tr('Montant indicatif CHF','Indicative CHF amount')];
    const lines = list.map(r => {const c=classification(labels,r.key);return [localDay(r.ts),new Date(r.ts).toLocaleTimeString(locale, {hour:'2-digit',minute:'2-digit'}),r.name,r.km.toFixed(3),r.min == null ? '' : Math.round(r.min),trCategory(tr,c),source, c==='pro'&&rate!==null?rate:'',c==='pro'&&rate!==null?(Math.round(r.km*rate*100)/100).toFixed(2):''];});
    return '\ufeff'+[row,...lines].map(r => r.map(csv).join(';')).join('\r\n')+'\r\n';
  }
  const trCategory = (tr,c) => c==='pro'?tr('Professionnel','Business'):c==='private'?tr('Privé','Personal'):tr('À classer','Unclassified');
  function fromGPX(raw, Parser) {
    if (typeof raw !== 'string' || raw.length > MAX_BYTES || new TextEncoder().encode(raw).length > MAX_BYTES) throw Error('size');
    // Reject DTD/entity declarations, not merely omit entity nodes. No resolving external references.
    if (/<!\s*(?:doctype|entity)/i.test(raw)) throw Error('xml');
    const doc = new Parser().parseFromString(raw, 'application/xml');
    if (!doc || !doc.documentElement || doc.documentElement.localName !== 'gpx' || doc.getElementsByTagNameNS('*','parsererror').length) throw Error('xml');
    const children=(n,k)=>Array.from(n.children||[]).filter(c=>c.localName===k && c.namespaceURI===doc.documentElement.namespaceURI);
    const point = n => { const lat=n.getAttribute('lat'), lon=n.getAttribute('lon'); if(lat===null||lon===null||!lat.trim()||!lon.trim()||!/^[-+]?\d+(?:\.\d+)?$/.test(lat.trim())||!/^[-+]?\d+(?:\.\d+)?$/.test(lon.trim())) throw Error('point'); const p={lat:Number(lat),lon:Number(lon)}; if(!coordsOK(p)) throw Error('point'); return p; };
    const items=[];let count=0;
    const add=(n,kind,segments)=>{ const clean=segments.filter(s=>s.length); if(!clean.length)return; const pts=clean.reduce((a,s)=>a+s.length,0); count+=pts; if(count>MAX_POINTS)throw Error('points'); if(items.length>=100)throw Error('items'); const name=(children(n,'name')[0]?.textContent||'').trim().slice(0,120);items.push({kind,name,segments:clean,points:pts}); };
    for(const n of children(doc.documentElement,'rte')) add(n,'route',[children(n,'rtept').map(point)]);
    for(const n of children(doc.documentElement,'trk')) add(n,'track',children(n,'trkseg').map(seg=>children(seg,'trkpt').map(point)));
    if(!items.length)throw Error('empty'); return items;
  }
  function toGPX(item) {
    if(!item || !['route','track'].includes(item.kind) || !Array.isArray(item.segments) || !item.segments.length)throw Error('item');
    const all=item.segments.flat(); if(!all.length||all.length>MAX_POINTS||!all.every(coordsOK))throw Error('point');
    const point=(p,tag)=>`<${tag} lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}"/>`;
    const name='<name>'+xml(String(item.name||'ROUTACK').slice(0,120))+'</name>';
    const data=item.kind==='route'?'<rte>'+name+all.map(p=>point(p,'rtept')).join('')+'</rte>':'<trk>'+name+item.segments.filter(s=>s.length).map(s=>'<trkseg>'+s.map(p=>point(p,'trkpt')).join('')+'</trkseg>').join('')+'</trk>';
    return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="ROUTACK" xmlns="http://www.topografix.com/GPX/1/1">'+data+'</gpx>';
  }
  function routeItem(S) {
    const n=S.nav||S.preview; const points=n&&n.R&&n.R.coords;
    if(!Array.isArray(points)||points.length<2||points.length>MAX_POINTS||!points.every(coordsOK))return null;
    // A computed route is exported as its exact geometry, not invented turn instructions.
    return {kind:'track',name:n.dest?.name||'ROUTACK',segments:[points.map(p=>({lat:p.lat,lon:p.lon}))],points:points.length};
  }
  // Keep segment boundaries; no joining across track gaps or across the antimeridian.
  function diagram(item) {
    const p=item.segments.flat(); if(!p.length||!p.every(coordsOK))return '';
    const xs=p.map(x=>x.lon), ys=p.map(x=>x.lat), a=Math.min(...xs), b=Math.max(...xs), c=Math.min(...ys), d=Math.max(...ys);
    const sx=Math.max(1e-8,b-a), sy=Math.max(1e-8,d-c), cos=Math.max(.01,Math.cos((c+d)/2*Math.PI/180)); const scale=Math.min(270/(sx*cos),126/sy);
    const xy=q=>[(150+(q.lon-(a+b)/2)*cos*scale).toFixed(2),(75-(q.lat-(c+d)/2)*scale).toFixed(2)].join(',');
    const lines=item.segments.map(s=>s.length>1?'<polyline points="'+s.map(xy).join(' ')+'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>':'<circle cx="'+xy(s[0]).split(',')[0]+'" cy="'+xy(s[0]).split(',')[1]+'" r="3" fill="currentColor"/>').join('');
    return '<svg aria-hidden="true" viewBox="0 0 300 150" width="100%" height="150">'+lines+'</svg>';
  }
  // Local translations use the app’s supported language keys; Serbian is Latin script.
  const languages=['en','de','it','pt','es','sq','sr','tr'];
  const dictionary=Object.freeze({
    "Date":["Date","Datum","Data","Data","Fecha","Data","Datum","Tarih"],
    "Départ":["Start","Start","Partenza","Partida","Salida","Nisja","Polazak","Başlangıç"],
    "Libellé":["Label","Bezeichnung","Descrizione","Designação","Descripción","Emërtimi","Naziv","Açıklama"],
    "Km":["Km","Km","Km","Km","Km","Km","Km","Km"],
    "Durée min":["Duration min","Dauer min","Durata min","Duração min","Duración min","Kohëzgjatja min","Trajanje min","Süre dk"],
    "Catégorie":["Category","Kategorie","Categoria","Categoria","Categoría","Kategoria","Kategorija","Kategori"],
    "Source":["Source","Quelle","Fonte","Fonte","Fuente","Burimi","Izvor","Kaynak"],
    "Taux indicatif CHF/km":["Indicative CHF/km rate","Richtwert CHF/km","Tariffa indicativa CHF/km","Taxa indicativa CHF/km","Tarifa orientativa CHF/km","Norma orientuese CHF/km","Orijentaciona stopa CHF/km","Tahmini CHF/km oranı"],
    "Montant indicatif CHF":["Indicative CHF amount","Richtbetrag CHF","Importo indicativo CHF","Montante indicativo CHF","Importe orientativo CHF","Shuma orientuese CHF","Orijentacioni iznos CHF","Tahmini tutar CHF"],
    "Professionnel":["Business","Geschäftlich","Professionale","Profissional","Profesional","Për punë","Poslovno","İş"],
    "Privé":["Personal","Privat","Privato","Pessoal","Personal","Privat","Privatno","Kişisel"],
    "À classer":["Unclassified","Nicht zugeordnet","Da classificare","Por classificar","Sin clasificar","Pa klasifikuar","Nerazvrstano","Sınıflandırılmamış"],
    "Export indisponible sur cet appareil.":["Export unavailable on this device.","Export auf diesem Gerät nicht verfügbar.","Esportazione non disponibile su questo dispositivo.","Exportação indisponível neste dispositivo.","Exportación no disponible en este dispositivo.","Eksportimi nuk është i disponueshëm në këtë pajisje.","Izvoz nije dostupan na ovom uređaju.","Bu cihazda dışa aktarma kullanılamıyor."],
    "Fenêtre d’impression bloquée. Exportez le CSV.":["Print window blocked. Export CSV instead.","Druckfenster blockiert. Exportiere stattdessen als CSV.","Finestra di stampa bloccata. Esporta il CSV.","Janela de impressão bloqueada. Exporta o CSV.","Ventana de impresión bloqueada. Exporta el CSV.","Dritarja e printimit është bllokuar. Eksporto CSV-në.","Prozor za štampanje je blokiran. Izvezi CSV.","Yazdırma penceresi engellendi. CSV olarak dışa aktar."],
    "Carnet kilométrique — ROUTACK":["Mileage log — ROUTACK","Fahrtenbuch — ROUTACK","Registro chilometrico — ROUTACK","Registo quilométrico — ROUTACK","Registro de kilometraje — ROUTACK","Regjistri i kilometrave — ROUTACK","Evidencija kilometraže — ROUTACK","Kilometre günlüğü — ROUTACK"],
    "Trajet":["Trip","Fahrt","Viaggio","Viagem","Viaje","Udhëtim","Vožnja","Yolculuk"],
    "professionnels":["business","geschäftlich","professionali","profissionais","profesionales","për punë","poslovno","iş"],
    "privés":["personal","privat","privati","pessoais","personales","privatë","privatno","kişisel"],
    "à classer":["unclassified","nicht zugeordnet","da classificare","por classificar","sin clasificar","pa klasifikuar","nerazvrstano","sınıflandırılmamış"],
    "Montant indicatif":["Indicative amount","Richtbetrag","Importo indicativo","Montante indicativo","Importe orientativo","Shuma orientuese","Orijentacioni iznos","Tahmini tutar"],
    "Données locales déclaratives : distance GPS, non certifiée.":["Local, self-reported GPS distance; not certified.","Lokale, selbst erfasste GPS-Distanzen; nicht zertifiziert.","Distanze GPS locali dichiarate dall’utente, non certificate.","Distâncias GPS locais declaradas pelo utilizador, não certificadas.","Distancias GPS locales declaradas por el usuario, no certificadas.","Të dhëna lokale të deklaruara nga përdoruesi: distancë GPS e pacertifikuar.","Lokalno evidentirane GPS udaljenosti; nisu sertifikovane.","Yerel, kullanıcı beyanına dayalı GPS mesafesi; onaylı değildir."],
    "Imprimer / Enregistrer en PDF":["Print / Save as PDF","Drucken / Als PDF speichern","Stampa / Salva come PDF","Imprimir / Guardar em PDF","Imprimir / Guardar como PDF","Printo / Ruaj si PDF","Štampaj / Sačuvaj kao PDF","Yazdır / PDF olarak kaydet"],
    "Impression indisponible. Exportez le CSV.":["Printing unavailable. Export CSV instead.","Drucken nicht verfügbar. Exportiere als CSV.","Stampa non disponibile. Esporta il CSV.","Impressão indisponível. Exporta o CSV.","Impresión no disponible. Exporta el CSV.","Printimi nuk është i disponueshëm. Eksporto CSV-në.","Štampanje nije dostupno. Izvezi CSV.","Yazdırma kullanılamıyor. CSV olarak dışa aktar."],
    "Conduite enregistrée":["Recorded driving","Aufgezeichnete Fahrten","Guida registrata","Condução registada","Conducción registrada","Drejtimi i regjistruar","Snimljena vožnja","Kaydedilmiş sürüş"],
    "Navigation guidée":["Guided navigation","Geführte Navigation","Navigazione guidata","Navegação guiada","Navegación guiada","Navigimi me udhëzim","Vođena navigacija","Rehberli navigasyon"],
    "Tous":["All","Alle","Tutti","Todos","Todos","Të gjitha","Sve","Tümü"],
    "Professionnels":["Business","Geschäftlich","Professionali","Profissionais","Profesionales","Për punë","Poslovne","İş"],
    "Privés":["Personal","Privat","Privati","Pessoais","Personales","Privatë","Privatne","Kişisel"],
    "Choisissez une seule source : un trajet peut exister dans les deux historiques. Les distances GPS ne sont pas certifiées et les trajets guidés peuvent être à pied ou à vélo : vérifiez avant de les classer.":["Select one source: a trip can exist in both histories. GPS distances are not certified; guided trips may be walking or cycling: check before classifying.","Wähle nur eine Quelle: eine Fahrt kann in beiden Verläufen vorkommen. GPS-Distanzen sind nicht zertifiziert; geführte Routen können zu Fuß oder per Fahrrad zurückgelegt worden sein. Prüfe sie vor dem Zuordnen.","Scegli una sola fonte: un viaggio può comparire in entrambi gli storici. Le distanze GPS non sono certificate; i viaggi guidati possono essere a piedi o in bici. Controlla prima di classificarli.","Escolhe uma só fonte: uma viagem pode existir nos dois históricos. As distâncias GPS não são certificadas; as viagens guiadas podem ser a pé ou de bicicleta. Confirma antes de as classificar.","Elige una sola fuente: un viaje puede aparecer en ambos historiales. Las distancias GPS no están certificadas; los viajes guiados pueden ser a pie o en bicicleta. Comprueba antes de clasificarlos.","Zgjidh vetëm një burim: një udhëtim mund të figurojë në të dy historikët. Distancat GPS nuk janë të certifikuara; udhëtimet me udhëzim mund të jenë në këmbë ose me biçikletë. Kontrolloji para klasifikimit.","Izaberi samo jedan izvor: vožnja može postojati u obe istorije. GPS udaljenosti nisu sertifikovane; vođene rute mogu biti pešačke ili biciklističke. Proveri pre razvrstavanja.","Tek bir kaynak seç: aynı yolculuk iki geçmişte de olabilir. GPS mesafeleri onaylı değildir; rehberli rotalar yaya veya bisikletle yapılmış olabilir. Sınıflandırmadan önce kontrol et."],
    "Total professionnel":["Business total","Geschäftliche Gesamtdistanz","Totale professionale","Total profissional","Total profesional","Totali për punë","Ukupno poslovno","İş toplamı"],
    "Taux de remboursement indicatif (CHF/km, facultatif)":["Indicative reimbursement rate (CHF/km, optional)","Unverbindlicher Erstattungssatz (CHF/km, optional)","Rimborso indicativo (CHF/km, facoltativo)","Taxa de reembolso indicativa (CHF/km, opcional)","Tarifa orientativa de reembolso (CHF/km, opcional)","Norma orientuese e rimbursimit (CHF/km, opsionale)","Orijentaciona stopa naknade (CHF/km, opciono)","Tahmini geri ödeme oranı (CHF/km, isteğe bağlı)"],
    "Enregistrer le taux":["Save rate","Satz speichern","Salva tariffa","Guardar taxa","Guardar tarifa","Ruaj normën","Sačuvaj stopu","Oranı kaydet"],
    "Selon votre propre taux, pas un tarif légal.":["Using your own rate, not a legal tariff.","Nach deinem eigenen Satz, kein gesetzlicher Tarif.","Secondo la tua tariffa, non una tariffa legale.","Segundo a tua própria taxa, não uma tarifa legal.","Según tu propia tarifa, no una tarifa legal.","Sipas normës tënde, jo një tarifë ligjore.","Prema tvojoj stopi, nije zakonska tarifa.","Kendi belirlediğin orana göre, yasal tarife değildir."],
    "Afficher et exporter":["Display and export","Anzeigen und exportieren","Visualizza ed esporta","Mostrar e exportar","Mostrar y exportar","Shfaq dhe eksporto","Prikaži i izvezi","Göster ve dışa aktar"],
    "Aucun trajet correspondant.":["No matching trips.","Keine passenden Fahrten.","Nessun viaggio corrispondente.","Nenhuma viagem correspondente.","Ningún viaje coincidente.","Nuk ka udhëtime përkatëse.","Nema odgovarajućih vožnji.","Eşleşen yolculuk yok."],
    "Exporter CSV":["Export CSV","CSV exportieren","Esporta CSV","Exportar CSV","Exportar CSV","Eksporto CSV","Izvezi CSV","CSV dışa aktar"],
    "Imprimer / PDF si disponible":["Print / PDF if available","Drucken / PDF, falls verfügbar","Stampa / PDF, se disponibile","Imprimir / PDF, se disponível","Imprimir / PDF si está disponible","Printo / PDF nëse disponohet","Štampaj / PDF ako je dostupno","Yazdır / Varsa PDF"],
    "Tout reste sur cet appareil ; seul un export volontaire partage les données.":["Everything stays on this device; only voluntary exports share data.","Alles bleibt auf diesem Gerät; Daten werden nur beim freiwilligen Export geteilt.","Tutto rimane su questo dispositivo; i dati sono condivisi solo con un’esportazione volontaria.","Tudo permanece neste dispositivo; só uma exportação voluntária partilha os dados.","Todo queda en este dispositivo; los datos solo se comparten al exportarlos voluntariamente.","Gjithçka mbetet në këtë pajisje; të dhënat ndahen vetëm me eksportim vullnetar.","Sve ostaje na ovom uređaju; podaci se dele samo dobrovoljnim izvozom.","Her şey bu cihazda kalır; veriler yalnızca isteğe bağlı dışa aktarımla paylaşılır."],
    "Carnet kilométrique":["Mileage log","Fahrtenbuch","Registro chilometrico","Registo quilométrico","Registro de kilometraje","Regjistri i kilometrave","Evidencija kilometraže","Kilometre günlüğü"],
    "Taux invalide (0 à 20 CHF/km) ou stockage indisponible.":["Invalid rate (0–20 CHF/km) or storage unavailable.","Ungültiger Satz (0–20 CHF/km) oder Speicher nicht verfügbar.","Tariffa non valida (0–20 CHF/km) o memoria non disponibile.","Taxa inválida (0–20 CHF/km) ou armazenamento indisponível.","Tarifa no válida (0–20 CHF/km) o almacenamiento no disponible.","Normë e pavlefshme (0–20 CHF/km) ose ruajtja nuk disponohet.","Nevažeća stopa (0–20 CHF/km) ili skladište nije dostupno.","Geçersiz oran (0–20 CHF/km) veya depolama kullanılamıyor."],
    "Enregistrement impossible.":["Could not save.","Speichern fehlgeschlagen.","Impossibile salvare.","Não foi possível guardar.","No se ha podido guardar.","Ruajtja nuk u krye.","Čuvanje nije uspelo.","Kaydedilemedi."],
    "Importez un GPX pour visualiser son tracé. Un GPX ne contient pas forcément les instructions de guidage : cet aperçu ne lance aucune navigation. Les données restent sur cet appareil.":["Import a GPX to preview its geometry. A GPX may not contain directions: this preview does not start navigation. Data stays on this device.","Importiere eine GPX-Datei zur Vorschau des Verlaufs. GPX enthält nicht unbedingt Navigationsanweisungen: diese Vorschau startet keine Navigation. Die Daten bleiben auf diesem Gerät.","Importa un GPX per visualizzarne il tracciato. Un GPX può non contenere istruzioni di guida: questa anteprima non avvia la navigazione. I dati rimangono su questo dispositivo.","Importa um GPX para pré-visualizar o traçado. Um GPX pode não conter instruções de navegação: esta pré-visualização não inicia a navegação. Os dados permanecem neste dispositivo.","Importa un GPX para ver su trazado. Un GPX puede no incluir indicaciones: esta vista previa no inicia la navegación. Los datos quedan en este dispositivo.","Importo një GPX për të parë gjurmën. Një GPX mund të mos ketë udhëzime: kjo pamje nuk nis navigimin. Të dhënat mbeten në këtë pajisje.","Uvezi GPX za pregled trase. GPX možda ne sadrži uputstva: ovaj pregled ne pokreće navigaciju. Podaci ostaju na ovom uređaju.","İz geometrisini önizlemek için GPX içe aktar. GPX yol tarifleri içermeyebilir: bu önizleme navigasyonu başlatmaz. Veriler bu cihazda kalır."],
    "Fichier GPX (2 Mo, 10 000 points maximum)":["GPX file (2 MB, 10,000 points max)","GPX-Datei (2 MB, max. 10.000 Punkte)","File GPX (2 MB, max 10.000 punti)","Ficheiro GPX (2 MB, máximo de 10 000 pontos)","Archivo GPX (2 MB, máximo de 10 000 puntos)","Skedar GPX (2 MB, maks. 10 000 pika)","GPX datoteka (2 MB, najviše 10.000 tačaka)","GPX dosyası (2 MB, en fazla 10.000 nokta)"],
    "Choisir un itinéraire ou une trace":["Select a route or track","Route oder Track auswählen","Scegli un itinerario o una traccia","Escolher rota ou traçado","Elige una ruta o un trazado","Zgjidh një itinerar ose gjurmë","Izaberi rutu ili trag","Rota veya iz seç"],
    "Itinéraire":["Route","Route","Itinerario","Rota","Ruta","Itinerari","Ruta","Rota"],
    "Trace":["Track","Track","Traccia","Traçado","Trazado","Gjurma","Trag","İz"],
    "Sans nom":["Unnamed","Ohne Namen","Senza nome","Sem nome","Sin nombre","Pa emër","Bez naziva","Adsız"],
    "points":["points","Punkte","punti","pontos","puntos","pika","tačaka","nokta"],
    "segments":["segments","Abschnitte","segmenti","segmentos","segmentos","segmente","segmenata","bölüm"],
    "Aperçu schématique, sans carte ni instructions.":["Schematic preview, without map or instructions.","Schematische Vorschau ohne Karte oder Anweisungen.","Anteprima schematica, senza mappa o indicazioni.","Pré-visualização esquemática, sem mapa nem instruções.","Vista previa esquemática, sin mapa ni indicaciones.","Pamje skematike, pa hartë ose udhëzime.","Šematski prikaz bez mape ili uputstava.","Harita veya talimat içermeyen şematik önizleme."],
    "Exporter cette géométrie":["Export this geometry","Diesen Verlauf exportieren","Esporta questo tracciato","Exportar este traçado","Exportar este trazado","Eksporto këtë gjurmë","Izvezi ovu trasu","Bu geometriyi dışa aktar"],
    "Retirer le fichier importé":["Remove imported file","Importierte Datei entfernen","Rimuovi file importato","Remover ficheiro importado","Retirar archivo importado","Hiq skedarin e importuar","Ukloni uvezenu datoteku","İçe aktarılan dosyayı kaldır"],
    "Exporter le trajet actuel (trace GPX)":["Export current route (GPX track)","Aktuelle Route exportieren (GPX-Track)","Esporta percorso attuale (traccia GPX)","Exportar rota atual (traçado GPX)","Exportar ruta actual (trazado GPX)","Eksporto itinerarin aktual (gjurmë GPX)","Izvezi trenutnu rutu (GPX trag)","Geçerli rotayı dışa aktar (GPX izi)"],
    "Calculez un itinéraire avant de l’exporter.":["Calculate a route before exporting.","Berechne eine Route vor dem Export.","Calcola un itinerario prima di esportarlo.","Calcula uma rota antes de a exportar.","Calcula una ruta antes de exportarla.","Llogarit një itinerar para eksportimit.","Izračunaj rutu pre izvoza.","Dışa aktarmadan önce rota hesapla."],
    "Import / export GPX":["GPX import / export","GPX importieren / exportieren","Importa / esporta GPX","Importar / exportar GPX","Importar / exportar GPX","Importo / eksporto GPX","GPX uvoz / izvoz","GPX içe / dışa aktar"],
    "GPX invalide, vide ou trop volumineux.":["Invalid, empty or oversized GPX.","Ungültige, leere oder zu große GPX-Datei.","GPX non valido, vuoto o troppo grande.","GPX inválido, vazio ou demasiado grande.","GPX no válido, vacío o demasiado grande.","GPX i pavlefshëm, bosh ose shumë i madh.","Nevažeći, prazan ili prevelik GPX.","Geçersiz, boş veya çok büyük GPX."],
    "Aucun itinéraire valide.":["No valid route.","Keine gültige Route.","Nessun itinerario valido.","Nenhuma rota válida.","Ninguna ruta válida.","Nuk ka itinerar të vlefshëm.","Nema važeće rute.","Geçerli rota yok."],
  });
  function translate(lang,fr,en) { const i=languages.indexOf(lang); return lang==='fr'?fr:i>=0?(dictionary[fr]?.[i]||en):en; }
  const API={translate,dictionary,languages,records,totals,classification,validRate,csvReport,fromGPX,toGPX,routeItem,diagram,csv,localDay};
  if(typeof module!=='undefined'&&module.exports){module.exports=API;return;}
  const A=root.ROUTA;if(!A)return;const Z=root.ROUTA_ADDONS||(root.ROUTA_ADDONS=Object.create(null));
  const {S,esc,store,openSheet,toast}=A;
  const lang=()=>A.I18N?.lang||'fr'; const locale=()=>lang()==='sr'?'sr-Latn':lang();
  const tr=(fr,en)=>translate(lang(),fr,en); const E=(fr,en)=>esc(tr(fr,en));
  const val=(r,n=2)=>Number(r).toLocaleString(locale(),{maximumFractionDigits:n});
  const nativeExport=()=>root.Capacitor?.isPluginAvailable?.('RoutaExport')?root.Capacitor.Plugins.RoutaExport:null;
  const nativePlatform=()=>!!root.Capacitor?.isNativePlatform?.();
  async function download(name,content,type) {
    try {
      const exporter=nativeExport();
      if(exporter){await exporter.save({name,data:content,mime:type.split(';')[0]});return;}
      const blob=new Blob([content],{type});
      if(typeof File!=='undefined'&&navigator.canShare&&navigator.share){ const f=new File([blob],name,{type}); if(navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'ROUTACK'});return;}catch(e){if(e&&e.name==='AbortError')return;}} }
      const P=root.Capacitor?.Plugins||{};
      if(P.Filesystem&&P.Share){try{const data=await new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=bad;r.readAsDataURL(blob);});const f=await P.Filesystem.writeFile({path:name,data,directory:'CACHE'});await P.Share.share({title:'ROUTACK',files:[f.uri]});return;}catch(e){if(e&&/cancel/i.test(e.message||''))return;}}
      if(nativePlatform())throw Error('native export requires app update');
      const u=URL.createObjectURL(blob), a=document.createElement('a'); a.href=u;a.download=name;a.rel='noopener';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
    } catch(e){toast(E('Export indisponible sur cet appareil.','Export unavailable on this device.'));}
  }
  function checkedSave(k,v) {store.set(k,v);return JSON.stringify(store.get(k,null))===JSON.stringify(v);}
  async function printMileage(list, labels, rate, source) {
    const exporter=nativeExport();
    if(exporter){
      try{
        const t=totals(list,labels,rate);
        const lines=[tr('Carnet kilométrique — ROUTACK','Mileage log — ROUTACK'),source,
          val(t.pro,3)+' km '+tr('professionnels','business')+' · '+val(t.private,3)+' km '+tr('privés','personal')+' · '+val(t.none,3)+' km '+tr('à classer','unclassified')];
        if(rate!==null)lines.push(tr('Montant indicatif','Indicative amount')+' : CHF '+val(t.reimbursement,2)+' ('+val(rate,3)+' CHF/km)');
        lines.push(tr('Données locales déclaratives : distance GPS, non certifiée.','Local, self-reported GPS distance; not certified.'));
        lines.push(...list.map(r=>[localDay(r.ts),r.name||tr('Trajet','Trip'),val(r.km,3)+' km',trCategory(tr,classification(labels,r.key))].join(' · ')));
        await exporter.save({name:'ROUTACK-km-'+localDay(Date.now())+'.pdf',mime:'application/pdf',lines});
      }catch(e){toast(E('Export indisponible sur cet appareil.','Export unavailable on this device.'));}
      return;
    }
    if(nativePlatform()){toast(E('Impression indisponible. Exportez le CSV.','Printing unavailable. Export CSV instead.'));return;}
    const w=window.open('','_blank'); if(!w){toast(E('Fenêtre d’impression bloquée. Exportez le CSV.','Print window blocked. Export CSV instead.'));return;}
    try {
      w.opener=null;
      const t=totals(list,labels,rate);
      const title=E('Carnet kilométrique — ROUTACK','Mileage log — ROUTACK');
      const table=list.map(r=>'<tr><td>'+esc(localDay(r.ts))+'</td><td>'+esc(r.name||tr('Trajet','Trip'))+'</td><td>'+esc(val(r.km,3))+'</td><td>'+esc(trCategory(tr,classification(labels,r.key)))+'</td></tr>').join('');
      w.document.open();w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+title+'</title><style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}h1{font-size:24px}table{border-collapse:collapse;width:100%}th,td{padding:8px;border-bottom:1px solid #ccc;text-align:left}td{overflow-wrap:anywhere}@media print{button{display:none}}</style></head><body><h1>'+title+'</h1><p>'+esc(source)+' · '+esc(val(t.pro,3))+' km '+E('professionnels','business')+' · '+esc(val(t.private,3))+' km '+E('privés','personal')+' · '+esc(val(t.none,3))+' km '+E('à classer','unclassified')+'</p>'+(rate!==null?'<p>'+E('Montant indicatif','Indicative amount')+' : CHF '+esc(val(t.reimbursement,2))+' ('+esc(val(rate,3))+' CHF/km)</p>':'')+'<p>'+E('Données locales déclaratives : distance GPS, non certifiée.','Local, self-reported GPS distance; not certified.')+'</p><table><thead><tr><th>'+E('Date','Date')+'</th><th>'+E('Trajet','Trip')+'</th><th>km</th><th>'+E('Catégorie','Category')+'</th></tr></thead><tbody>'+table+'</tbody></table><button id="print">'+E('Imprimer / Enregistrer en PDF','Print / Save as PDF')+'</button></body></html>');w.document.close();w.document.getElementById('print').onclick=()=>w.print();w.print();
    } catch(e) {try{w.close();}catch(_){}toast(E('Impression indisponible. Exportez le CSV.','Printing unavailable. Export CSV instead.'));}
  }
  let source='drives', filter='all';
  function mileage() {
    const labels=store.get(LABEL_KEY,{})||{}; let rate=store.get(RATE_KEY,null);if(!finite(rate)||rate<0||rate>20)rate=null;
    const raw=source==='drives'?store.get('routa.drives',[]):store.get('routa.trips',[]), all=records(raw,source);const t=totals(all,labels,rate);
    const shown=all.filter(r=>filter==='all'||classification(labels,r.key)===filter);const sourceName=source==='drives'?tr('Conduite enregistrée','Recorded driving'):tr('Navigation guidée','Guided navigation');
    const options=[['all',tr('Tous','All')],['pro',tr('Professionnels','Business')],['private',tr('Privés','Personal')],['none',tr('À classer','Unclassified')]];
    const html='<p class="muted small">'+E('Choisissez une seule source : un trajet peut exister dans les deux historiques. Les distances GPS ne sont pas certifiées et les trajets guidés peuvent être à pied ou à vélo : vérifiez avant de les classer.','Select one source: a trip can exist in both histories. GPS distances are not certified; guided trips may be walking or cycling: check before classifying.')+'</p>'+ '<label class="field"><span>'+E('Source','Source')+'</span><select id="rkMileageSource"><option value="drives"'+(source==='drives'?' selected':'')+'>'+E('Conduite enregistrée','Recorded driving')+'</option><option value="trips"'+(source==='trips'?' selected':'')+'>'+E('Navigation guidée','Guided navigation')+'</option></select></label>'+ '<div class="card"><div class="grow"><b>'+E('Total professionnel','Business total')+'</b><div class="sub">'+esc(val(t.private,3))+' km '+E('privés','personal')+' · '+esc(val(t.none,3))+' km '+E('à classer','unclassified')+'</div></div><b>'+esc(val(t.pro,3))+' km</b></div>'+ '<label class="field"><span>'+E('Taux de remboursement indicatif (CHF/km, facultatif)','Indicative reimbursement rate (CHF/km, optional)')+'</span><input inputmode="decimal" id="rkMileageRate" value="'+esc(rate===null?'':rate)+'" placeholder="CHF/km"></label><button class="btn soft block" id="rkMileageSaveRate">'+E('Enregistrer le taux','Save rate')+'</button>'+ (rate!==null?'<div class="card"><div class="grow"><b>'+E('Montant indicatif','Indicative amount')+'</b><div class="sub">'+E('Selon votre propre taux, pas un tarif légal.','Using your own rate, not a legal tariff.')+'</div></div><b>CHF '+esc(val(t.reimbursement,2))+'</b></div>':'')+ '<label class="field"><span>'+E('Afficher et exporter','Display and export')+'</span><select id="rkMileageFilter">'+options.map(([k,l])=>'<option value="'+k+'"'+(k===filter?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'+ (shown.length?shown.map((r,i)=>'<div class="card"><div class="grow"><b>'+esc(r.name||tr('Trajet','Trip'))+'</b><div class="sub">'+esc(new Date(r.ts).toLocaleString(locale()))+' · '+esc(val(r.km,3))+' km'+(r.min!==null?' · '+esc(Math.round(r.min))+' min':'')+'</div><label class="field"><span>'+E('Catégorie','Category')+'</span><select data-mile="'+i+'">'+['none','private','pro'].map(k=>'<option value="'+k+'"'+(classification(labels,r.key)===k?' selected':'')+'>'+esc(trCategory(tr,k))+'</option>').join('')+'</select></label></div></div>').join(''):'<p class="muted small">'+E('Aucun trajet correspondant.','No matching trips.')+'</p>')+ '<button class="btn primary block" id="rkMileageCsv"'+(!shown.length?' disabled':'')+'>'+E('Exporter CSV','Export CSV')+'</button><button class="btn soft block" id="rkMileagePrint"'+(!shown.length?' disabled':'')+'>'+E('Imprimer / PDF si disponible','Print / PDF if available')+'</button><p class="muted small">'+E('Tout reste sur cet appareil ; seul un export volontaire partage les données.','Everything stays on this device; only voluntary exports share data.')+'</p>';
    const b=openSheet(tr('Carnet kilométrique','Mileage log'),html,'rk-mileage');
    b.querySelector('#rkMileageSource').onchange=e=>{source=e.target.value;filter='all';mileage();};b.querySelector('#rkMileageFilter').onchange=e=>{filter=e.target.value;mileage();};
    b.querySelector('#rkMileageSaveRate').onclick=()=>{try{const v=validRate(b.querySelector('#rkMileageRate').value);if(!checkedSave(RATE_KEY,v))throw Error('storage');mileage();}catch(e){toast(E('Taux invalide (0 à 20 CHF/km) ou stockage indisponible.','Invalid rate (0–20 CHF/km) or storage unavailable.'));}};
    b.querySelectorAll('[data-mile]').forEach(x=>{x.onchange=()=>{const r=shown[Number(x.dataset.mile)];if(!r)return;const latest=store.get(LABEL_KEY,{})||{};latest[r.key]=x.value;if(!checkedSave(LABEL_KEY,latest))toast(E('Enregistrement impossible.','Could not save.'));mileage();};});
    b.querySelector('#rkMileageCsv').onclick=()=>download('ROUTACK-km-'+source+'-'+localDay(Date.now())+'.csv',csvReport(shown,labels,rate,tr,sourceName,locale()),'text/csv;charset=utf-8');
    b.querySelector('#rkMileagePrint').onclick=()=>printMileage(shown,labels,rate,sourceName);
  }
  let imported=[],selected=0,request=0;
  function gpx() {
    const cur=routeItem(S), i=imported[selected];
    const html='<p class="muted small">'+E('Importez un GPX pour visualiser son tracé. Un GPX ne contient pas forcément les instructions de guidage : cet aperçu ne lance aucune navigation. Les données restent sur cet appareil.','Import a GPX to preview its geometry. A GPX may not contain directions: this preview does not start navigation. Data stays on this device.')+'</p><label class="field"><span>'+E('Fichier GPX (2 Mo, 10 000 points maximum)','GPX file (2 MB, 10,000 points max)')+'</span><input id="rkGpxImport" type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml"></label>'+ (imported.length?'<label class="field"><span>'+E('Choisir un itinéraire ou une trace','Select a route or track')+'</span><select id="rkGpxSelect">'+imported.map((j,n)=>'<option value="'+n+'"'+(n===selected?' selected':'')+'>'+esc((j.kind==='route'?tr('Itinéraire','Route'):tr('Trace','Track'))+' · '+(j.name||('#'+(n+1))))+'</option>').join('')+'</select></label><div class="card"><div class="grow"><b>'+esc(i.name||tr('Sans nom','Unnamed'))+'</b><div class="sub">'+esc(i.points)+' '+E('points','points')+' · '+esc(i.segments.length)+' '+E('segments','segments')+'</div>'+diagram(i)+'<p class="muted small">'+E('Aperçu schématique, sans carte ni instructions.','Schematic preview, without map or instructions.')+'</p></div></div><button class="btn soft block" id="rkGpxSave">'+E('Exporter cette géométrie','Export this geometry')+'</button><button class="btn ghost block" id="rkGpxClear">'+E('Retirer le fichier importé','Remove imported file')+'</button>':'')+'<button class="btn primary block" id="rkGpxActive"'+(!cur?' disabled':'')+'>'+E('Exporter le trajet actuel (trace GPX)','Export current route (GPX track)')+'</button>'+(!cur?'<p class="muted small">'+E('Calculez un itinéraire avant de l’exporter.','Calculate a route before exporting.')+'</p>':'');
    const b=openSheet(tr('Import / export GPX','GPX import / export'),html,'rk-gpx');
    b.querySelector('#rkGpxImport').onchange=async e=>{const file=e.target.files&&e.target.files[0], id=++request;if(!file)return;try{if(file.size>MAX_BYTES)throw Error('size');const items=fromGPX(await file.text(),DOMParser);if(id!==request||S.sheetView!=='rk-gpx')return;imported=items;selected=0;gpx();}catch(err){if(id===request&&S.sheetView==='rk-gpx')toast(E('GPX invalide, vide ou trop volumineux.','Invalid, empty or oversized GPX.'));}};
    if(i){b.querySelector('#rkGpxSelect').onchange=e=>{selected=Number(e.target.value);gpx();};b.querySelector('#rkGpxSave').onclick=()=>download('ROUTACK-'+i.kind+'.gpx',toGPX(i),'application/gpx+xml');b.querySelector('#rkGpxClear').onclick=()=>{request++;imported=[];selected=0;gpx();};}
    b.querySelector('#rkGpxActive').onclick=()=>{const r=routeItem(S);if(r)download('ROUTACK-trajet.gpx',toGPX(r),'application/gpx+xml');else toast(E('Aucun itinéraire valide.','No valid route.'));};
  }
  Z.mileage=mileage;Z.gpx=gpx;
})(typeof window!=='undefined'?window:globalThis);
