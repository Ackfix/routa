/* ROUTACK – fonctions en plus : radar de pluie, sur le trajet (ZFE, travaux, faune), pauses,
   verglas pendant la navigation, carnet de voyage et trajets habituels. Tout reste discret et visuel. */
(function () {
  'use strict';
  const A = window.ROUTA, X = window.ROUTA_X;
  if (!A || !X) return;
  const { S, map, CFG, esc, el, toast, openSheet, closeSheet, dist, fmtDist, fmtDur, store, chooseDestination } = A;
  const say = (t) => { try { A.say(t); } catch (e) { /* */ } };
  const T = (s, v) => { let o = (A.I18N && A.I18N.t) ? A.I18N.t(s) : s; if (v) Object.keys(v).forEach((k) => { o = o.split('{' + k + '}').join(v[k]); }); return o; };
  const TT = CFG.tomtomKey || '';
  const $ = (id) => document.getElementById(id);
  const saveSettings = () => store.set('routa.settings', S.settings);
  async function getJson(u, ms) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms || 9000);
    try { const r = await fetch(u, { signal: ac.signal }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  const tt = (p, q) => 'https://api.tomtom.com' + p + '?' + new URLSearchParams(Object.assign({ key: TT }, q || {})).toString();
  const ICO = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    rain: ICO('<path d="M7 15a4 4 0 1 1 .6-8A5 5 0 0 1 17 8a3.5 3.5 0 0 1 0 7z"/><path d="M8 18l-1 2M12 18l-1 2M16 18l-1 2"/>'),
    work: ICO('<path d="M3 20h18"/><path d="M6 20l5-14h2l5 14"/><path d="M8 14h8"/>'),
    deer: ICO('<path d="M8 3l1 3-2 1M16 3l-1 3 2 1"/><path d="M9 7h6l1 4-2 2v6h-4v-6l-2-2z"/>'),
    leaf: ICO('<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19l7-7"/>'),
    globe: ICO('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
    cup: ICO('<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M8 3v3M12 3v3"/>'),
    ice: ICO('<path d="M12 2v20M4 6l16 12M20 6L4 18"/>')
  };

  /* ---------- outils sur le trajet ---------- */
  function sample(R, step, maxM) {
    const out = []; let next = 0;
    for (let i = 0; i < R.coords.length; i++) {
      const c = R.cum[i];
      if (maxM && c > maxM) break;
      if (c >= next) { out.push({ lat: R.coords[i].lat, lon: R.coords[i].lon, along: c }); next = c + step; }
    }
    return out;
  }
  function nearRoute(pts, p, maxD) {
    let best = null, bd = Infinity;
    for (const q of pts) { const d = dist(q, p); if (d < bd) { bd = d; best = q; } }
    return bd <= maxD ? { along: best.along, d: bd } : null;
  }
  const alongNow = () => (S.nav && S.nav.along) || 0;

  /* ---------- 39 · radar de pluie ---------- */
  let rainT = 0, rainUrl = '';
  function firstSymbol() { try { const l = map.getStyle().layers.find((x) => x.type === 'symbol'); return l && l.id; } catch (e) { return undefined; } }
  async function rainApply(refresh) {
    try {
      if (!map.getStyle()) return;
      const on = !!S.settings.rain;
      if (!on) { if (map.getLayer('rain')) map.removeLayer('rain'); if (map.getSource('rain')) map.removeSource('rain'); clearInterval(rainT); rainT = 0; return; }
      if (refresh || !rainUrl) {
        const j = await getJson('https://api.rainviewer.com/public/weather-maps.json', 8000);
        const fr = j.radar && j.radar.past && j.radar.past[j.radar.past.length - 1];
        if (!fr) return;
        rainUrl = j.host + fr.path + '/256/{z}/{x}/{y}/2/1_1.png';
      }
      if (map.getLayer('rain')) map.removeLayer('rain');
      if (map.getSource('rain')) map.removeSource('rain');
      map.addSource('rain', { type: 'raster', tiles: [rainUrl], tileSize: 256, maxzoom: 7, attribution: 'Pluie : <a href="https://www.rainviewer.com" target="_blank" rel="noopener">RainViewer</a>' });
      map.addLayer({ id: 'rain', type: 'raster', source: 'rain', paint: { 'raster-opacity': 0.6 } }, firstSymbol());
      if (!rainT) rainT = setInterval(() => rainApply(true), 600000);
    } catch (e) { /* radar indisponible */ }
  }
  let rainStyleT = 0;
  map.on('styledata', () => { if (!S.settings.rain) return; clearTimeout(rainStyleT); rainStyleT = setTimeout(() => { if (!map.getLayer('rain')) rainApply(false); }, 600); });
  if (S.settings.rain) { S.settings.rain = false; saveSettings(); } // le radar bleu sur la carte est remplacé par le bouton météo


  /* ---------- Météo : bouton rond sur la carte (icône du temps actuel), prévisions au toucher ---------- */
  const W = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>';
  const CLOUD = '<path d="M7 18a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 11a3.5 3.5 0 0 1-.5 7z"/>';
  const WXI = {
    sun: W(SUN),
    moon: W('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>'),
    partly: W('<circle cx="8.5" cy="8" r="3"/><path d="M8.5 2v1.4M2.5 8h1.4M4.2 3.7l1 1M12.8 3.7l-1 1"/><path d="M9 20a3.6 3.6 0 1 1 .5-7.2A5 5 0 0 1 19 14a3.2 3.2 0 0 1-.4 6z"/>'),
    cloud: W(CLOUD),
    fog: W('<path d="M7 13a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 6.5 3.5 3.5 0 0 1 17.5 13z"/><path d="M4 16.5h16M6 20h12"/>'),
    rain: W('<path d="M7 14a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 7a3.5 3.5 0 0 1-.5 7z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>'),
    snow: W('<path d="M7 14a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 7a3.5 3.5 0 0 1-.5 7z"/><path d="M8 17.5v.1M12 19v.1M16 17.5v.1M10 21v.1M14 21v.1"/>'),
    storm: W('<path d="M7 14a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 7a3.5 3.5 0 0 1-.5 7z"/><path d="M12.5 14l-2.5 4h3l-2 4"/>')
  };
  const wxKind = (c, day) => c === 0 ? (day === 0 ? 'moon' : 'sun') : c <= 2 ? 'partly' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : c <= 67 ? 'rain' : c <= 77 ? 'snow' : c <= 82 ? 'rain' : c <= 86 ? 'snow' : 'storm';
  const wxLabel = (c) => T(c === 0 ? 'Ciel clair' : c <= 2 ? 'Peu nuageux' : c === 3 ? 'Couvert' : c <= 48 ? 'Brouillard' : c <= 57 ? 'Bruine' : c <= 67 ? 'Pluie' : c <= 77 ? 'Neige' : c <= 82 ? 'Averses' : c <= 86 ? 'Averses de neige' : 'Orage');
  let WX = null, wxAt = 0, wxPos = null, wxBusy = false;
  const wxBtn = el('<button id="btnWx" class="iconbtn wx" aria-label="' + esc(T('Météo')) + '">' + WXI.cloud + '</button>');
  const wxHost = document.querySelector('.fabs-right');
  if (wxHost) wxHost.appendChild(wxBtn);
  function wxShow() { wxBtn.hidden = S.settings.wx === false; }
  wxShow();
  async function wxLoad() {
    if (wxBusy || !S.pos) return; wxBusy = true;
    try {
      const j = await getJson('https://api.open-meteo.com/v1/forecast?latitude=' + S.pos.lat.toFixed(3) + '&longitude=' + S.pos.lon.toFixed(3) + '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=5&timezone=auto', 9000);
      WX = j; wxAt = Date.now(); wxPos = { lat: S.pos.lat, lon: S.pos.lon };
      wxBtn.innerHTML = WXI[wxKind(j.current.weather_code, j.current.is_day)];
      wxBtn.setAttribute('aria-label', T('Météo') + ' : ' + wxLabel(j.current.weather_code) + ', ' + Math.round(j.current.temperature_2m) + '°');
    } catch (e) { /* météo indisponible : l'icône reste neutre */ } finally { wxBusy = false; }
  }
  setInterval(() => { if (document.hidden || S.settings.wx === false || !S.pos) return; if (!WX || Date.now() - wxAt > 600000 || (wxPos && dist(wxPos, S.pos) > 10000)) wxLoad(); }, 5000);
  const wxDay = (t) => { try { return new Date(t).toLocaleDateString(A.I18N && A.I18N.speech || 'fr-FR', { weekday: 'short' }); } catch (e) { return t.slice(5, 10); } };
  wxBtn.onclick = async () => {
    const body = openSheet(T('Météo'), '<p class="muted">' + esc(T('Chargement…')) + '</p>', 'wx');
    if (!WX || Date.now() - wxAt > 300000) await wxLoad();
    if (!WX) { body.innerHTML = '<p class="muted">' + esc(T('Météo indisponible pour le moment.')) + '</p>'; return; }
    const c = WX.current, h = WX.hourly, d = WX.daily;
    const nowI = Math.max(0, h.time.findIndex((t) => Date.parse(t) >= Date.now() - 1800000));
    const hrs = []; for (let i = nowI; i < Math.min(h.time.length, nowI + 12); i++) hrs.push(i);
    body.innerHTML =
      '<div class="wxnow"><span class="wxbig">' + WXI[wxKind(c.weather_code, c.is_day)] + '</span><div><b class="wxt">' + Math.round(c.temperature_2m) + '°</b><div>' + esc(wxLabel(c.weather_code)) + '</div><div class="muted small">' + esc(T('Ressenti')) + ' ' + Math.round(c.apparent_temperature) + '° · ' + esc(T('Vent')) + ' ' + Math.round(c.wind_speed_10m) + ' km/h</div></div></div>' +
      '<h3>' + esc(T('Prochaines heures')) + '</h3><div class="wxh">' + hrs.map((i) => '<div><span>' + esc(h.time[i].slice(11, 13)) + ' h</span>' + WXI[wxKind(h.weather_code[i], h.is_day[i])] + '<b>' + Math.round(h.temperature_2m[i]) + '°</b><small>' + (h.precipitation_probability[i] != null ? h.precipitation_probability[i] + ' %' : '') + '</small></div>').join('') + '</div>' +
      '<h3>' + esc(T('Prochains jours')) + '</h3><div class="wxd">' + d.time.map((t, i) => '<div><span>' + esc(i === 0 ? T('Aujourd\'hui') : wxDay(t)) + '</span>' + WXI[wxKind(d.weather_code[i], 1)] + '<small>' + (d.precipitation_probability_max[i] != null ? d.precipitation_probability_max[i] + ' %' : '') + '</small><b>' + Math.round(d.temperature_2m_min[i]) + '° / ' + Math.round(d.temperature_2m_max[i]) + '°</b></div>').join('') + '</div>';
  };
  wxLoad();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.settings.wx !== false && (!WX || Date.now() - wxAt > 600000)) wxLoad(); });

  /* ---------- réglages ajoutés dans « Affichage de la carte » ---------- */
  function onSheet() {
    const body = $('sheetBody'); if (!body) return;
    if (S.sheetView === 'mapview' && !body.querySelector('#mvWx')) {
      const after = body.querySelector('label[for="mvTransit"]') || body.querySelector('label[for="mvTraffic"]');
      if (!after) return;
      const lab = el('<label class="switch" for="mvWx"><span><b>' + esc(T('Météo')) + '</b><br><span class="muted small">' + esc(T('Une icône sur la carte montre le temps qu\'il fait. Touche-la pour voir les prévisions.')) + '</span></span><input id="mvWx" type="checkbox"' + (S.settings.wx !== false ? ' checked' : '') + '></label>');
      after.parentNode.insertBefore(lab, after.nextSibling);
      lab.querySelector('input').onchange = (e) => { S.settings.wx = e.target.checked; saveSettings(); wxShow(); };
    }
  }
  const sb = $('sheetBody');
  if (sb) new MutationObserver(onSheet).observe(sb, { childList: true });

  /* ---------- 2 · zones à faibles émissions (France) ---------- */
  function inRing(p, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > p.lat) !== (yj > p.lat)) && (p.lon < (xj - xi) * (p.lat - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  const zfeBox = (z) => { if (z.b) return z.b; let a = 180, b = 90, c = -180, d = -90; z.r.forEach((r) => r.forEach(([x, y]) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); })); return (z.b = [a, b, c, d]); };
  function zfeCrossed(R) {
    const Z = window.ROUTA_ZFE || [];
    if (!Z.length) return [];
    const pts = sample(R, 250);
    const out = [];
    Z.forEach((z) => {
      const [a, b, c, d] = zfeBox(z);
      const hit = pts.find((p) => p.lon >= a && p.lon <= c && p.lat >= b && p.lat <= d && z.r.some((r) => inRing(p, r)));
      if (hit) out.push(Object.assign({ along: hit.along }, z));
    });
    return out.sort((x, y) => x.along - y.along);
  }

  /* ---------- 20 · travaux et routes fermées (TomTom) ---------- */
  async function worksOnRoute(R) {
    if (!TT || !R || R.total < 1500) return [];
    const pts = sample(R, 100, 400000);
    const boxes = []; let cur = null;
    pts.forEach((p) => {
      if (!cur) { cur = [p.lon, p.lat, p.lon, p.lat]; return; }
      const nb = [Math.min(cur[0], p.lon), Math.min(cur[1], p.lat), Math.max(cur[2], p.lon), Math.max(cur[3], p.lat)];
      if (nb[2] - nb[0] > 0.45 || nb[3] - nb[1] > 0.45) { boxes.push(cur); cur = [p.lon, p.lat, p.lon, p.lat]; } else cur = nb;
    });
    if (cur) boxes.push(cur);
    const found = new Map();
    for (const bx of boxes.slice(0, 8)) {
      const bbox = [bx[0] - 0.01, bx[1] - 0.01, bx[2] + 0.01, bx[3] + 0.01].map((x) => x.toFixed(4)).join(',');
      try {
        const j = await getJson(tt('/traffic/services/5/incidentDetails', { bbox, fields: '{incidents{type,geometry{type,coordinates},properties{id,iconCategory,delay,events{description},from,to,roadNumbers}}}', language: (A.I18N && A.I18N.lang === 'fr') ? 'fr-FR' : 'en-GB', categoryFilter: '8,9', timeValidityFilter: 'present' }), 9000);
        (j.incidents || []).forEach((x) => {
          const pr = x.properties || {}; const g = x.geometry || {};
          const first = g.type === 'Point' ? g.coordinates : (g.coordinates && g.coordinates[0]);
          if (!first || found.has(pr.id)) return;
          const hit = nearRoute(pts, { lon: first[0], lat: first[1] }, 120);
          if (!hit) return;
          found.set(pr.id, { id: pr.id, cat: pr.iconCategory, along: hit.along, lat: first[1], lon: first[0], where: [pr.from, pr.to].filter(Boolean).join(' → '), road: (pr.roadNumbers || [])[0] || '', delay: pr.delay || 0, desc: pr.events && pr.events[0] && pr.events[0].description });
        });
      } catch (e) { /* trafic indisponible */ }
    }
    return [...found.values()].sort((a, b) => a.along - b.along);
  }

  /* ---------- 40 · passages d'animaux sauvages (OpenStreetMap) ---------- */
  async function animalsOnRoute(R) {
    if (!A.overpass || !R || R.total < 3000) return [];
    const pts = sample(R, 400, 150000);
    if (pts.length < 2) return [];
    const line = pts.map((p) => p.lat.toFixed(5) + ',' + p.lon.toFixed(5)).join(',');
    const q = '[out:json][timeout:25];(node["hazard"~"animal_crossing|deer|wild_animals|horse_crossing|cattle"](around:40,' + line + ');node["traffic_sign"~"(^|;)(FR:A15b|CH:1\\.27|DE:142-10|IT:146)"](around:40,' + line + '););out 200;';
    try {
      const els = await A.overpass(q, pts.every((p) => A.inCH && A.inCH(p)));
      const fine = sample(R, 60, 150000);
      return (els || []).map((e) => { const h = nearRoute(fine, { lat: e.lat, lon: e.lon }, 80); return h ? { lat: e.lat, lon: e.lon, along: h.along } : null; }).filter(Boolean).sort((a, b) => a.along - b.along);
    } catch (e) { return []; }
  }

  /* ---------- #027 · dangers connus sur le trajet (OpenStreetMap : passages à niveau et panneaux de danger cartographiés) ---------- */
  const HZ = { level_crossing: 'Passage à niveau', falling_rocks: 'Chutes de pierres', landslide: 'Chutes de pierres', dangerous_curve: 'Virage dangereux', curve: 'Virage dangereux', curves: 'Virages dangereux', slippery: 'Chaussée glissante', ice: 'Risque de verglas signalé', school_zone: 'Zone d\'école', children: 'Enfants', fog: 'Brouillard fréquent', side_winds: 'Vent latéral' };
  async function hazardsOnRoute(R) {
    if (!A.overpass || !R || R.total < 2000) return [];
    const pts = sample(R, 120, 150000);
    if (pts.length < 2) return [];
    const line = pts.map((p) => p.lat.toFixed(5) + ',' + p.lon.toFixed(5)).join(',');
    const q = '[out:json][timeout:25];(node["railway"="level_crossing"](around:25,' + line + ');node["hazard"~"^(falling_rocks|landslide|dangerous_curve|curve|curves|slippery|ice|school_zone|children|fog|side_winds)$"](around:40,' + line + '););out 300;';
    try {
      const els = await Promise.race([A.overpass(q, pts.every((p) => A.inCH && A.inCH(p))), new Promise((_, rej) => setTimeout(() => rej(new Error('lent')), 30000))]);
      /* distance exacte au tracé (segments), pour ne garder que ce qui est vraiment sur la route suivie */
      const segD = (p) => { let best = Infinity, al = 0; const kx = 111320 * Math.cos(p.lat * Math.PI / 180), ky = 110540;
        for (let i = 1; i < R.coords.length; i++) { const A1 = R.coords[i - 1], B1 = R.coords[i]; if (R.cum[i - 1] > 150000) break;
          const ax = (A1.lon - p.lon) * kx, ay = (A1.lat - p.lat) * ky, bx = (B1.lon - p.lon) * kx, by = (B1.lat - p.lat) * ky, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
          const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0, x = ax + t * dx, y = ay + t * dy, d = Math.sqrt(x * x + y * y);
          if (d < best) { best = d; al = R.cum[i - 1] + t * (R.cum[i] - R.cum[i - 1]); } }
        return { d: best, along: al }; };
      return (els || []).map((e) => { const t = e.tags || {}; const k = t.railway === 'level_crossing' ? 'level_crossing' : t.hazard; if (!HZ[k]) return null; const h = segD({ lat: e.lat, lon: e.lon }); return h.d <= (k === 'level_crossing' ? 8 : 35) ? { id: e.id, k, lat: e.lat, lon: e.lon, along: h.along } : null; })
        .filter(Boolean).sort((a, b) => a.along - b.along).filter((x, i, arr) => i === 0 || x.k !== arr[i - 1].k || x.along - arr[i - 1].along > 300);
    } catch (e) { return []; }
  }


  /* Routes fermées : en rouge directement sur la carte (pas de popup) */
  function drawClosed(R, works) {
    try {
      const C = R.coords, cum = R.cum; if (!C || !cum) return;
      const feats = (works || []).filter((x) => x.cat === 8 && x.along != null).map((x) => {
        const s0 = Math.max(0, x.along - 60), e0 = x.along + Math.max(120, x.len || 0);
        const pts = []; for (let i = 0; i < C.length; i++) { if (cum[i] >= s0 && cum[i] <= e0) pts.push([C[i].lon, C[i].lat]); }
        if (pts.length < 2) { const j = cum.findIndex((d) => d >= x.along); if (j > 0) { pts.push([C[j - 1].lon, C[j - 1].lat], [C[j].lon, C[j].lat]); } }
        return pts.length >= 2 ? { type: 'Feature', geometry: { type: 'LineString', coordinates: pts }, properties: {} } : null;
      }).filter(Boolean);
      const data = { type: 'FeatureCollection', features: feats };
      if (map.getSource('routa-closed')) map.getSource('routa-closed').setData(data);
      else { map.addSource('routa-closed', { type: 'geojson', data }); map.addLayer({ id: 'routa-closed', type: 'line', source: 'routa-closed', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#E5484D', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 5, 16, 11], 'line-dasharray': [1.2, 0.8] } }); }
    } catch (e) { /* carte pas prête */ }
  }
  X.hazardsOnRoute = hazardsOnRoute;

  /* Dangers, faune et travaux : un petit emoji sur la carte, jamais de popup */
  const HZE = { level_crossing: '🚂', falling_rocks: '🪨', landslide: '🪨', dangerous_curve: '↪️', curve: '↪️', curves: '〰️', slippery: '⚠️', ice: '🧊', school_zone: '🏫', children: '🚸', fog: '🌫️', side_winds: '💨' };
  const MK = [];
  function drawMarks() {
    MK.splice(0).forEach((m) => { try { m.remove(); } catch (e) { /* */ } });
    if ((!S.nav && !S.preview) || !window.maplibregl) return;
    const add = (o, e, t) => { if (o.lat == null || MK.length >= 80) return; const d = document.createElement('div'); d.className = 'hzmk'; d.textContent = e; d.title = t; d.setAttribute('aria-label', t); MK.push(new window.maplibregl.Marker({ element: d }).setLngLat([o.lon, o.lat]).addTo(map)); };
    (P.hazards || []).forEach((h) => add(h, HZE[h.k] || '⚠️', T(HZ[h.k] || 'Danger')));
    (P.animals || []).forEach((x) => add(x, '🦌', T('Passage d\'animaux sauvages')));
    (P.works || []).filter((w) => w.cat !== 8).forEach((w) => add(w, '🚧', T('Travaux')));
  }
  setInterval(() => { if (!S.nav && !S.preview && MK.length) drawMarks(); }, 3000);
  const zk = () => document.body.classList.toggle('hzfar', map.getZoom() < 10.5);
  try { map.on('zoomend', zk); } catch (e) { /* */ }
  /* ---------- aires de repos sur la suite du trajet (pour les pauses) ---------- */
  async function restAreas(R) {
    if (!A.overpass || !R || R.total < 20000) return [];
    const pts = sample(R, 1500, 600000);
    const line = pts.map((p) => p.lat.toFixed(4) + ',' + p.lon.toFixed(4)).join(',');
    const q = '[out:json][timeout:25];(nwr["highway"~"^(rest_area|services)$"](around:300,' + line + '););out center 200;';
    try {
      const els = await A.overpass(q);
      const fine = sample(R, 200, 600000);
      return (els || []).map((e) => { const c = e.center || e; const h = nearRoute(fine, { lat: c.lat, lon: c.lon }, 350); return h ? { name: (e.tags && (e.tags.name || (e.tags.highway === 'services' ? T('Aire de service') : T('Aire de repos')))) || T('Aire de repos'), lat: c.lat, lon: c.lon, along: h.along } : null; }).filter(Boolean).sort((a, b) => a.along - b.along);
    } catch (e) { return []; }
  }

  const workRect = (w) => ({ id: 'w:' + w.id, s: w.lat - 0.003, n: w.lat + 0.003, w: w.lon - 0.0045, e: w.lon + 0.0045 });
  function avoidBtn(label, dest, rects) {
    const b = el('<button class="btn soft block">' + IC.work + '<span>' + esc(label) + '</span></button>');
    b.onclick = () => {
      let added = 0, inside = false;
      rects.forEach((r) => { const k = X.avoidAdd(dest, r); if (k === 'ok') added++; if (k === 'inside') inside = true; });
      if (inside && !added) { toast(esc(T('Ton départ ou ta destination est dans cette zone : impossible de l\'éviter.'))); return; }
      if (!added) return;
      toast(esc(T('Nouveau calcul en évitant cette zone…')));
      X.recalc(dest);
    };
    return b;
  }
  /* ---------- aperçu du trajet : ZFE, travaux, faune ---------- */
  const P = { R: null, works: [], animals: [], rest: [], restFor: null, warned: {} };
  function banner(icon, html, warn) { return el('<div class="banner' + (warn ? ' warnb' : '') + '">' + icon + '<span>' + html + '</span></div>'); }
  async function routeExtras(R, dest, body) {
    const go = body.querySelector('#goNav'); if (!go || !R || !R.coords) return;
    let box = body.querySelector('.routex2');
    if (!box) { box = el('<div class="routex2" style="display:flex;flex-direction:column;gap:8px"></div>'); const ref = body.querySelector('.routex') || go; ref.parentNode.insertBefore(box, ref.nextSibling); }
    P.R = R; P.works = []; P.animals = []; P.hazards = []; P.warned = {}; drawMarks();
    const v = A.veh ? A.veh() : {};
    const av = X.avoidList ? X.avoidList(dest) : [];
    if (av.length) {
      const bx = R.avoidN ? banner(IC.work, esc(T('Itinéraire recalculé en évitant {n} zone(s).', { n: R.avoidN }))) : banner(IC.work, esc(T('Les zones à éviter n\'ont pas pu être prises en compte pour ce calcul. Réessaie dans un instant.')), true);
      const undo = el('<button class="btn ghost">' + esc(T('Ne plus éviter')) + '</button>');
      undo.onclick = () => { X.avoidClear(dest); X.recalc(dest); };
      box.appendChild(bx); box.appendChild(undo);
    }
    zfeCrossed(R).forEach((z) => {
      const head = '<b>' + esc(T('Zone à faibles émissions')) + ' : ' + esc(z.n) + '</b> · ';
      // catégorie du véhicule dans la base officielle des ZFE ; vignette déclarée dans « Mon véhicule » (jamais devinée)
      const cat = v.two ? 'rm' : v.isHgv ? 'pl' : (v.type === 'bus' || v.type === 'minibus') ? 'bus' : 'vp';
      const lim = z[cat] != null ? z[cat] : (z.nc ? 0 : null);
      const ca = A.S.vehicle && A.S.vehicle.critair != null ? +A.S.vehicle.critair : (v.type === 'electrique' ? 0 : null);
      const hrs = z.h && z.h[cat] ? ' ' + T('(à certaines heures)') : '';
      const caName = (c) => c === 0 ? T('verte') : c === 6 ? T('non classé') : String(c);
      let txt, warn = false;
      if (lim == null) { txt = T('vignette Crit\'Air obligatoire, les véhicules les plus anciens y sont interdits.'); warn = true; }
      else if (!lim) txt = T('pas de restriction annoncée pour ton type de véhicule, vignette Crit\'Air recommandée.');
      else if (ca === 0) txt = T('accès autorisé avec la vignette Crit\'Air verte.');
      else if (ca == null) { txt = T('Crit\'Air {n} et plus interdits{h}. Indique ta vignette dans Mon véhicule.', { n: lim, h: hrs }); warn = true; }
      else if (ca >= lim) { txt = T('ta vignette Crit\'Air {c} y est interdite{h}.', { c: caName(ca), h: hrs }); warn = true; }
      else txt = T('ta vignette Crit\'Air {c} y est autorisée.', { c: caName(ca) });
      const b = banner(IC.leaf, head + esc(txt) + ' <span class="muted small">' + esc(T('Selon la base officielle des ZFE, à vérifier.')) + '</span>' + (z.u ? ' <a href="' + esc(z.u) + '" target="_blank" rel="noopener" style="color:var(--info)">' + esc(T('Règles officielles')) + '</a>' : ''), warn);
      box.appendChild(b);
      // #037 : contourner la zone si on le souhaite (rectangle autour du périmètre officiel)
      if (X.avoidAdd) {
        const [a, bb, c, d] = zfeBox(z);
        box.appendChild(avoidBtn(T('Contourner cette zone'), dest, [{ id: 'zfe:' + z.n, s: bb, w: a, n: d, e: c }]));
      }
    });
    if (!R.mode || R.mode === 'car') hazardsOnRoute(R).then((hazards) => {
      if (P.R !== R || !box.isConnected) return;
      P.hazards = hazards; drawMarks();
    });
    const [works, animals] = await Promise.all([worksOnRoute(R), animalsOnRoute(R)]);
    if (P.R !== R || !box.isConnected) return;
    P.works = works; P.animals = animals; drawMarks();
    if (works.length) {
      const closed = works.filter((w) => w.cat === 8).length;
      const lines = works.slice(0, 4).map((w) => '<br>· ' + esc(fmtDist(Math.round(w.along / 100) * 100)) + ' : ' + esc(w.cat === 8 ? T('route fermée') : T('travaux')) + (w.road ? ' ' + esc(w.road) : '') + (w.where ? ' (' + esc(w.where) + ')' : '') + (w.delay > 60 ? ' · +' + esc(fmtDur(w.delay)) : '')).join('');
      box.appendChild(banner(IC.work, '<b>' + esc(T(closed ? 'Travaux et fermetures sur le trajet' : 'Travaux sur le trajet')) + ' : ' + works.length + '</b>' + lines, closed > 0));
      // #057 : recalculer en évitant ces endroits (données TomTom en cours, pas de suppositions)
      if (X.avoidAdd) box.appendChild(avoidBtn(T(closed ? 'Éviter ces fermetures et travaux' : 'Éviter ces travaux'), dest, works.slice(0, 8).map(workRect)));
    }
  }
  const prevPreview = X.preview;
  X.preview = (R, dest, body) => {
    if (prevPreview) prevPreview(R, dest, body);
    try { routeExtras(R, dest, body); } catch (e) { /* */ }
  };

  /* ---------- soleil (pour la faune la nuit) ---------- */
  function sunElev(lat, lon, d) {
    const rad = Math.PI / 180, day = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000;
    const g = 2 * Math.PI / 365 * (day - 1 + (d.getUTCHours() - 12) / 24);
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const tst = d.getUTCHours() * 60 + d.getUTCMinutes() + eq + 4 * lon;
    const ha = (tst / 4 - 180) * rad;
    const el2 = Math.asin(Math.sin(lat * rad) * Math.sin(decl) + Math.cos(lat * rad) * Math.cos(decl) * Math.cos(ha));
    return el2 / rad;
  }
  const isDark = () => S.pos ? sunElev(S.pos.lat, S.pos.lon, new Date()) < -2 : (new Date().getHours() >= 18 || new Date().getHours() < 7);

  /* ---------- pendant la navigation : pauses, fatigue, faune, travaux, verglas ---------- */
  const D = { driveMs: 0, stopMs: 0, last: Date.now(), nextPause: 2 * 3600000, nightAt: 0, iceAt: 0, iceWarnAt: 0 };
  async function ensureRest() {
    const N = S.nav; if (!N || !N.R) return;
    if (P.restFor === N.R) return;
    P.restFor = N.R; P.rest = [];
    P.rest = await restAreas(N.R);
  }
  function nextRest() {
    const a = alongNow();
    return (P.rest || []).find((r) => r.along > a + 1500 && r.along < a + 60000);
  }
  function pauseToast(msg) {
    const r = nextRest();
    toast(esc(msg) + (r ? '<br>' + esc(T('Prochaine aire : {n} dans {d}', { n: r.name, d: fmtDist(Math.round((r.along - alongNow()) / 100) * 100) })) : ''), r ? { action: T('Voir'), onAction: () => { try { map.flyTo({ center: [r.lon, r.lat], zoom: 14 }); } catch (e) { /* */ } }, ms: 12000 } : { ms: 10000 });
  }
  async function iceCheck() {
    const N = S.nav; if (!N || !N.R || !S.pos) return;
    const a = alongNow() + 12000;
    let i = N.R.cum.findIndex((c) => c >= a); if (i < 0) i = N.R.coords.length - 1;
    const p = N.R.coords[i];
    try {
      const j = await getJson('https://api.open-meteo.com/v1/forecast?latitude=' + p.lat.toFixed(3) + '&longitude=' + p.lon.toFixed(3) + '&current=temperature_2m,relative_humidity_2m,precipitation,snowfall&past_hours=3&hourly=precipitation&forecast_hours=1', 8000);
      const c = j.current || {}; const wet = (c.precipitation || 0) > 0 || (c.snowfall || 0) > 0 || (c.relative_humidity_2m || 0) >= 92 || ((j.hourly && j.hourly.precipitation) || []).some((x) => x > 0);
      if (c.temperature_2m != null && c.temperature_2m <= 1 && wet && Date.now() - D.iceWarnAt > 45 * 60000) {
        D.iceWarnAt = Date.now();
        toast('<b>' + esc(T('Risque de verglas')) + '</b> ' + esc(T('sur la suite du trajet ({t}°). Garde tes distances.', { t: Math.round(c.temperature_2m) })), { ms: 10000 });
      }
    } catch (e) { /* météo indisponible */ }
  }
  setInterval(() => {
    const now = Date.now(), dt = Math.min(now - D.last, 15000); D.last = now;
    const moving = S.speed != null && S.speed > 2.5;
    if (moving) { D.driveMs += dt; D.stopMs = 0; } else { D.stopMs += dt; if (D.stopMs > 12 * 60000) { D.driveMs = 0; D.nextPause = 2 * 3600000; } }
    const N = S.nav;
    if (!N) return;
    const a = alongNow();
    /* #057 · travaux et fermetures sur la suite du trajet : mis à jour toutes les 4 min et après chaque recalcul */
    if (P.R !== N.R && now - (D.worksAt || 0) > 20000 || now - (D.worksAt || 0) > 240000) {
      D.worksAt = now; const R0 = N.R;
      worksOnRoute(R0).then((w) => {
        if (S.nav && S.nav.R === R0) {
          if (P.R !== R0) { P.R = R0; P.animals = []; P.hazards = []; if (!N.mode || N.mode === 'car') hazardsOnRoute(R0).then((h) => { if (P.R === R0) { P.hazards = h; drawMarks(); } }); }
          P.works = w;
          const a2 = alongNow();
          drawClosed(R0, w); drawMarks();
          // route fermée devant : on recalcule automatiquement en l'évitant, sans popup (elle reste en rouge sur la carte)
          const cl = w.find((x) => x.cat === 8 && x.along > a2 + 300 && x.along - a2 < 30000 && !P.warned['c' + x.id]);
          if (cl && X.avoidAdd) { P.warned['c' + cl.id] = 1; if (X.avoidAdd(S.nav.dest, workRect(cl)) === 'ok') X.recalc(S.nav.dest); }
        }
      }).catch(() => { /* trafic indisponible */ });
    }
  }, 5000);

  /* ---------- 25 · carnet de voyage ---------- */
  const V = Object.assign({ c: {}, cols: {}, km: 0, since: Date.now() }, store.get('routa.voyage', {}));
  let vLast = null, vSaveAt = 0;
  const vSave = () => store.set('routa.voyage', V);
  setInterval(() => {
    let ch = false;
    if (S.country && !V.c[S.country]) { V.c[S.country] = Date.now(); ch = true; }
    if (S.pos) {
      if (vLast && S.speed != null && S.speed > 2) { const d = dist(vLast, S.pos); if (d < 2000) { V.km += d / 1000; ch = Date.now() - vSaveAt > 60000 || ch; } }
      vLast = { lat: S.pos.lat, lon: S.pos.lon };
      if (S.speed != null && S.speed > 2 && S.spots) {
        S.spots.forEach((s) => {
          if ((s.category === 'route' || s.category === 'vue') && !V.cols[s.id] && dist(S.pos, s) < 300) {
            V.cols[s.id] = { n: s.name, at: Date.now(), lat: s.lat, lon: s.lon }; ch = true;
          }
        });
      }
    }
    if (ch) { vSaveAt = Date.now(); vSave(); }
  }, 10000);
  const flag = (cc) => /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '';
  let resetArm = 0;
  function openVoyage() {
    const C = window.ROUTA_COUNTRIES || {};
    const cs = Object.entries(V.c).sort((a, b) => a[1] - b[1]);
    const cols = Object.entries(V.cols).sort((a, b) => b[1].at - a[1].at);
    const body = openSheet(T('Carnet de voyage'),
      '<div class="limgrid">' + [[cs.length, T('pays')], [cols.length, T('cols et routes')], [Math.round(V.km), 'km']].map(([n, l]) => '<div class="limcell"><div class="limv">' + n + '</div><div class="sub">' + esc(l) + '</div></div>').join('') + '</div>' +
      '<h3>' + esc(T('Pays traversés')) + '</h3>' +
      (cs.length ? '<div class="row wrap">' + cs.map(([cc]) => '<span class="pill">' + flag(cc) + ' ' + esc(T((C[cc] && C[cc].name) || cc)) + '</span>').join('') + '</div>' : '<p class="muted small">' + esc(T('Les pays où tu roules avec ROUTACK s\'ajoutent ici tout seuls.')) + '</p>') +
      '<h3>' + esc(T('Mes voyages')) + '</h3>' +
      '<button class="btn block" id="vyAdd">' + esc('+ ' + T('Ajouter un voyage')) + '</button>' +
      (V.notes || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((n) => '<button class="card tap" data-note="' + esc(n.id) + '"><div class="ico" style="background:#FFB86B">' + IC.globe + '</div><div class="grow"><b>' + esc(n.place) + '</b><div class="sub">' + esc([n.date ? new Date(n.date + 'T12:00').toLocaleDateString(A.I18N && A.I18N.lang === 'sr' ? 'sr-Latn' : (A.I18N && A.I18N.lang) || 'fr', { day: 'numeric', month: 'long', year: 'numeric' }) : '', n.cc ? flag(n.cc) + ' ' + T((C[n.cc] && C[n.cc].name) || n.cc) : ''].filter(Boolean).join(' · ')) + '</div>' + (n.note ? '<div class="sub">' + esc(n.note) + '</div>' : '') + '</div></button>').join('') +
      '<h3>' + esc(T('Cols, routes et points de vue')) + '</h3>' +
      (cols.length ? cols.slice(0, 40).map(([id, c]) => '<button class="card tap" data-id="' + esc(id) + '"><div class="ico" style="background:#8EC5FF">' + IC.globe + '</div><div class="grow"><b>' + esc(c.n) + '</b><div class="sub">' + esc(new Date(c.at).toLocaleDateString(A.I18N && A.I18N.lang ? A.I18N.lang : 'fr')) + '</div></div></button>').join('') : '<p class="muted small">' + esc(T('Passe par un col ou une belle route de la liste « Spots » : elle s\'ajoute ici.')) + '</p>') +
      (cols.length ? '<button class="btn soft block" id="vyMap">' + esc(T('Voir sur la carte')) + '</button>' : '') +
      '<button class="btn ghost" id="vyReset">' + esc(T('Remettre le carnet à zéro')) + '</button>' +
      '<p class="muted small">' + esc(T('Ton carnet reste sur ce téléphone.')) + '</p>', 'voyage');
    body.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { if (A.openSpot && S.spots && S.spots.get(b.dataset.id)) A.openSpot(b.dataset.id); }; });
    body.querySelector('#vyAdd').onclick = () => openNote(null);
    body.querySelectorAll('[data-note]').forEach((b) => { b.onclick = () => openNote(b.dataset.note); });
    const vm = body.querySelector('#vyMap');
    if (vm) vm.onclick = () => { try { const bb = new window.maplibregl.LngLatBounds(); cols.forEach(([, c]) => bb.extend([c.lon, c.lat])); closeSheet(); map.fitBounds(bb, { padding: 80, maxZoom: 12, duration: 800 }); } catch (e) { /* */ } };
    body.querySelector('#vyReset').onclick = (e) => {
      if (Date.now() - resetArm > 4000) { resetArm = Date.now(); e.target.textContent = T('Touche encore pour tout effacer'); return; }
      V.c = {}; V.cols = {}; V.notes = []; V.km = 0; V.since = Date.now(); vSave(); openVoyage();
    };
  }

  /* Voyages ajoutés à la main : lieu, date, pays, note */
  function openNote(id) {
    const C = window.ROUTA_COUNTRIES || {};
    V.notes = V.notes || [];
    const n = V.notes.find((x) => x.id === id) || { id: 'n' + Date.now(), place: '', date: new Date().toISOString().slice(0, 10), cc: S.country || '', note: '' };
    const ccs = Object.keys(C).sort((a, b) => T(C[a].name || a).localeCompare(T(C[b].name || b)));
    const body = openSheet(T(id ? 'Modifier le voyage' : 'Ajouter un voyage'),
      '<label class="field" for="vnPlace">' + esc(T('Lieu')) + '<input id="vnPlace" type="text" maxlength="80" value="' + esc(n.place) + '" placeholder="' + esc(T('Ville, col, lieu…')) + '"></label>' +
      (S.pos ? '<button class="btn soft block" id="vnHere">' + esc(T('Utiliser ma position actuelle')) + '</button>' : '') +
      '<label class="field" for="vnDate">' + esc(T('Date')) + '<input id="vnDate" type="date" value="' + esc(n.date || '') + '"></label>' +
      '<label class="field" for="vnCc">' + esc(T('Pays')) + '<select id="vnCc"><option value="">—</option>' + ccs.map((c) => '<option value="' + c + '"' + (c === n.cc ? ' selected' : '') + '>' + flag(c) + ' ' + esc(T(C[c].name || c)) + '</option>').join('') + '</select></label>' +
      '<label class="field" for="vnNote">' + esc(T('Note')) + '<textarea id="vnNote" rows="3" maxlength="400">' + esc(n.note || '') + '</textarea></label>' +
      '<button class="btn block" id="vnSave">' + esc(T('Enregistrer')) + '</button>' +
      (id ? '<button class="btn ghost block" id="vnDel">' + esc(T('Supprimer')) + '</button>' : '') +
      '<button class="btn ghost block" id="vnBack">' + esc(T('Retour')) + '</button>', 'voyadd');
    const here = body.querySelector('#vnHere');
    if (here) here.onclick = async () => {
      n.lat = S.pos.lat; n.lon = S.pos.lon;
      try { const g = A.geoReverse ? await A.geoReverse(S.pos) : null; const nm = g && (g.city || g.street); if (nm) body.querySelector('#vnPlace').value = nm; if (g && g.cc) body.querySelector('#vnCc').value = g.cc; } catch (e) { /* */ }
      if (S.country) body.querySelector('#vnCc').value = S.country;
    };
    body.querySelector('#vnSave').onclick = () => {
      const place = body.querySelector('#vnPlace').value.trim();
      if (!place) { body.querySelector('#vnPlace').focus(); return; }
      n.place = place; n.date = body.querySelector('#vnDate').value; n.cc = body.querySelector('#vnCc').value; n.note = body.querySelector('#vnNote').value.trim();
      if (!V.notes.includes(n)) V.notes.push(n);
      if (n.cc && !V.c[n.cc]) V.c[n.cc] = n.date ? Date.parse(n.date + 'T12:00') || Date.now() : Date.now();
      vSave(); openVoyage();
    };
    const del = body.querySelector('#vnDel');
    if (del) del.onclick = () => { V.notes = V.notes.filter((x) => x.id !== n.id); vSave(); openVoyage(); };
    body.querySelector('#vnBack').onclick = openVoyage;
  }
  const tiles0 = X.tiles;
  X.tiles = () => (tiles0 ? tiles0() : []).concat([['voyage', IC.globe, T('Carnet de voyage')]]);
  const open0 = X.open;
  X.open = (k) => { if (k === 'voyage') { openVoyage(); return true; } return open0 ? open0(k) : false; };

  /* ---------- 36 · trajets habituels (maison ↔ travail) ---------- */
  async function commuteCheck() {
    try {
      if (!TT || !X.route || S.nav || S.preview || !S.pos || document.hidden) return;
      const d = new Date(), day = d.getDay(), h = d.getHours() + d.getMinutes() / 60;
      if (day === 0 || day === 6) return;
      const fav = (slot) => (S.favs || []).find((f) => f.slot === slot);
      const home = fav('home'), work = fav('work');
      if (!home || !work) return;
      let from = null, to = null, label = '';
      if (h >= 5.5 && h <= 10 && dist(S.pos, home) < 1500) { from = home; to = work; label = 'Vers Travail'; }
      else if (h >= 15.5 && h <= 20 && dist(S.pos, work) < 1500) { from = work; to = home; label = 'Vers Maison'; }
      if (!to || dist(from, to) < 2000) return;
      const key = 'routa.commute.' + d.toDateString() + '.' + label;
      if (store.get(key, false)) return;
      const R = await X.route(S.pos, to);
      if (!R || S.nav || S.preview) return;
      store.set(key, true);
      const delay = R.trafficDelay || 0;
      toast('<b>' + esc(T(label)) + '</b> : ' + esc(fmtDur(R.duration)) + ' · ' + esc(delay > 120 ? T('bouchons +{t}', { t: fmtDur(delay) }) : T('trafic fluide')), { action: T('Y aller'), onAction: () => chooseDestination({ name: to.name, sub: to.addr || '', lat: to.lat, lon: to.lon, fav: true }), ms: 12000 });
    } catch (e) { /* trafic indisponible */ }
  }
  setTimeout(commuteCheck, 9000);
  setInterval(commuteCheck, 5 * 60000);
})();
