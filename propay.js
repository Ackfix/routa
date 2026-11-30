/* ROUTACK – abonnement PRO : BASE, RIEN N'EST PAYANT NI ACTIVÉ.
   - ROUTA_PRO.active() dit si les fonctions PRO sont ouvertes. Tant que config.js n'a pas proPay: true, TOUT reste ouvert (tests).
   - Écran « ROUTACK PRO » (prix validés le 17/11, essai 7 jours, mensuel / annuel -20 %), visible seulement en aperçu :
     ajouter ?pro=1 à l'adresse de l'app, ou proPreview: true dans config.js. Les boutons d'achat restent « Bientôt disponible ».
   - À l'activation : brancher Google Play Billing / Apple In-App Purchase (extension native, nouvelle version des apps),
     les prix affichés viendront alors des stores (dans la monnaie du téléphone). */
(function () {
  'use strict';
  const A = window.ROUTA, X = window.ROUTA_X;
  if (!A || !X) return;
  const { esc, openSheet, store } = A;
  const CFG = A.CFG || window.ROUTA_CONFIG || {};
  const T = (s, v) => { let o = (A.I18N && A.I18N.t) ? A.I18N.t(s) : s; if (v) Object.keys(v).forEach((k) => { o = o.split('{' + k + '}').join(v[k]); }); return o; };

  // Droits : sur l'app Android, confirmés par Google Play au lancement (restauration des achats) ; sur le web, tout reste ouvert
  const C = window.Capacitor;
  const BL = C && C.Plugins && C.Plugins.RoutaBilling;
  const native = !!(BL && C.isNativePlatform && C.isNativePlatform());
  const ent = () => store.get('routa.proEnt', null);
  const grant = (on) => { if (on) store.set('routa.proEnt', { until: Date.now() + 3 * 86400000 }); else store.set('routa.proEnt', null); };
  window.ROUTA_PRO = {
    active: () => !CFG.proPay || !native || !!(ent() && ent().until > Date.now()),
    payOn: () => !!CFG.proPay && native
  };
  if (native && CFG.proPay) {
    // PRO offert (amis) : l'e-mail du compte Google figure dans la table pro_offert de Supabase
    const offert = () => { const sb = window.ROUTA_SB; if (!sb) return Promise.resolve(false); return Promise.resolve(sb.rpc('routa_pro_offert')).then((x) => !!(x && x.data === true)).catch(() => null); };
    const check = () => Promise.all([Promise.resolve().then(() => BL.restore()).catch(() => null), offert()]).then((a) => { const r = a[0], o = a[1]; if (r === null && !o) return; /* hors ligne : on garde le droit actuel quelques jours */ grant(!!((r && r.active) || o)); }).catch(() => {});
    setTimeout(check, 3000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }

  // Prix validés par Ackfix (17/11). Turquie à réviser tous les 2-3 mois.
  const ZONES = [
    [['CH', 'LI'], '5,90 CHF', '56,90 CHF'],
    [['FR', 'DE', 'AT', 'BE', 'NL', 'MC'], '4,99 €', '47,99 €'],
    [['IT'], '4,99 €', '48,99 €'],
    [['LU'], '4,99 €', '46,99 €'],
    [['ES'], '3,49 €', '32,99 €'],
    [['PT'], '3,49 €', '33,99 €'],
    [['HR'], '3,59 €', '34,99 €'],
    [['PL'], '14,99 zł', '139,99 zł'],
    [['RO'], '17,99 lei', '169,99 lei'],
    [['RS'], '299 RSD', '2 799 RSD'],
    [['TR'], '99,99 TL', '959,99 TL']
  ];
  const priceFor = (cc) => { const z = ZONES.find((x) => x[0].includes(cc)) || ZONES[1]; return { m: z[1], y: z[2] }; };

  const FEATS = ['Temps de conduite', 'Tournée de livraisons', 'Mes échéances', 'Cadran de conduite', 'Plusieurs véhicules', 'Spots, routes et cols', 'Convois'];

  function openPay() {
    const pr = priceFor(A.S.country || 'CH');
    let plan = 'y';
    const body = openSheet('ROUTACK PRO',
      '<p class="muted" style="margin:0">' + esc(T('Toutes les fonctions avancées de ROUTACK, pour la route et pour les pros.')) + '</p>' +
      '<div class="ppfeat">' + FEATS.map((f) => '<span>✓ ' + esc(T(f)) + '</span>').join('') + '</div>' +
      '<div class="ppplans">' +
        '<button class="ppplan" data-p="y"><b>' + esc(T('Annuel')) + '</b><span class="pprice">' + esc(pr.y) + '</span><span class="sub">' + esc(T('par an')) + '</span><i class="ppbadge">-20 %</i></button>' +
        '<button class="ppplan" data-p="m"><b>' + esc(T('Mensuel')) + '</b><span class="pprice">' + esc(pr.m) + '</span><span class="sub">' + esc(T('par mois')) + '</span></button>' +
      '</div>' +
      '<p class="small" style="margin:0"><b>' + esc(T('7 jours d\'essai gratuit')) + '</b></p>' +
      '<button class="btn block" id="ppBuy"' + (window.ROUTA_PRO.payOn() ? '' : ' disabled') + '>' + esc(window.ROUTA_PRO.payOn() ? T('Essayer 7 jours gratuitement') : T('Bientôt disponible')) + '</button>' +
      '<button class="btn ghost" id="ppRestore"' + (window.ROUTA_PRO.payOn() ? '' : ' disabled') + '>' + esc(T('Restaurer mes achats')) + '</button>' +
      '<p class="muted small" id="ppMsg"></p>' +
      '<p class="muted small">' + esc(T('Après l\'essai, l\'abonnement se renouvelle automatiquement au même prix, sauf si tu l\'annules au moins 24 h avant la fin de la période dans les réglages de ton compte Google Play ou Apple. Le paiement passe par Google Play ou l\'App Store.')) + '</p>' +
      '<p class="small"><a href="confidentialite.html" target="_blank" rel="noopener">' + esc(T('Conditions et confidentialité')) + '</a></p>' +
      (CFG.proPay ? '' : '<p class="muted small">' + esc(T('Pendant les tests, toutes les fonctions sont gratuites.')) + '</p>'), 'propay');
    const draw = () => body.querySelectorAll('.ppplan').forEach((b) => b.classList.toggle('on', b.dataset.p === plan));
    body.querySelectorAll('.ppplan').forEach((b) => { b.onclick = () => { plan = b.dataset.p; draw(); }; });
    draw();
    const msg = (m) => { const e = body.querySelector('#ppMsg'); if (e) e.textContent = m; };
    // prix réels de Google Play (dans la monnaie du téléphone)
    if (window.ROUTA_PRO.payOn()) Promise.resolve().then(() => BL.products()).then((r) => {
      (r.offers || []).forEach((o) => {
        const last = o.phases[o.phases.length - 1];
        const b = body.querySelector('.ppplan[data-p="' + (o.plan === 'annuel' ? 'y' : 'm') + '"] .pprice');
        if (b && last) b.textContent = last.price;
      });
    }).catch(() => { /* on garde les prix affichés */ });
    const done = (r) => {
      if (r && r.active) { grant(true); msg(T('ROUTACK PRO est activé. Merci !')); setTimeout(() => { const c = document.querySelector('#sheet .close, .sheet .close'); if (c) c.click(); }, 1200); }
      else if (!(r && r.canceled)) msg(T('Achat non terminé. Réessaie dans un instant.'));
    };
    const buy = body.querySelector('#ppBuy'), res = body.querySelector('#ppRestore');
    if (buy && window.ROUTA_PRO.payOn()) buy.onclick = () => { msg(''); Promise.resolve().then(() => BL.products()).then(() => BL.buy({ plan: plan === 'y' ? 'annuel' : 'mensuel' })).then(done).catch(() => msg(T('Achat non terminé. Réessaie dans un instant.'))); };
    if (res && window.ROUTA_PRO.payOn()) res.onclick = () => { BL.restore().then((r) => { if (r && r.active) done(r); else msg(T('Aucun abonnement trouvé.')); }).catch(() => msg(T('Achat non terminé. Réessaie dans un instant.'))); };
  }

  const open0 = X.open;
  X.open = (k) => { if (k === 'propay') { openPay(); return true; } return open0 ? open0(k) : false; };
  // Fonctions PRO : sur l'app Android, l'écran d'abonnement s'ouvre à la place (posé une fois tous les scripts chargés)
  const GATED = ['plan', 'convoy', 'events', 'checklists', 'cols', 'voyage', 'pro', 'tour', 'docs', 'prolog', 'truckstop', 'restrictions', 'drive', 'dash'];
  window.addEventListener('DOMContentLoaded', () => {
    const o = X.open;
    X.open = (k) => { if (GATED.includes(k) && window.ROUTA_PRO.payOn() && !window.ROUTA_PRO.active()) { openPay(); return true; } return o ? o(k) : false; };
  });
  // Aperçu uniquement (rien de visible pour les testeurs) : ?pro=1 dans l'adresse, ou proPreview dans config.js
  if (CFG.proPreview || /[?&]pro=1\b/.test(location.search)) setTimeout(openPay, 2500);
})();
