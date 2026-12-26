/* ROUTACK — heure de départ et fiche trajet. Réutilise les composants existants. */
(function () {
'use strict';
const W = typeof window === 'undefined' ? null : window;
const A = W && W.ROUTA;
const num = (v, min, max) => {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
function localDate(value) {
  const m = String(value || '').match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/);
  if (!m) return null;
  const [,yy,mm,dd,hh,mi] = m; const y=+yy, mo=+mm, d=+dd, h=+hh, i=+mi;
  if (y < 1970 || y > 9999) return null;
  const dt = new Date(y, mo - 1, d, h, i, 0, 0);
  return dt.getFullYear()===y && dt.getMonth()===mo-1 && dt.getDate()===d && dt.getHours()===h && dt.getMinutes()===i ? dt : null;
}
function localValue(d) {
  const p = x => String(x).padStart(2,'0');
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());
}
function departure(value, minutes, pauses, buffer, now) {
  const arrival = localDate(value), travel = num(minutes,1,10080), pause=num(pauses,0,10080), margin=num(buffer,0,1440);
  if (!arrival || travel===null || pause===null || margin===null) return null;
  const timestamp=arrival.getTime()-(travel+pause+margin)*60000;
  return {arrival, date:new Date(timestamp), late:timestamp<now, total:travel+pause+margin};
}
function routeInfo(S) {
  const nav = S.nav, snap = nav || S.preview, R = snap && snap.R;
  if (!R) return null;
  let meters=num(R.total,0,100000000), seconds=num(R.duration,0,604800);
  if (nav) {
    const rem=nav.car && num(nav.car.remaining,0,100000000), remTime=nav.car && num(nav.car.remTime,0,604800);
    if (rem!=null) meters=rem;
    else if (meters!=null && Number.isFinite(nav.along)) meters=Math.max(0,meters-nav.along);
    if (remTime!=null) seconds=remTime;
    else if (seconds!=null && Number(R.total)>0 && meters!=null) seconds*=meters/Number(R.total);
  }
  return {R,dest:snap.dest||{},meters,seconds,active:!!nav,
    traffic:!!R.tomtom,delay:num(R.trafficDelay,0,604800),fallback:!!R.fallback};
}
function estimates(km, budget, pause, available, minutes) {
  const d=num(km,0,100000), cost=num(budget,0,1000000), rest=num(pause,0,10080), range=num(available,0,100000), travel=num(minutes,0,10080);
  return {km:d,budget:cost,pause:rest,total:travel==null||rest==null?null:travel+rest,remaining:d==null||range==null?null:range-d};
}
if (typeof module !== 'undefined' && module.exports) module.exports={num,localDate,localValue,departure,routeInfo,estimates};
if (!A) return;
const Z=W.ROUTA_ADDONS||(W.ROUTA_ADDONS=Object.create(null));
const {S,esc,fmtDur,fmtDist,openSheet,toast}=A;
const X=()=>W.ROUTA_X || {};
const L = {"À utiliser à l’arrêt.":["Yalnızca araç dururken kullan.","Nur im Stillstand verwenden.","Usa solo a veicolo fermo.","Utiliza apenas com o veículo parado.","Utiliza solo con el vehículo detenido.","Përdore vetëm kur je i ndalur.","Koristi samo dok vozilo miruje."],
"Durée saisie manuellement.":["Elle girilen sürüş süresi.","Manuell eingegebene Fahrdauer.","Durata inserita manualmente.","Duração introduzida manualmente.","Duración introducida manualmente.","Kohëzgjatja e futur manualisht.","Ručno uneto trajanje vožnje."],
"Durée du dernier calcul avec trafic ; pas une prévision à l’heure du départ.":["Son hesaplamadaki trafik dahil süre; kalkış saati için tahmin değildir.","Dauer der letzten Berechnung mit Verkehr; keine Prognose zur Abfahrtszeit.","Durata dell'ultimo calcolo con traffico; non è una previsione all'ora di partenza.","Duração do último cálculo com trânsito; não é uma previsão para a hora de partida.","Duración del último cálculo con tráfico; no es una previsión para la hora de salida.","Kohëzgjatja e llogaritjes së fundit me trafik; jo parashikim për orën e nisjes.","Trajanje poslednjeg proračuna sa saobraćajem; nije prognoza za vreme polaska."],
"Durée du dernier calcul, sans trafic en direct.":["Son hesaplamadaki süre, canlı trafik olmadan.","Dauer der letzten Berechnung ohne Live-Verkehr.","Durata dell'ultimo calcolo, senza traffico in tempo reale.","Duração do último cálculo, sem trânsito em tempo real.","Duración del último cálculo, sin tráfico en tiempo real.","Kohëzgjatja e llogaritjes së fundit, pa trafik në kohë reale.","Trajanje poslednjeg proračuna, bez podataka o saobraćaju uživo."],
"Arriver à une heure précise":["Belirli bir saatte var","Zu einer bestimmten Uhrzeit ankommen","Arrivare a un'ora precisa","Chegar a uma hora específica","Llegar a una hora concreta","Mbërrij në një orë të caktuar","Stigni u određeno vreme"],
"Indique l’heure d’arrivée souhaitée dans le fuseau horaire de ce téléphone. En cas de changement de fuseau, convertis-la avant le calcul.":["İstenen varış saatini bu telefonun saat diliminde gir. Saat dilimi değişiyorsa hesaplamadan önce saati dönüştür.","Gib die gewünschte Ankunftszeit in der Zeitzone dieses Telefons ein. Rechne sie bei einem Zeitzonenwechsel vorab um.","Inserisci l'ora di arrivo desiderata nel fuso orario del telefono. Se cambi fuso, convertila prima del calcolo.","Introduz a hora de chegada desejada no fuso horário deste telefone. Se mudares de fuso, converte-a primeiro.","Indica la hora de llegada deseada en la zona horaria de este teléfono. Si cambias de zona horaria, conviértela antes del cálculo.","Shëno orën e dëshiruar të mbërritjes në zonën kohore të këtij telefoni. Nëse ndryshon zonën kohore, konvertoje para llogaritjes.","Unesi željeno vreme dolaska u vremenskoj zoni ovog telefona. Ako menjaš vremensku zonu, preračunaj ga pre računanja."],
"Destination":["Varış noktası","Ziel","Destinazione","Destino","Destino","Destinacioni","Odredište"],
"Date et heure d’arrivée":["Varış tarihi ve saati","Ankunftsdatum und -zeit","Data e ora di arrivo","Data e hora de chegada","Fecha y hora de llegada","Data dhe ora e mbërritjes","Datum i vreme dolaska"],
"Durée de conduite (min)":["Sürüş süresi (dk)","Fahrzeit (Min.)","Tempo di guida (min)","Tempo de condução (min)","Tiempo de conducción (min)","Koha e drejtimit (min)","Vreme vožnje (min)"],
"Pauses prévues (min)":["Planlanan molalar (dk)","Geplante Pausen (Min.)","Pause previste (min)","Pausas previstas (min)","Pausas previstas (min)","Pushimet e planifikuara (min)","Planirane pauze (min)"],
"Marge de sécurité (min)":["Ek süre (dk)","Zeitpuffer (Min.)","Margine di sicurezza (min)","Margem de segurança (min)","Margen de seguridad (min)","Kohë rezervë (min)","Vremenska rezerva (min)"],
"Les conditions peuvent évoluer ; recalcule le trajet avant de partir.":["Koşullar değişebilir; yola çıkmadan önce rotayı yeniden hesapla.","Die Bedingungen können sich ändern; berechne die Route vor der Abfahrt neu.","Le condizioni possono cambiare; ricalcola il percorso prima di partire.","As condições podem mudar; recalcula o percurso antes de partir.","Las condiciones pueden cambiar; vuelve a calcular la ruta antes de salir.","Kushtet mund të ndryshojnë; rillogarit itinerarin para nisjes.","Uslovi se mogu promeniti; ponovo izračunaj rutu pre polaska."],
"Calculer":["Hesapla","Berechnen","Calcola","Calcular","Calcular","Llogarit","Izračunaj"],
"Vérifie la date et les durées saisies.":["Girilen tarihi ve süreleri kontrol et.","Überprüfe das Datum und die eingegebenen Zeiten.","Verifica la data e le durate inserite.","Verifica a data e as durações introduzidas.","Comprueba la fecha y las duraciones introducidas.","Kontrollo datën dhe kohëzgjatjet e futura.","Proveri datum i uneta trajanja."],
"Départ conseillé":["Önerilen kalkış","Empfohlene Abfahrt","Partenza consigliata","Partida recomendada","Salida recomendada","Nisja e rekomanduar","Preporučeni polazak"],
"Durée totale (pauses et marge comprises)":["Toplam süre (molalar ve ek süre dahil)","Gesamtzeit (inkl. Pausen und Puffer)","Durata totale (pause e margine inclusi)","Duração total (incluindo pausas e margem)","Duración total (incluidas pausas y margen)","Koha totale (me pushimet dhe rezervën)","Ukupno vreme (sa pauzama i rezervom)"],
"L’heure de départ conseillée est passée. Tu risques d’arriver en retard avec ces hypothèses.":["Önerilen kalkış saati geçti. Bu varsayımlarla geç kalabilirsin.","Die empfohlene Abfahrtszeit ist vorbei. Unter diesen Annahmen könntest du zu spät ankommen.","L'ora di partenza consigliata è passata. Con queste ipotesi potresti arrivare in ritardo.","A hora de partida recomendada já passou. Com estes dados, podes chegar atrasado.","La hora de salida recomendada ya pasó. Con estos supuestos podrías llegar tarde.","Ora e rekomanduar e nisjes ka kaluar. Me këto supozime mund të mbërrish me vonesë.","Preporučeno vreme polaska je prošlo. Uz ove pretpostavke možeš zakasniti."],
"Estimation indicative, sans garantie d’heure d’arrivée.":["Yaklaşık tahmin; varış saati garantisi yoktur.","Richtwert ohne Garantie der Ankunftszeit.","Stima indicativa, senza garanzia sull'ora di arrivo.","Estimativa indicativa, sem garantia da hora de chegada.","Estimación orientativa, sin garantía de hora de llegada.","Vlerësim orientues, pa garanci për orën e mbërritjes.","Orijentaciona procena, bez garancije vremena dolaska."],
"Calcul avec trafic, retard non disponible.":["Trafikle hesaplandı; gecikme bilgisi yok.","Mit Verkehr berechnet; Verzögerung nicht verfügbar.","Calcolato con traffico; ritardo non disponibile.","Calculado com trânsito; atraso indisponível.","Calculado con tráfico; retraso no disponible.","Llogaritur me trafik; vonesa nuk është e disponueshme.","Izračunato sa saobraćajem; kašnjenje nije dostupno."],
"Au dernier calcul : retard estimé ":["Son hesaplamada tahmini gecikme: ","Letzte Berechnung: geschätzte Verzögerung: ","Ultimo calcolo: ritardo stimato: ","Último cálculo: atraso estimado: ","Último cálculo: retraso estimado: ","Llogaritja e fundit: vonesa e vlerësuar: ","Poslednji proračun: procenjeno kašnjenje: "],
"Pas de trafic en direct dans ce calcul.":["Bu hesaplamada canlı trafik verisi yok.","Keine Live-Verkehrsdaten in dieser Berechnung.","Nessun traffico in tempo reale in questo calcolo.","Sem trânsito em tempo real neste cálculo.","Sin tráfico en tiempo real en este cálculo.","Pa trafik në kohë reale në këtë llogaritje.","Bez podataka o saobraćaju uživo u ovom proračunu."],
"Aucun itinéraire calculé.":["Hesaplanmış rota yok.","Keine Route berechnet.","Nessun percorso calcolato.","Nenhum percurso calculado.","Ninguna ruta calculada.","Asnjë itinerar i llogaritur.","Nema izračunate rute."],
"éviter les péages":["ücretli yollardan kaçın","Mautstraßen vermeiden","evitare i pedaggi","evitar portagens","evitar peajes","shmang rrugët me pagesë","izbegni putarine"],
"éviter les autoroutes":["otoyollardan kaçın","Autobahnen vermeiden","evitare le autostrade","evitar autoestradas","evitar autopistas","shmang autostradat","izbegni autopute"],
"éviter les vignettes":["vinyet gerektiren yollardan kaçın","Vignettenpflicht vermeiden","evitare le vignette","evitar vinhetas","evitar viñetas","shmang vinjetat","izbegni vinjete"],
"Attention : trajet voiture de secours, restrictions poids lourd non prises en compte.":["Dikkat: alternatif otomobil rotası, ağır taşıt kısıtlamaları hesaba katılmadı.","Achtung: Pkw-Ersatzroute, Lkw-Beschränkungen nicht berücksichtigt.","Attenzione: percorso auto alternativo; restrizioni per veicoli pesanti non considerate.","Atenção: percurso alternativo para automóveis; restrições de pesados não consideradas.","Atención: ruta alternativa para turismos; no se tienen en cuenta las restricciones de vehículos pesados.","Kujdes: itinerar alternativ për makina; kufizimet për mjetet e rënda nuk janë marrë parasysh.","Pažnja: zamenska ruta za automobile; ograničenja za teška vozila nisu uračunata."],
"Vérifie les limites de hauteur, poids et accès sur le trajet. La signalisation fait foi.":["Güzergâhtaki yükseklik, ağırlık ve giriş sınırlarını kontrol et. Trafik levhaları esas alınır.","Prüfe Höhen-, Gewichts- und Zufahrtsbeschränkungen auf der Route. Die Beschilderung ist maßgeblich.","Verifica i limiti di altezza, peso e accesso lungo il percorso. Fa fede la segnaletica.","Verifica os limites de altura, peso e acesso no percurso. Prevalece a sinalização.","Comprueba los límites de altura, peso y acceso en la ruta. Prevalece la señalización.","Kontrollo kufizimet e lartësisë, peshës dhe hyrjes në itinerar. Shenjat rrugore kanë përparësi.","Proveri ograničenja visine, težine i pristupa na ruti. Saobraćajni znaci su merodavni."],
"Les fermetures, péages et restrictions peuvent évoluer : vérifie la signalisation.":["Yol kapanmaları, ücretler ve kısıtlamalar değişebilir: levhaları kontrol et.","Sperrungen, Maut und Beschränkungen können sich ändern: beachte die Beschilderung.","Chiusure, pedaggi e restrizioni possono cambiare: verifica la segnaletica.","Encerramentos, portagens e restrições podem mudar: verifica a sinalização.","Los cierres, peajes y restricciones pueden cambiar: comprueba la señalización.","Mbylljet, pagesat dhe kufizimet mund të ndryshojnë: kontrollo shenjat rrugore.","Zatvaranja, putarine i ograničenja se mogu promeniti: proveri signalizaciju."],
"Fiche trajet avant départ":["Yola çıkmadan önce yolculuk özeti","Fahrtübersicht vor der Abfahrt","Scheda viaggio prima della partenza","Ficha de viagem antes da partida","Ficha de viaje antes de salir","Përmbledhja e udhëtimit para nisjes","Pregled putovanja pre polaska"],
"Prépare ton trajet à l’arrêt. Les valeurs saisies ici sont indicatives et ne modifient pas la navigation.":["Araç dururken yolculuğunu hazırla. Burada girilen değerler yaklaşıktır ve navigasyonu değiştirmez.","Plane die Fahrt im Stillstand. Die Eingaben sind Richtwerte und ändern die Navigation nicht.","Prepara il viaggio da fermo. I valori inseriti sono indicativi e non modificano la navigazione.","Prepara a viagem com o veículo parado. Os valores são indicativos e não alteram a navegação.","Prepara el viaje con el vehículo detenido. Los valores son orientativos y no modifican la navegación.","Përgatit udhëtimin kur je i ndalur. Vlerat e futura janë orientuese dhe nuk ndryshojnë navigimin.","Pripremi putovanje dok vozilo miruje. Unete vrednosti su orijentacione i ne menjaju navigaciju."],
"Itinéraire actuel":["Mevcut rota","Aktuelle Route","Percorso attuale","Percurso atual","Ruta actual","Itinerari aktual","Trenutna ruta"],
"Distance restante":["Kalan mesafe","Reststrecke","Distanza rimanente","Distância restante","Distancia restante","Distanca e mbetur","Preostala udaljenost"],
"Distance":["Mesafe","Entfernung","Distanza","Distância","Distancia","Distanca","Udaljenost"],
"Durée restante estimée":["Tahmini kalan süre","Geschätzte Restdauer","Durata residua stimata","Duração restante estimada","Duración restante estimada","Kohëzgjatja e mbetur e vlerësuar","Procenjeno preostalo vreme"],
"Durée estimée":["Tahmini süre","Geschätzte Dauer","Durata stimata","Duração estimada","Duración estimada","Kohëzgjatja e vlerësuar","Procenjeno trajanje"],
"Calcule d’abord un itinéraire ou renseigne les données manuellement.":["Önce bir rota hesapla veya bilgileri elle gir.","Berechne zuerst eine Route oder gib die Daten manuell ein.","Calcola prima un percorso o inserisci i dati manualmente.","Calcula primeiro um percurso ou introduz os dados manualmente.","Calcula primero una ruta o introduce los datos manualmente.","Llogarit fillimisht një itinerar ose fut të dhënat manualisht.","Prvo izračunaj rutu ili ručno unesi podatke."],
"Trafic":["Trafik","Verkehr","Traffico","Trânsito","Tráfico","Trafiku","Saobraćaj"],
"Préférences actuelles de calcul (à vérifier sur le trajet)":["Mevcut rota tercihleri (güzergâhta doğrula)","Aktuelle Routenoptionen (auf der Strecke prüfen)","Preferenze attuali del percorso (da verificare lungo il tragitto)","Preferências atuais do percurso (a verificar durante a viagem)","Preferencias actuales de ruta (compruébalas durante el trayecto)","Preferencat aktuale të itinerarit (kontrolloji gjatë udhëtimit)","Trenutne postavke rute (proveri na putu)"],
"Météo : consulte les conditions avant de partir.":["Hava durumu: yola çıkmadan önce koşulları kontrol et.","Wetter: prüfe die Bedingungen vor der Abfahrt.","Meteo: controlla le condizioni prima di partire.","Meteorologia: verifica as condições antes de partir.","Tiempo: consulta las condiciones antes de salir.","Moti: kontrollo kushtet para nisjes.","Vreme: proveri uslove pre polaska."],
"Distance à parcourir (km)":["Gidilecek mesafe (km)","Zu fahrende Strecke (km)","Distanza da percorrere (km)","Distância a percorrer (km)","Distancia por recorrer (km)","Distanca për t'u përshkuar (km)","Udaljenost za prelazak (km)"],
"Budget estimé (dans ta devise)":["Tahmini bütçe (kendi para biriminde)","Geschätztes Budget (in deiner Währung)","Budget stimato (nella tua valuta)","Orçamento estimado (na tua moeda)","Presupuesto estimado (en tu moneda)","Buxheti i vlerësuar (në monedhën tënde)","Procenjeni budžet (u tvojoj valuti)"],
"Autonomie disponible estimée (km, facultatif)":["Tahmini mevcut menzil (km, isteğe bağlı)","Geschätzte verfügbare Reichweite (km, optional)","Autonomia disponibile stimata (km, facoltativa)","Autonomia disponível estimada (km, opcional)","Autonomía disponible estimada (km, opcional)","Autonomia e disponueshme e vlerësuar (km, opsionale)","Procenjeni raspoloživi domet (km, opciono)"],
"Calculer le récapitulatif":["Özeti hesapla","Übersicht berechnen","Calcola il riepilogo","Calcular o resumo","Calcular el resumen","Llogarit përmbledhjen","Izračunaj pregled"],
"À vérifier avant le départ":["Yola çıkmadan önce kontrol et","Vor der Abfahrt prüfen","Da verificare prima della partenza","Verificar antes de partir","Comprueba antes de salir","Kontrollo para nisjes","Proveri pre polaska"],
"Vérifie les distances, durées et montants saisis.":["Girilen mesafeleri, süreleri ve tutarları kontrol et.","Überprüfe die eingegebenen Entfernungen, Zeiten und Beträge.","Verifica distanze, durate e importi inseriti.","Verifica as distâncias, durações e montantes introduzidos.","Comprueba las distancias, duraciones e importes introducidos.","Kontrollo distancat, kohëzgjatjet dhe shumat e futura.","Proveri unete udaljenosti, trajanja i iznose."],
"Temps total prévu":["Tahmini toplam süre","Voraussichtliche Gesamtzeit","Tempo totale previsto","Tempo total previsto","Tiempo total previsto","Koha totale e parashikuar","Očekivano ukupno vreme"],
"Budget saisi":["Girilen bütçe","Eingegebenes Budget","Budget inserito","Orçamento introduzido","Presupuesto introducido","Buxheti i futur","Uneti budžet"],
"Non renseigné":["Belirtilmedi","Nicht angegeben","Non indicato","Não indicado","No indicado","Nuk është shënuar","Nije uneto"],
"Autonomie restante théorique":["Teorik kalan menzil","Theoretische Restreichweite","Autonomia residua teorica","Autonomia restante teórica","Autonomía restante teórica","Autonomia teorike e mbetur","Teorijski preostali domet"],
"Autonomie insuffisante ou sans réserve. Prévois un arrêt avant de partir.":["Menzil yetersiz veya rezerv yok. Yola çıkmadan önce bir mola planla.","Reichweite unzureichend oder ohne Reserve. Plane vor der Abfahrt einen Stopp.","Autonomia insufficiente o senza riserva. Pianifica una sosta prima di partire.","Autonomia insuficiente ou sem reserva. Planeia uma paragem antes de partir.","Autonomía insuficiente o sin reserva. Planifica una parada antes de salir.","Autonomi e pamjaftueshme ose pa rezervë. Planifiko një ndalesë para nisjes.","Domet nije dovoljan ili nema rezerve. Planiraj zaustavljanje pre polaska."],
"Ce calcul simple ne tient pas compte du relief, du froid, de la vitesse ni de la charge. Garde une marge suffisante.":["Bu basit hesap arazi eğimini, soğuğu, hızı veya yükü içermez. Yeterli menzil payı bırak.","Diese einfache Berechnung berücksichtigt weder Gelände noch Kälte, Geschwindigkeit oder Beladung. Plane ausreichend Reserve ein.","Questo calcolo semplice non tiene conto di pendenze, freddo, velocità o carico. Mantieni un margine sufficiente.","Este cálculo simples não considera relevo, frio, velocidade nem carga. Mantém uma margem suficiente.","Este cálculo sencillo no tiene en cuenta el relieve, el frío, la velocidad ni la carga. Deja un margen suficiente.","Kjo llogaritje e thjeshtë nuk merr parasysh relievin, të ftohtin, shpejtësinë ose ngarkesën. Mbaj rezervë të mjaftueshme.","Ovaj jednostavan proračun ne uzima u obzir teren, hladnoću, brzinu ni teret. Ostavi dovoljnu rezervu."],
"Météo détaillée sur le trajet":["Rota boyunca ayrıntılı hava durumu","Detailliertes Wetter auf der Route","Meteo dettagliato sul percorso","Meteorologia detalhada no percurso","Tiempo detallado en la ruta","Moti i detajuar në itinerar","Detaljna prognoza duž rute"],
"Autonomie sur ce trajet":["Bu rotada menzil","Reichweite auf dieser Route","Autonomia su questo percorso","Autonomia neste percurso","Autonomía en esta ruta","Autonomia në këtë itinerar","Domet na ovoj ruti"],
"Pauses conseillées sur le trajet":["Rotada önerilen molalar","Empfohlene Pausen auf der Route","Pause consigliate sul percorso","Pausas recomendadas no percurso","Pausas recomendadas en la ruta","Pushime të rekomanduara në itinerar","Preporučene pauze na ruti"],
"Carburant ou charge ; marge suffisante":["Yakıt veya şarj; yeterli rezerv","Kraftstoff oder Ladestand; ausreichende Reserve","Carburante o carica; riserva sufficiente","Combustível ou carga; reserva suficiente","Combustible o carga; reserva suficiente","Karburanti ose karikimi; rezervë e mjaftueshme","Gorivo ili baterija; dovoljna rezerva"],
"Documents et restrictions applicables":["Belgeler ve geçerli kısıtlamalar","Dokumente und geltende Beschränkungen","Documenti e restrizioni applicabili","Documentos e restrições aplicáveis","Documentos y restricciones aplicables","Dokumentet dhe kufizimet në fuqi","Dokumenta i važeća ograničenja"],
"Météo et pauses prévues":["Hava durumu ve planlanan molalar","Wetter und geplante Pausen","Meteo e pause previste","Meteorologia e pausas previstas","Tiempo y pausas previstas","Moti dhe pushimet e planifikuara","Vreme i planirane pauze"]};
const langs=['tr','de','it','pt','es','sq','sr'];
const T=(fr,en)=>{
  const lang=(A.I18N&&A.I18N.lang)||'fr';
  if(lang==='fr')return fr;
  if(lang==='en')return en;
  const i=langs.indexOf(lang);
  return i>=0&&Object.prototype.hasOwnProperty.call(L,fr)?L[fr][i]:(A.I18N&&A.I18N.t?A.I18N.t(fr):fr);
};
const locale=()=>A.I18N&&A.I18N.lang==='sr'?'sr-Latn':(A.I18N&&A.I18N.lang)||'fr';
const E=(fr,en)=>esc(T(fr,en));
const h=(label,id,type,value='',props='')=>'<label class="field" for="'+id+'"><span>'+esc(label)+'</span><input id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+props+'></label>';
const n=(label,id,value='',min=0,max=10080,step=1)=>h(label,id,'number',value,'inputmode="decimal" min="'+min+'" max="'+max+'" step="'+step+'"');
const v=(b,id)=>b.querySelector('#'+id).value;
const banner=(text,warn=false)=>'<div class="banner'+(warn?' warnb':'')+'"><span>'+esc(text)+'</span></div>';
const card=(label,value)=>'<div class="card"><div class="grow"><b>'+esc(label)+'</b><div class="sub">'+esc(value)+'</div></div></div>';
const link=(id,fr,en)=>'<button class="btn soft block" id="'+id+'">'+E(fr,en)+'</button>';
function forbidMoving(){
  if ((Number(S.speed)||0)>1.5) { toast(T('À utiliser à l’arrêt.','Use only when stopped.')); return true; }
  return false;
}
function sourceText(r){
  if (!r || r.seconds==null) return T('Durée saisie manuellement.','Manually entered travel time.');
  if (r.traffic) return T('Durée du dernier calcul avec trafic ; pas une prévision à l’heure du départ.','Duration from last calculation with traffic; not a departure-time forecast.');
  return T('Durée du dernier calcul, sans trafic en direct.','Duration from last calculation, without live traffic.');
}
function arrivalSheet(){
  if(forbidMoving()) return;
  const r=routeInfo(S), min=r&&r.seconds!=null?Math.max(1,Math.ceil(r.seconds/60)):'';
  const initial=new Date(Date.now()+((Number(min)||60)+30)*60000);
  // Round upward to next whole minute, never silently truncate the proposed time.
  initial.setTime(Math.ceil(initial.getTime()/60000)*60000);
  const b=openSheet(T('Arriver à une heure précise','Arrive at a specific time'),
    '<p class="muted small">'+E('Indique l’heure d’arrivée souhaitée dans le fuseau horaire de ce téléphone. En cas de changement de fuseau, convertis-la avant le calcul.','Enter your desired arrival time in this phone’s time zone. Convert it first if travelling across time zones.')+'</p>'+
    (r&&r.dest.name?card(T('Destination','Destination'),r.dest.name):'')+
    h(T('Date et heure d’arrivée','Arrival date and time'),'adAt','datetime-local',localValue(initial),'required')+
    n(T('Durée de conduite (min)','Driving time (min)'),'adTravel',min,1)+
    n(T('Pauses prévues (min)','Planned stops (min)'),'adPause',0)+
    n(T('Marge de sécurité (min)','Extra buffer (min)'),'adBuffer',15,0,1440)+
    '<p class="muted small">'+esc(sourceText(r))+' '+E('Les conditions peuvent évoluer ; recalcule le trajet avant de partir.','Conditions may change; calculate the route again before leaving.')+'</p>'+
    '<button class="btn block" id="adCalc">'+E('Calculer','Calculate')+'</button><div id="adResult" aria-live="polite"></div>','addon-arriveby');
  b.querySelector('#adCalc').onclick=()=>{
    const result=departure(v(b,'adAt'),v(b,'adTravel'),v(b,'adPause'),v(b,'adBuffer'),Date.now()), out=b.querySelector('#adResult');
    if(!result){out.innerHTML=banner(T('Vérifie la date et les durées saisies.','Check the date and entered durations.'),true);return;}
    const date=result.date.toLocaleString(locale(),{dateStyle:'medium',timeStyle:'short'});
    out.innerHTML=card(T('Départ conseillé','Suggested departure'),date)+card(T('Durée totale (pauses et marge comprises)','Total allowance (stops and buffer included)'),fmtDur(result.total*60))+
      (result.late?banner(T('L’heure de départ conseillée est passée. Tu risques d’arriver en retard avec ces hypothèses.','The suggested departure time has passed. You may arrive late with these assumptions.'),true):'')+
      '<p class="muted small">'+E('Estimation indicative, sans garantie d’heure d’arrivée.','Indicative estimate, with no guarantee of arrival time.')+'</p>';
  };
}
function preflightSheet(){
  if(forbidMoving())return;
  const r=routeInfo(S), x=X(), mode=r&&r.R.mode||S.mode||'car';
  const km=r&&r.meters!=null?Math.round(r.meters/100)/10:'';
  const min=r&&r.seconds!=null?Math.ceil(r.seconds/60):'';
  const vehicle=A.veh?A.veh():null;
  const traffic=r?(r.traffic?(r.delay==null?T('Calcul avec trafic, retard non disponible.','Calculated with traffic; delay unavailable.'):T('Au dernier calcul : retard estimé ','At last calculation: estimated delay ')+(r.delay?fmtDur(r.delay):'0 min')):T('Pas de trafic en direct dans ce calcul.','No live traffic in this calculation.')):T('Aucun itinéraire calculé.','No calculated route.');
  const opts=x.opts||{};
  const avoidance = mode==='car'&&r&&r.R.tomtom ? [
    opts.tolls&&T('éviter les péages','avoid tolls'),opts.motorways&&T('éviter les autoroutes','avoid motorways'),opts.vignette&&T('éviter les vignettes','avoid vignettes')
  ].filter(Boolean).join(' · ') : '';
  const restriction=vehicle&&vehicle.heavy&&mode==='car' ?
    (r&&r.fallback?T('Attention : trajet voiture de secours, restrictions poids lourd non prises en compte.','Warning: fallback car route; heavy vehicle restrictions not included.'):T('Vérifie les limites de hauteur, poids et accès sur le trajet. La signalisation fait foi.','Check height, weight and access limits on the route. Road signs take precedence.')) :
    T('Les fermetures, péages et restrictions peuvent évoluer : vérifie la signalisation.','Closures, tolls and restrictions may change: check road signs.');
  const okWeather=r&&!r.active&&typeof x.routeWeatherDetail==='function'&&r.R.coords&&r.R.coords.length>1;
  const okRange=r&&!r.active&&mode==='car'&&typeof x.rangeAssist==='function'&&r.R.coords&&r.R.coords.length>1;
  const okBreak=r&&!r.active&&mode==='car'&&typeof x.smartBreaks==='function'&&r.R.coords&&r.R.coords.length>1;
  const b=openSheet(T('Fiche trajet avant départ','Before-departure trip sheet'),
    '<p class="muted small">'+E('Prépare ton trajet à l’arrêt. Les valeurs saisies ici sont indicatives et ne modifient pas la navigation.','Prepare your trip while stopped. These entries are estimates and do not change navigation.')+'</p>'+
    (r?card(T('Destination','Destination'),r.dest.name||T('Itinéraire actuel','Current route'))+
      card((r.active?T('Distance restante','Remaining distance'):T('Distance','Distance')),r.meters==null?'–':fmtDist(r.meters))+
      card((r.active?T('Durée restante estimée','Estimated remaining duration'):T('Durée estimée','Estimated duration')),r.seconds==null?'–':fmtDur(r.seconds)):'<p class="muted small">'+E('Calcule d’abord un itinéraire ou renseigne les données manuellement.','Calculate a route first or enter details manually.')+'</p>')+
    card(T('Trafic','Traffic'),traffic)+
    (avoidance?card(T('Préférences actuelles de calcul (à vérifier sur le trajet)','Current route preferences (check the route)'),avoidance):'')+
    banner(restriction,!!(r&&r.fallback&&vehicle&&vehicle.heavy))+
    (okWeather?link('pfWeather','Météo détaillée sur le trajet','Detailed route weather'):'<p class="muted small">'+E('Météo : consulte les conditions avant de partir.','Weather: check conditions before departure.')+'</p>')+
    (okRange?link('pfRange','Autonomie sur ce trajet','Range on this route'):'')+
    (okBreak?link('pfBreak','Pauses conseillées sur le trajet','Suggested stops on route'):'')+
    n(T('Distance à parcourir (km)','Distance to travel (km)'),'pfKm',km,0,100000,0.1)+
    n(T('Durée de conduite (min)','Driving time (min)'),'pfTime',min)+
    n(T('Pauses prévues (min)','Planned stops (min)'),'pfPause',0)+
    n(T('Budget estimé (dans ta devise)','Estimated budget (your currency)'),'pfBudget','',0,1000000,0.01)+
    n(T('Autonomie disponible estimée (km, facultatif)','Estimated available range (km, optional)'),'pfAvail','',0,100000,0.1)+
    '<button class="btn block" id="pfCalc">'+E('Calculer le récapitulatif','Calculate summary')+'</button><div id="pfResult" aria-live="polite"></div>'+
    '<h3>'+E('À vérifier avant le départ','Check before leaving')+'</h3>'+
    ['Carburant ou charge ; marge suffisante','Documents et restrictions applicables','Météo et pauses prévues'].map((label,i)=>'<label class="clrow"><input type="checkbox" id="pfCheck'+i+'"><span>'+esc(T(label,['Fuel or charge; enough reserve','Documents and applicable restrictions','Weather and planned stops'][i]))+'</span></label>').join(''),'addon-preflight');
  if(okWeather)b.querySelector('#pfWeather').onclick=()=>{if(!forbidMoving())x.routeWeatherDetail(r.R);};
  if(okRange)b.querySelector('#pfRange').onclick=()=>{if(!forbidMoving())x.rangeAssist(r.R,r.dest);};
  if(okBreak)b.querySelector('#pfBreak').onclick=()=>{if(!forbidMoving())x.smartBreaks(r.R,r.dest);};
  b.querySelector('#pfCalc').onclick=()=>{
    const a=estimates(v(b,'pfKm'),v(b,'pfBudget'),v(b,'pfPause'),v(b,'pfAvail'),v(b,'pfTime')), out=b.querySelector('#pfResult');
    const valid = a.km!==null && a.total!==null && (!v(b,'pfBudget').trim()||a.budget!==null) && (!v(b,'pfAvail').trim()||a.remaining!==null);
    if(!valid){out.innerHTML=banner(T('Vérifie les distances, durées et montants saisis.','Check the entered distances, durations and amounts.'),true);return;}
    out.innerHTML=card(T('Temps total prévu','Expected total duration'),a.total?fmtDur(a.total*60):'0 min')+
      card(T('Budget saisi','Entered budget'),a.budget==null?T('Non renseigné','Not entered'):a.budget.toLocaleString(locale(),{maximumFractionDigits:2}))+
      (a.remaining==null?'':card(T('Autonomie restante théorique','Theoretical remaining range'),a.remaining.toLocaleString(locale(),{maximumFractionDigits:1})+' km')+
       (a.remaining<=0?banner(T('Autonomie insuffisante ou sans réserve. Prévois un arrêt avant de partir.','Insufficient range or no reserve. Plan a stop before leaving.'),true):'')+
       '<p class="muted small">'+E('Ce calcul simple ne tient pas compte du relief, du froid, de la vitesse ni de la charge. Garde une marge suffisante.','This simple calculation excludes terrain, cold, speed and load. Keep a sufficient reserve.')+'</p>');
  };
}
Z.arriveby=arrivalSheet;
Z.preflight=preflightSheet;
})();
