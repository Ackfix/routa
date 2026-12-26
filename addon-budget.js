/* ROUTACK – Budget estimatif et partage des frais. Local uniquement. */
(function () {
  'use strict';
  const amount = (value, max, optional = false) => {
    const s = String(value ?? '').trim().replace(',', '.');
    if (!s && optional) return 0;
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
  };
  const cents = (v) => Math.round((v + Number.EPSILON) * 100);
  function estimate(input) {
    const distance = amount(input.distance, 100000);
    const consumption = amount(input.consumption, 1000);
    const unitPrice = amount(input.unitPrice, 1000);
    const toll = amount(input.toll, 1000000, true);
    const parking = amount(input.parking, 1000000, true);
    const other = amount(input.other, 1000000, true);
    if (distance === null || distance <= 0 || consumption === null || consumption <= 0 ||
        unitPrice === null || toll === null || parking === null || other === null) return null;
    const quantity = distance * consumption / 100;
    const energy = cents(quantity * unitPrice), tollCents = cents(toll),
      parkingCents = cents(parking), otherCents = cents(other);
    return { quantity, energy, toll: tollCents, parking: parkingCents, other: otherCents,
      total: energy + tollCents + parkingCents + otherCents };
  }
  function splitCost(total, count) {
    const t = amount(total, 1000000000), n = amount(count, 999);
    if (t === null || n === null || !Number.isInteger(n) || n < 1) return null;
    const totalCents = cents(t), base = Math.floor(totalCents / n), extra = totalCents % n;
    return { total: totalCents, people: n, base, extra };
  }
  const LANG_INDEX = { tr: 0, de: 1, it: 2, pt: 3, es: 4, sq: 5, sr: 6 };
  const TRANSLATIONS = {
    "Currency": ["Para birimi", "Währung", "Valuta", "Moeda", "Moneda", "Monedha", "Valuta"],
    "Trip budget": ["Yolculuk bütçesi", "Fahrtbudget", "Budget di viaggio", "Orçamento da viagem", "Presupuesto del viaje", "Buxheti i udhëtimit", "Budžet putovanja"],
    "Estimate trip costs. You can change the distance and all values.": ["Yolculuk masraflarını tahmin et. Mesafeyi ve tüm değerleri değiştirebilirsin.", "Schätze die Fahrtkosten. Du kannst die Entfernung und alle Werte ändern.", "Stima i costi del viaggio. Puoi modificare la distanza e tutti i valori.", "Estima os custos da viagem. Podes alterar a distância e todos os valores.", "Estima los costes del viaje. Puedes cambiar la distancia y todos los valores.", "Vlerëso kostot e udhëtimit. Mund të ndryshosh distancën dhe të gjitha vlerat.", "Proceni troškove putovanja. Možeš da promeniš rastojanje i sve vrednosti."],
    "Fuel": ["Yakıt", "Kraftstoff", "Carburante", "Combustível", "Combustible", "Karburant", "Gorivo"],
    "Electricity": ["Elektrik", "Strom", "Elettricità", "Eletricidade", "Electricidad", "Energjia elektrike", "Električna energija"],
    "Current route": ["Mevcut rota", "Aktuelle Route", "Percorso attuale", "Percurso atual", "Ruta actual", "Itinerari aktual", "Trenutna ruta"],
    "Total distance (km)": ["Toplam mesafe (km)", "Gesamtstrecke (km)", "Distanza totale (km)", "Distância total (km)", "Distancia total (km)", "Distanca totale (km)", "Ukupno rastojanje (km)"],
    "Tolls / road pass (optional)": ["Geçiş ücretleri / vinyet (isteğe bağlı)", "Maut / Vignette (optional)", "Pedaggi / vignetta (facoltativo)", "Portagens / vinheta (opcional)", "Peajes / viñeta (opcional)", "Tarifat rrugore / vinjeta (opsionale)", "Putarine / vinjeta (opciono)"],
    "Parking (optional)": ["Otopark (isteğe bağlı)", "Parken (optional)", "Parcheggio (facoltativo)", "Estacionamento (opcional)", "Aparcamiento (opcional)", "Parkimi (opsional)", "Parking (opciono)"],
    "Other costs (optional)": ["Diğer masraflar (isteğe bağlı)", "Sonstige Kosten (optional)", "Altri costi (facoltativo)", "Outros custos (opcional)", "Otros gastos (opcional)", "Kosto të tjera (opsionale)", "Ostali troškovi (opciono)"],
    "Enter your own prices and estimate tolls and parking. Blank fields exclude that cost. No live prices; hills, traffic and weather can change consumption.": ["Fiyatları kendin gir, geçiş ve otopark ücretlerini tahmin et. Boş alanlar hesaplamaya dahil edilmez. Anlık fiyat bilgisi yoktur; yokuşlar, trafik ve hava koşulları tüketimi değiştirebilir.", "Gib deine eigenen Preise ein und schätze Maut und Parkgebühren. Leere Felder werden nicht berechnet. Keine Live-Preise; Steigungen, Verkehr und Wetter können den Verbrauch verändern.", "Inserisci i tuoi prezzi e stima pedaggi e parcheggio. I campi vuoti escludono il relativo costo. Nessun prezzo in tempo reale; dislivelli, traffico e meteo possono variare i consumi.", "Introduz os teus preços e estima as portagens e o estacionamento. Os campos vazios excluem esse custo. Sem preços em tempo real; declives, trânsito e condições meteorológicas podem alterar o consumo.", "Introduce tus precios y estima los peajes y el aparcamiento. Los campos vacíos excluyen ese coste. Sin precios en tiempo real; las pendientes, el tráfico y el tiempo pueden variar el consumo.", "Shëno çmimet e tua dhe vlerëso tarifat rrugore e parkimin. Fushat bosh përjashtohen nga llogaritja. Nuk ka çmime në kohë reale; pjerrësia, trafiku dhe moti mund ta ndryshojnë konsumin.", "Unesi sopstvene cene i proceni putarine i parking. Prazna polja se ne računaju. Nema cena uživo; usponi, saobraćaj i vreme mogu promeniti potrošnju."],
    "Calculate budget": ["Bütçeyi hesapla", "Budget berechnen", "Calcola il budget", "Calcular orçamento", "Calcular presupuesto", "Llogarit buxhetin", "Izračunaj budžet"],
    "Consumption (kWh/100 km)": ["Tüketim (kWh/100 km)", "Verbrauch (kWh/100 km)", "Consumo (kWh/100 km)", "Consumo (kWh/100 km)", "Consumo (kWh/100 km)", "Konsumi (kWh/100 km)", "Potrošnja (kWh/100 km)"],
    "Price per kWh": ["kWh başına fiyat", "Preis pro kWh", "Prezzo per kWh", "Preço por kWh", "Precio por kWh", "Çmimi për kWh", "Cena po kWh"],
    "Consumption (L/100 km)": ["Tüketim (L/100 km)", "Verbrauch (L/100 km)", "Consumo (L/100 km)", "Consumo (L/100 km)", "Consumo (L/100 km)", "Konsumi (L/100 km)", "Potrošnja (L/100 km)"],
    "Price per litre": ["Litre başına fiyat", "Preis pro Liter", "Prezzo al litro", "Preço por litro", "Precio por litro", "Çmimi për litër", "Cena po litru"],
    "Enter a positive distance and consumption, and valid, non-negative amounts.": ["Pozitif mesafe ve tüketim ile geçerli, negatif olmayan tutarlar gir.", "Gib eine positive Entfernung, einen positiven Verbrauch und gültige, nicht negative Beträge ein.", "Inserisci distanza e consumo positivi e importi validi, non negativi.", "Introduz uma distância e um consumo positivos e valores válidos não negativos.", "Introduce una distancia y un consumo positivos, e importes válidos no negativos.", "Shëno distancë dhe konsum pozitiv, si dhe shuma të vlefshme jo negative.", "Unesi pozitivno rastojanje i potrošnju i ispravne iznose koji nisu negativni."],
    "Estimated total": ["Tahmini toplam", "Geschätzte Gesamtkosten", "Totale stimato", "Total estimado", "Total estimado", "Totali i vlerësuar", "Procenjeni ukupni trošak"],
    "Estimated electricity": ["Tahmini elektrik maliyeti", "Geschätzte Stromkosten", "Costo stimato dell’elettricità", "Custo estimado de eletricidade", "Coste estimado de electricidad", "Kostoja e vlerësuar e energjisë elektrike", "Procenjeni trošak struje"],
    "Estimated fuel": ["Tahmini yakıt maliyeti", "Geschätzte Kraftstoffkosten", "Costo stimato del carburante", "Custo estimado de combustível", "Coste estimado de combustible", "Kostoja e vlerësuar e karburantit", "Procenjeni trošak goriva"],
    "Tolls / road pass": ["Geçiş ücretleri / vinyet", "Maut / Vignette", "Pedaggi / vignetta", "Portagens / vinheta", "Peajes / viñeta", "Tarifat rrugore / vinjeta", "Putarine / vinjeta"],
    "Parking": ["Otopark", "Parken", "Parcheggio", "Estacionamento", "Aparcamiento", "Parkimi", "Parking"],
    "Other costs": ["Diğer masraflar", "Sonstige Kosten", "Altri costi", "Outros custos", "Otros gastos", "Kosto të tjera", "Ostali troškovi"],
    "Split costs": ["Masrafları bölüş", "Kosten aufteilen", "Dividi i costi", "Dividir custos", "Repartir gastos", "Ndaj kostot", "Podeli troškove"],
    "Split an amount between everyone who pays, including the driver if they contribute.": ["Tutarı ödeme yapan herkes arasında bölüştür; sürücü de katkıda bulunuyorsa dahil et.", "Teile einen Betrag unter allen auf, die mitbezahlen, einschließlich des Fahrers, sofern er sich beteiligt.", "Dividi una somma tra tutti coloro che pagano, incluso il conducente se contribuisce.", "Divide um valor entre todos os que pagam, incluindo o condutor se contribuir.", "Reparte un importe entre quienes participan en el pago, incluido el conductor si contribuye.", "Ndaje shumën mes të gjithë atyre që paguajnë, duke përfshirë edhe shoferin nëse kontribuon.", "Podeli iznos između svih koji plaćaju, uključujući vozača ako učestvuje."],
    "Estimated budget copied from the calculation. Change it if you know the actual costs.": ["Tahmini bütçe hesaplamadan alındı. Gerçek masrafları biliyorsan değiştir.", "Geschätztes Budget aus der Berechnung übernommen. Ändere es, wenn du die tatsächlichen Kosten kennst.", "Budget stimato ripreso dal calcolo. Modificalo se conosci i costi effettivi.", "Orçamento estimado copiado do cálculo. Altera-o se souberes os custos reais.", "Presupuesto estimado tomado del cálculo. Cámbialo si conoces los gastos reales.", "Buxheti i vlerësuar është marrë nga llogaritja. Ndryshoje nëse i di kostot reale.", "Procenjeni budžet preuzet iz proračuna. Promeni ga ako znaš stvarne troškove."],
    "Total amount to split": ["Bölüşülecek toplam tutar", "Aufzuteilender Gesamtbetrag", "Importo totale da dividere", "Valor total a dividir", "Importe total a repartir", "Shuma totale për t’u ndarë", "Ukupan iznos za podelu"],
    "Number of people": ["Kişi sayısı", "Anzahl der Personen", "Numero di persone", "Número de pessoas", "Número de personas", "Numri i personave", "Broj osoba"],
    "Calculate shares": ["Payları hesapla", "Anteile berechnen", "Calcola le quote", "Calcular quotas", "Calcular partes", "Llogarit pjesët", "Izračunaj udele"],
    "Enter a non-negative amount and a whole number of people (1 to 999).": ["Negatif olmayan bir tutar ve tam sayı olarak kişi sayısı (1 ila 999) gir.", "Gib einen nicht negativen Betrag und eine ganze Personenzahl (1 bis 999) ein.", "Inserisci un importo non negativo e un numero intero di persone (da 1 a 999).", "Introduz um valor não negativo e um número inteiro de pessoas (1 a 999).", "Introduce un importe no negativo y un número entero de personas (1 a 999).", "Shëno një shumë jo negative dhe numrin e plotë të personave (1 deri në 999).", "Unesi iznos koji nije negativan i ceo broj osoba (1 do 999)."],
    "Per person": ["Kişi başına", "Pro Person", "A persona", "Por pessoa", "Por persona", "Për person", "Po osobi"],
    "Share rounded up to the next cent": ["Bir üst kuruşa yuvarlanan pay", "Auf den nächsten Cent aufgerundeter Anteil", "Quota arrotondata al centesimo superiore", "Quota arredondada ao cêntimo seguinte", "Parte redondeada al céntimo superior", "Pjesa e rrumbullakosur lart në centin e radhës", "Udeo zaokružen naviše na sledeći cent"],
    "people": ["kişi", "Person(en)", "persona/e", "pessoa(s)", "persona(s)", "person(a)", "osoba/e"],
    "Remaining share": ["Diğer pay", "Übriger Anteil", "Altra quota", "Outra quota", "Otra parte", "Pjesa tjetër", "Drugi udeo"],
    "Total amount": ["Toplam tutar", "Gesamtbetrag", "Importo totale", "Valor total", "Importe total", "Shuma totale", "Ukupan iznos"],
    "The shares add up exactly to the amount being split (rounded to cents). No payment or message sent.": ["Payların toplamı bölüşülecek tutara tam olarak eşittir (iki ondalığa yuvarlanır). Ödeme veya mesaj gönderilmez.", "Die Anteile ergeben genau den aufzuteilenden Betrag (auf Cent gerundet). Es wird keine Zahlung oder Nachricht gesendet.", "La somma delle quote coincide esattamente con l’importo da dividere (arrotondato ai centesimi). Nessun pagamento o messaggio inviato.", "As quotas somam exatamente o valor a dividir (arredondado aos cêntimos). Nenhum pagamento ou mensagem enviado.", "Las partes suman exactamente el importe a repartir (redondeado a céntimos). No se envía ningún pago ni mensaje.", "Pjesët bëjnë saktësisht shumën për t’u ndarë (e rrumbullakosur në cent). Nuk dërgohet as pagesë, as mesazh.", "Zbir udela tačno odgovara iznosu za podelu (zaokruženom na cente). Ne šalju se uplate ni poruke."]
  };
  function translate(fr, en, i) {
    if (!i || i.lang === 'fr') return fr;
    if (i.lang === 'en') return en;
    const local = TRANSLATIONS[en]?.[LANG_INDEX[i.lang]];
    if (local) return local;
    const native = i.t ? i.t(fr) : fr;
    return native && native !== fr ? native : en;
  }
  if (typeof module === 'object' && module.exports) module.exports = { amount, estimate, splitCost, translate, TRANSLATIONS, LANG_INDEX };
  if (typeof window === 'undefined' || !window.ROUTA) return;
  const A = window.ROUTA, { S, esc, store, openSheet } = A;
  const Z = window.ROUTA_ADDONS || (window.ROUTA_ADDONS = Object.create(null));
  const tr = (fr, en) => translate(fr, en, A.I18N);
  const e = (fr, en) => esc(tr(fr, en));
  const locale = () => ({ fr: 'fr-CH', en: 'en-GB', tr: 'tr-TR', de: 'de-DE',
    it: 'it-IT', es: 'es-ES', pt: 'pt-PT', sq: 'sq-AL', sr: 'sr-Latn' }[A.I18N?.lang] || 'en-GB');
  const format = (number, digits = 2) => Number(number).toLocaleString(locale(), {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  const CURRENCIES = ['CHF', 'EUR', 'GBP', 'USD', 'TRY', 'PLN', 'RON', 'SEK', 'NOK', 'DKK', 'CZK'];
  const currencyDefault = () => ({ CH: 'CHF', LI: 'CHF', GB: 'GBP', US: 'USD', TR: 'TRY',
    PL: 'PLN', RO: 'RON', SE: 'SEK', NO: 'NOK', DK: 'DKK', CZ: 'CZK' }[S.country || 'CH'] || 'EUR');
  const validCurrency = (c) => CURRENCIES.includes(c) ? c : currencyDefault();
  const money = (n, cc) => esc(format(n / 100) + ' ' + validCurrency(cc));
  const input = (id, fr, en, value, placeholder = '') =>
    '<label class="field" for="' + id + '"><span>' + e(fr, en) +
    '</span><input id="' + id + '" inputmode="decimal" type="text" maxlength="18" value="' +
    esc(value ?? '') + '" placeholder="' + esc(placeholder) + '"></label>';
  const currencyInput = (id, value) =>
    '<label class="field" for="' + id + '"><span>' + e('Devise', 'Currency') + '</span><select id="' +
    id + '">' + CURRENCIES.map(c => '<option value="' + c + '"' +
      (c === validCurrency(value) ? ' selected' : '') + '>' + c + '</option>').join('') +
    '</select></label>';
  const summary = (fr, en, value, hint = '') => '<div class="card"><div class="grow"><b>' +
    e(fr, en) + '</b>' + (hint ? '<div class="sub">' + esc(hint) + '</div>' : '') +
    '</div><div class="val">' + value + '</div></div>';
  const getRoute = () => S.nav || S.preview || null;
  const getDistance = (r) => {
    const m = r?.R?.total;
    return Number.isFinite(m) && m > 0 ? String(Math.round(m / 100) / 10) : '';
  };
  const vehicleKey = () => 'routa.addonBudget.' + String(store.get('routa.vehicleId', '') || S.vehicle?.id || 'default');
  let lastBudget = null;
  function openBudget() {
    const route = getRoute(), routeKm = getDistance(route);
    const cfg = store.get(vehicleKey(), {}) || {};
    const defaultKind = A.veh && A.veh().ev ? 'ev' : 'fuel';
    let kind = cfg.kind === 'ev' || cfg.kind === 'fuel' ? cfg.kind : defaultKind;
    let preferences = { fuel: {}, ev: {}, ...cfg };
    const body = openSheet(tr('Budget du trajet', 'Trip budget'),
      '<p class="muted small">' + e('Estimation des frais de déplacement. Tu peux modifier la distance et toutes les valeurs.',
        'Estimate trip costs. You can change the distance and all values.') + '</p>' +
      '<div class="seg" id="bdKind"><button data-kind="fuel">' + e('Carburant', 'Fuel') +
      '</button><button data-kind="ev">' + e('Électricité', 'Electricity') + '</button></div>' +
      (routeKm ? '<div class="card"><div class="grow"><b>' + e('Itinéraire actuel', 'Current route') +
        '</b><div class="sub">' + esc(route?.dest?.name || '') + '</div></div><div class="val">' +
        esc(format(+routeKm, 1)) + ' km</div></div>' : '') +
      input('bdKm', 'Distance totale (km)', 'Total distance (km)', routeKm, '150') +
      '<div id="bdEnergy"></div>' + currencyInput('bdCurrency', cfg.currency || currencyDefault()) +
      input('bdToll', 'Péages / vignette (facultatif)', 'Tolls / road pass (optional)', '', '0.00') +
      input('bdParking', 'Stationnement (facultatif)', 'Parking (optional)', '', '0.00') +
      input('bdOther', 'Autres frais (facultatif)', 'Other costs (optional)', '', '0.00') +
      '<p class="muted small">' + e('Indique toi-même les prix et estime les péages et le stationnement. Un champ vide exclut le frais du calcul. Aucun tarif en direct ; relief, trafic et météo peuvent changer ta consommation.',
        'Enter your own prices and estimate tolls and parking. Blank fields exclude that cost. No live prices; hills, traffic and weather can change consumption.') + '</p>' +
      '<button class="btn block" id="bdCalc">' + e('Calculer le budget', 'Calculate budget') + '</button><div id="bdResult" aria-live="polite"></div>',
      'addon-budget');
    const q = (id) => body.querySelector('#' + id);
    const captureEnergy = () => {
      if (q('bdConsumption')) preferences[kind] = {
        consumption: q('bdConsumption').value, unitPrice: q('bdUnitPrice').value
      };
    };
    const renderEnergy = () => {
      body.querySelectorAll('#bdKind [data-kind]').forEach(b => {
        const selected = b.dataset.kind === kind;
        b.classList.toggle('on', selected);
        b.setAttribute('aria-pressed', String(selected));
      });
      const p = preferences[kind] || {};
      q('bdEnergy').innerHTML = (kind === 'ev'
        ? input('bdConsumption', 'Consommation (kWh/100 km)', 'Consumption (kWh/100 km)', p.consumption, '18') +
          input('bdUnitPrice', 'Prix du kWh', 'Price per kWh', p.unitPrice, '0.40')
        : input('bdConsumption', 'Consommation (L/100 km)', 'Consumption (L/100 km)', p.consumption, '7.5') +
          input('bdUnitPrice', 'Prix du litre', 'Price per litre', p.unitPrice, '1.85'));
      q('bdEnergy').querySelectorAll('input').forEach(i => i.addEventListener('input', clear));
    };
    const clear = () => { q('bdResult').innerHTML = ''; };
    body.querySelectorAll('#bdKind [data-kind]').forEach(b => b.onclick = () => {
      captureEnergy(); kind = b.dataset.kind; renderEnergy(); clear();
    });
    body.querySelectorAll('input, select').forEach(i => i.addEventListener('input', clear));
    renderEnergy();
    q('bdCalc').onclick = () => {
      captureEnergy();
      const cc = validCurrency(q('bdCurrency').value);
      const val = estimate({ distance: q('bdKm').value, ...preferences[kind], toll: q('bdToll').value,
        parking: q('bdParking').value, other: q('bdOther').value });
      if (!val) {
        q('bdResult').innerHTML = '<p class="muted">' + e('Indique une distance et une consommation positives, ainsi que des montants valides et non négatifs.',
          'Enter a positive distance and consumption, and valid, non-negative amounts.') + '</p>';
        return;
      }
      store.set(vehicleKey(), { kind, currency: cc, fuel: preferences.fuel, ev: preferences.ev });
      lastBudget = { total: val.total, currency: cc };
      const quantity = format(val.quantity, 2) + (kind === 'ev' ? ' kWh' : ' L');
      q('bdResult').innerHTML =
        summary('Total estimé', 'Estimated total', money(val.total, cc)) +
        summary(kind === 'ev' ? 'Électricité estimée' : 'Carburant estimé',
          kind === 'ev' ? 'Estimated electricity' : 'Estimated fuel', money(val.energy, cc), quantity) +
        summary('Péages / vignette', 'Tolls / road pass', money(val.toll, cc)) +
        summary('Stationnement', 'Parking', money(val.parking, cc)) +
        summary('Autres frais', 'Other costs', money(val.other, cc)) +
        '<button class="btn soft block" id="bdShare">' + e('Partager les frais', 'Split costs') + '</button>';
      q('bdShare').onclick = () => openSplit(lastBudget);
    };
  }
  function openSplit(budget = lastBudget) {
    const body = openSheet(tr('Partager les frais', 'Split costs'),
      '<p class="muted small">' + e('Répartis un montant entre toutes les personnes qui participent au paiement, conducteur compris s’il participe.',
        'Split an amount between everyone who pays, including the driver if they contribute.') + '</p>' +
      (budget ? '<div class="banner"><span>' + e('Budget estimé repris du calcul. Modifie-le si tu connais les frais réels.',
        'Estimated budget copied from the calculation. Change it if you know the actual costs.') + '</span></div>' : '') +
      input('spTotal', 'Montant total à répartir', 'Total amount to split', budget ? (budget.total / 100).toFixed(2) : '', '100.00') +
      currencyInput('spCurrency', budget?.currency || currencyDefault()) +
      '<label class="field" for="spCount"><span>' + e('Nombre de personnes', 'Number of people') +
      '</span><input id="spCount" inputmode="numeric" type="number" min="1" max="999" step="1" value="2"></label>' +
      '<button class="btn block" id="spCalc">' + e('Calculer les parts', 'Calculate shares') +
      '</button><div id="spResult" aria-live="polite"></div>', 'addon-split');
    const q = (id) => body.querySelector('#' + id);
    body.querySelectorAll('input, select').forEach(i => i.addEventListener('input', () => {
      q('spResult').innerHTML = '';
    }));
    q('spCalc').onclick = () => {
      const cc = validCurrency(q('spCurrency').value);
      const val = splitCost(q('spTotal').value, q('spCount').value);
      if (!val) { q('spResult').innerHTML = '<p class="muted">' +
        e('Indique un montant positif ou nul et un nombre entier de personnes (1 à 999).',
          'Enter a non-negative amount and a whole number of people (1 to 999).') + '</p>'; return; }
      let shares;
      if (!val.extra) shares = summary('Par personne', 'Per person', money(val.base, cc));
      else shares =
        summary('Part arrondie au centime supérieur', 'Share rounded up to the next cent', money(val.base + 1, cc),
          String(val.extra) + ' ' + tr('personne(s)', 'people')) +
        summary('Autre part', 'Remaining share', money(val.base, cc),
          String(val.people - val.extra) + ' ' + tr('personne(s)', 'people'));
      q('spResult').innerHTML = summary('Montant total', 'Total amount', money(val.total, cc)) + shares +
        '<p class="muted small">' + e('Les parts totalisent exactement le montant à répartir (arrondi au centime). Aucun paiement ni message envoyé.',
          'The shares add up exactly to the amount being split (rounded to cents). No payment or message sent.') + '</p>';
    };
  }
  Z.budget = openBudget;
  Z.split = () => openSplit();
})();
