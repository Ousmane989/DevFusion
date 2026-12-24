/* Karat Logistique — utilitaires partagés (pages publiques et espaces). */
window.LV = (function () {
  'use strict';

  const ICONS = {
    truck: '<path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    cart: '<path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
    box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M19 20a4 4 0 0 1-4 2h-2"/>',
    warehouse: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 6 5.5"/>',
    store: '<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5V20h16V9.5M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M10 20v-5h4v5"/>',
    bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h5l4.5 8M9 9 7.5 6H5M14 9l1.5-3H18"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
    chat: '<path d="M4 5h16v11H8l-4 4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4l-5.5 2.9 1-6.2L3 9.7l6.2-.9z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  };
  function icon(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }
  const WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3z"/></svg>';

  // Logo officiel Karat Logistique (version claire / version nuit) ; « sub »
  // nomme l'espace sous le logo dans le menu des espaces.
  function brand(sub) {
    return '<a href="/livreur" class="brand brand-logo"><img class="logo-light" src="/livreur/img/logo-h.png?v=2" alt="Karat Logistique" />' +
      '<img class="logo-dark" src="/livreur/img/logo-h-dark.png?v=2" alt="Karat Logistique" />' + (sub ? '<small>' + sub + '</small>' : '') + '</a>';
  }

  // ----- Carte de la Mauritanie (SVG, projection équirectangulaire) -----
  // Contour simplifié du pays (longitude, latitude).
  const MR_BORDER = [[-12.17, 14.62], [-12.83, 15.3], [-13.44, 16.04], [-14.1, 16.3], [-14.58, 16.6], [-15.14, 16.59], [-15.62, 16.37], [-16.12, 16.46], [-16.46, 16.14], [-16.55, 16.67], [-16.27, 17.17], [-16.15, 18.11], [-16.26, 19.1], [-16.38, 19.59], [-16.28, 20.09], [-16.54, 20.57], [-17.06, 21.0], [-16.85, 21.33], [-12.93, 21.33], [-13.12, 22.77], [-12.87, 23.28], [-11.94, 23.37], [-11.97, 25.93], [-8.69, 25.88], [-8.68, 27.4], [-4.92, 24.97], [-6.45, 24.96], [-5.97, 20.64], [-5.49, 16.33], [-5.32, 16.2], [-5.54, 15.5], [-9.55, 15.49], [-9.7, 15.26], [-10.09, 15.33], [-10.65, 15.13], [-11.35, 15.41], [-11.67, 15.39], [-11.83, 14.8]];
  // Coordonnées des villes desservies (clé = nom de zone sans accents).
  const MR_CITIES = {
    nouakchott: [-15.98, 18.09], nouadhibou: [-17.03, 20.94], rosso: [-15.81, 16.51], boutilimit: [-14.69, 17.55],
    akjoujt: [-14.38, 19.75], aleg: [-13.91, 17.05], boghe: [-14.28, 16.59], kaedi: [-13.51, 16.15], atar: [-13.05, 20.52],
    tidjikja: [-11.43, 18.55], kiffa: [-11.4, 16.62], selibaby: [-12.18, 15.16], aioun: [-9.61, 16.66], nema: [-7.26, 16.62],
    zouerate: [-12.48, 22.73], chinguetti: [-12.36, 20.46], ouadane: [-11.62, 20.93], tichitt: [-9.5, 18.45], bir_moghrein: [-11.62, 25.23],
  };
  const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');
  const K = 34;
  const px = (lon, lat) => [Math.round(((lon + 17.6) * 0.94 * K) * 10) / 10, Math.round(((27.8 - lat) * K) * 10) / 10];

  // zones : [{ id, name, delay, kind }] ; opts.only = nom de zone à mettre en avant.
  function mapSvg(zones, opts) {
    opts = opts || {};
    const W = Math.ceil(13.2 * 0.94 * K) + 10;
    const H = Math.ceil(13.6 * K);
    const hq = px.apply(null, MR_CITIES.nouakchott);
    const d = 'M' + MR_BORDER.map((p) => px(p[0], p[1]).join(',')).join(' L') + ' Z';
    let grid = '';
    for (let lon = -16; lon <= -5; lon += 2) { const a = px(lon, 27.6), b = px(lon, 14.2); grid += '<line class="grid-l" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>'; }
    for (let lat = 16; lat <= 26; lat += 2) { const a = px(-17.6, lat), b = px(-4.4, lat); grid += '<line class="grid-l" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>'; }
    let routes = '';
    let cities = '';
    let n = 0;
    (zones || []).filter((z) => z.kind !== 'commune').forEach((z) => {
      const c = MR_CITIES[norm(z.name)];
      if (!c) return;
      const p = px(c[0], c[1]);
      if (opts.only && norm(opts.only) !== norm(z.name)) return;
      const mx = (hq[0] + p[0]) / 2 + (p[1] - hq[1]) * 0.18;
      const my = (hq[1] + p[1]) / 2 - (p[0] - hq[0]) * 0.18;
      const path = 'M' + hq.join(',') + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + p.join(',');
      // Itinéraire + petit colis qui circule dessus en boucle.
      routes += '<path class="route' + (opts.only ? ' on' : '') + '" style="--i:' + n + '" data-route="' + z.id + '" d="' + path + '"/>' +
        '<circle class="mover" r="3.6" style="--i:' + n + '"><animateMotion dur="' + (2.6 + (n % 4) * 0.6).toFixed(1) + 's" begin="' + (n * 0.3).toFixed(1) + 's" repeatCount="indefinite" path="' + path + '"/></circle>';
      const left = p[0] > W - 90;
      cities += '<g class="city" style="--i:' + (n++) + '" data-zone="' + z.id + '" tabindex="0"><title>' + esc(z.name) + ' — livraison en ' + esc(z.delay) + '</title>' +
        '<circle class="dot" cx="' + p[0] + '" cy="' + p[1] + '" r="5.5"/><text x="' + (p[0] + (left ? -10 : 10)) + '" y="' + (p[1] + 4) + '"' + (left ? ' text-anchor="end"' : '') + '>' + esc(z.name) + '</text></g>';
    });
    return '<svg class="mr-map" viewBox="-6 -6 ' + (W + 12) + ' ' + (H + 12) + '" role="img" aria-label="Carte de la Mauritanie : agence à Nouakchott et villes desservies">' +
      '<defs><linearGradient id="mrLand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1f7a"/><stop offset="1" stop-color="#140b40"/></linearGradient>' +
      '<clipPath id="mrClip"><path d="' + d + '"/></clipPath></defs>' + grid +
      '<path class="land" d="' + d + '"/>' +
      '<g clip-path="url(#mrClip)" opacity=".12"><path d="M0 ' + H * 0.35 + ' Q' + W * 0.5 + ' ' + H * 0.25 + ' ' + W + ' ' + H * 0.4 + '" stroke="#ffffff" stroke-width="40" fill="none"/></g>' +
      '<text class="ocean-lbl" x="4" y="' + Math.round(H * 0.82) + '" transform="rotate(-90 4 ' + Math.round(H * 0.82) + ')">OCÉAN ATLANTIQUE</text>' +
      routes + cities +
      '<g class="hq"><circle class="pulse" cx="' + hq[0] + '" cy="' + hq[1] + '" r="9"/><circle class="core" cx="' + hq[0] + '" cy="' + hq[1] + '" r="9"/>' +
      '<text x="' + (hq[0] + 15) + '" y="' + (hq[1] + 5) + '">Nouakchott · Agence</text></g></svg>';
  }

  async function api(path, body, method) {
    const res = await fetch('/api/livreur' + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch (_) { /* réponse vide */ }
    return { ok: res.ok, status: res.status, data };
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function money(n) { return Math.round(Number(n) || 0).toLocaleString('fr-FR') + ' MRU'; }

  // ----- Bilan (clôture) imprimable : partenaire ou agence -----
  // d = réponse de /partner/bilan ou /agency/bilan ; agency = vue agence
  // (partage des frais livreur / agence et gains des livreurs).
  function bilanDoc(d, agency) {
    const fr = (x) => x.split('-').reverse().join('/');
    const pct = (v) => (v == null ? '—' : v + ' %');
    const t = d.totals;
    const period = d.from === d.to ? 'Journée du ' + fr(d.from) : 'Période du ' + fr(d.from) + ' au ' + fr(d.to);
    const sec = (ic, title) => '<h3 class="bl-h">' + icon(ic) + '<span>' + title + '</span></h3>';
    let h = '<div class="bl-doc"><div class="bl-top"><img src="/livreur/img/logo-h.png?v=2" alt="Karat Logistique" /><div><small>Imprimé le ' + date(d.generated_at, true) + '</small>' +
      '<h2>' + (d.partner ? esc(d.partner.name) : 'Bilan de l\'agence') + '</h2><p>' + period.toUpperCase() + '</p></div></div>';
    if (d.partner) {
      h += sec('warehouse', 'État du stock');
      h += d.stock.length
        ? '<table class="bl-t"><thead><tr><th>Article</th><th class="num">Stock initial</th><th class="num">Livrés</th><th class="num">Stock restant</th><th class="num">Prix unitaire</th><th class="num">Valeur du stock</th></tr></thead><tbody>' +
          d.stock.map((s) => '<tr><td><b>' + esc(s.name) + '</b></td><td class="num">' + s.initial + '</td><td class="num bl-o">' + s.delivered + '</td><td class="num bl-g">' + s.remaining + '</td><td class="num">' + (s.price ? money(s.price) : '—') + '</td><td class="num">' + (s.price ? money(s.value) : '—') + '</td></tr>').join('') +
          '<tr class="bl-total"><td>TOTAL</td><td class="num">' + d.stock.reduce((a, s) => a + s.initial, 0) + '</td><td class="num bl-o">' + d.stock.reduce((a, s) => a + s.delivered, 0) + '</td><td class="num">' + d.stock.reduce((a, s) => a + s.remaining, 0) + '</td><td></td><td class="num bl-o">' + money(d.stock.reduce((a, s) => a + s.value, 0)) + '</td></tr></tbody></table>'
        : '<p class="dim">Aucun article en stock.</p>';
    }
    h += sec('truck', 'Détail des livraisons effectuées') + '<p class="bl-count">Nombre de commandes livrées : <b>' + t.orders + '</b> · Produits livrés : <b>' + t.items + '</b></p>';
    h += d.orders.length
      ? '<div class="table-wrap"><table class="bl-t bl-orders"><thead><tr><th>Commande</th>' + (d.partner ? '' : '<th>Partenaire</th>') + '<th>Client</th><th>Produits</th><th class="num">Encaissé</th><th class="num">Livraison</th>' +
        (agency ? '<th class="num">Part livreur</th><th class="num">Part agence</th>' : '') + '<th class="num">Net partenaire</th></tr></thead><tbody>' +
        d.orders.map((o) => '<tr><td><span class="code">' + esc(o.code) + '</span><br><span class="muted">' + date(o.date, true) + (o.courier ? ' · ' + esc(o.courier) : '') + '</span></td>' + (d.partner ? '' : '<td>' + esc(o.partner || '—') + '</td>') +
          '<td>' + esc(o.recipient) + '<br><span class="muted">' + esc(phoneFmt(o.phone)) + (o.zone ? ' · ' + esc(o.zone) : '') + '</span></td>' +
          '<td>' + esc(o.products || '—') + '<br><span class="muted">' + o.items + ' produit' + (o.items > 1 ? 's' : '') + '</span></td><td class="num"><b>' + money(o.collected) + '</b></td><td class="num">' + money(o.fee) + '</td>' +
          (agency ? '<td class="num">' + money(o.courier_share) + '</td><td class="num">' + money(o.agency_share) + '</td>' : '') +
          '<td class="num">' + money(o.partner_net) + '</td></tr>').join('') + '</tbody></table></div>'
      : '<p class="dim">Aucune livraison sur cette période.</p>';
    h += sec('chart', 'Récapitulatif') + '<div class="bl-recap">' +
      '<div><span>Encaissements totaux</span><b>' + money(t.collected) + '</b></div><div><span>Ventes (montant des produits)</span><b>' + money(t.sales) + '</b></div>' +
      '<div><span>Frais de livraison totaux</span><b>' + money(t.fees) + '</b></div>' +
      (agency ? '<div><span>Part des livreurs</span><b>' + money(t.courier) + '</b></div><div><span>Part de l\'agence</span><b>' + money(t.agency) + '</b></div>' : '<div><span>Produits livrés</span><b>' + t.items + '</b></div>') +
      '</div><div class="bl-due"><span>Reliquat à verser ' + (d.partner ? 'au partenaire' : 'aux partenaires') + '</span><b>' + money(t.partner_due) + '</b></div>';
    if (d.partner && d.stock.length) {
      h += '<div class="bl-recap bl-green"><div><span>Stock restant total</span><b>' + d.stock.reduce((a, s) => a + s.remaining, 0) + ' unités</b></div><div><span>Valeur du stock restant</span><b>' + money(d.stock.reduce((a, s) => a + s.value, 0)) + '</b></div></div>';
    }
    if (agency && d.couriers.length) {
      h += sec('bike', 'Gains des livreurs') + '<table class="bl-t"><thead><tr><th>Livreur</th><th class="num">Commandes</th><th class="num">Produits</th><th class="num">Argent encaissé</th><th class="num">Gain du livreur</th><th class="num">À remettre à l\'agence</th></tr></thead><tbody>' +
        d.couriers.map((c) => '<tr><td><b>' + esc(c.name) + '</b></td><td class="num">' + c.orders + '</td><td class="num">' + c.items + '</td><td class="num">' + money(c.collected) + '</td><td class="num bl-o"><b>' + money(c.share) + '</b></td><td class="num">' + money(c.remit != null ? c.remit : c.collected) + '</td></tr>').join('') + '</tbody></table>';
    }
    h += sec('shield', 'Bilan des performances') + '<div class="bl-perf"><div><b>' + d.perf.delivered + '</b><span>Commandes livrées</span></div><div><b>' + pct(d.perf.confirm_rate) + '</b><span>Taux de confirmation</span></div><div><b>' + pct(d.perf.delivery_rate) + '</b><span>Taux de livraison</span></div></div>';
    h += '<p class="bl-foot">Document généré automatiquement par Karat Logistique · ' + date(d.generated_at, true) + '</p></div>';
    return h;
  }
  function phoneFmt(p) {
    const d = String(p || '').replace(/\D/g, '');
    if (d.length === 11 && d.startsWith('222')) return '+222 ' + d.slice(3).replace(/(\d{2})(?=\d)/g, '$1 ');
    return p || '';
  }
  function date(s, withTime) {
    if (!s) return '';
    const d = new Date(String(s).replace(' ', 'T') + 'Z');
    if (isNaN(d)) return s;
    const opt = withTime ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' };
    return d.toLocaleString('fr-FR', opt);
  }
  function badge(status, label) {
    return '<span class="badge st-' + esc(status) + '">' + esc(label || status) + '</span>';
  }
  const USER_STATUS = { pending: 'En attente', active: 'Actif', suspended: 'Suspendu' };

  function msg(el, type, text) {
    if (!el) return;
    el.className = 'form-msg show ' + type;
    el.textContent = text;
  }
  function clearMsg(el) { if (el) el.className = 'form-msg'; }

  let toastTimer;
  function toast(text, isError) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = text;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast' + (isError ? ' error' : ''); }, 3200);
  }

  // Modale générique : LV.modal(titre, html, {wide}) -> élément du contenu.
  function modal(title, html, opts) {
    let m = document.getElementById('lv-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'lv-modal';
      m.className = 'modal';
      m.innerHTML = '<div class="modal-box"><button class="modal-close" aria-label="Fermer">×</button><h2></h2><div class="modal-body"></div></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.modal-close')) closeModal(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
    }
    m.querySelector('.modal-box').classList.toggle('wide', !!(opts && opts.wide));
    m.querySelector('h2').textContent = title;
    const body = m.querySelector('.modal-body');
    body.innerHTML = html;
    m.classList.add('open');
    return body;
  }
  function closeModal() { const m = document.getElementById('lv-modal'); if (m) m.classList.remove('open'); }

  function formData(form) {
    const o = {};
    new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; });
    return o;
  }

  // Envoi de formulaire avec bouton désactivé + message d'erreur.
  async function submit(form, path, extra, method) {
    const btn = form.querySelector('[type=submit]');
    const box = form.querySelector('.form-msg');
    clearMsg(box);
    if (btn) btn.disabled = true;
    try {
      const r = await api(path, Object.assign(formData(form), extra || {}), method);
      if (!r.ok) msg(box, 'error', r.data.error || 'Une erreur est survenue.');
      return r;
    } catch (_) {
      msg(box, 'error', 'Connexion impossible. Vérifiez votre réseau.');
      return { ok: false, data: {} };
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  let infoCache;
  // Infos publiques (contact, zones). Si l'API ne répond pas (serveur ou base
  // indisponible), on utilise les valeurs par défaut du site pour que la carte
  // et la liste des villes restent visibles.
  function info() {
    if (!infoCache) {
      infoCache = api('/info')
        .then((r) => (r.ok && r.data && r.data.zones && r.data.zones.length ? r.data : Promise.reject()))
        .catch(() => fetch('/livreur/defaults.json', { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((d) => ({ contact: d.contact, fee_per_item: d.fee_per_item, statuses: {}, offline: true,
            zones: d.zones.map((z, i) => Object.assign({ id: i + 1 }, z)) }))
          .catch(() => ({ contact: null, zones: [], fee_per_item: 0, statuses: {} })));
    }
    return infoCache;
  }

  function zoneOptions(zones, selected) {
    const groups = {};
    zones.forEach((z) => { (groups[z.region] = groups[z.region] || []).push(z); });
    return '<option value="">Choisir la zone…</option>' + Object.keys(groups).map((g) =>
      '<optgroup label="' + esc(g) + '">' + groups[g].map((z) =>
        '<option value="' + z.id + '"' + (String(selected) === String(z.id) ? ' selected' : '') + '>' + esc(z.name) + ' — ' + esc(z.delay) + '</option>').join('') + '</optgroup>').join('');
  }

  // Bouton jour / nuit (le comportement est dans theme.js).
  function langButton() {
    return window.LVI18N ? window.LVI18N.button() : '';
  }
  function themeButton() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return '<button class="theme-toggle" type="button" data-theme-toggle aria-label="Mode jour / nuit" aria-pressed="' + dark + '" title="' + (dark ? 'Passer en mode jour' : 'Passer en mode nuit') + '">' +
      '<span class="tt-sky"><i></i><i></i><i></i></span><span class="tt-cloud"></span>' +
      '<span class="tt-knob">' + icon('sun', 'tt-sun') + icon('moon', 'tt-moon') + '</span></button>';
  }

  // ----- En-tête / pied de page publics -----
  function trackVisit() {
    try {
      if (sessionStorage.getItem('lv_v_' + location.pathname)) return;
      sessionStorage.setItem('lv_v_' + location.pathname, '1');
    } catch (e) { /* navigation privée : on compte quand même */ }
    try {
      fetch('/api/livreur/visit', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page: location.pathname, referrer: document.referrer || '' }) }).catch(function () {});
    } catch (e) { /* hors ligne */ }
  }

  function publicChrome() {
    trackVisit();
    const h = document.getElementById('lv-header');
    if (h) {
      h.outerHTML = '<div class="topstrip"><div class="container">' +
        '<span class="hide-sm">' + icon('pin', 'ico') + ' Agence à Nouakchott — livraison dans toute la Mauritanie</span>' +
        '<a data-contact="phone" href="#">' + icon('phone', 'ico') + '<span>…</span></a>' +
        '<div class="right"><a data-contact="email" href="#" class="hide-sm">' + icon('mail', 'ico') + '<span>…</span></a>' +
        '<a data-contact="wa" href="#" target="_blank" rel="noopener">' + icon('chat', 'ico') + ' WhatsApp</a></div></div></div>' +
        '<header class="site-header"><div class="container nav">' + brand() +
        '<ul class="nav-links">' +
        '<li><a href="/livreur/commander" class="nav-order">Commander</a></li><li><a href="/livreur#fonctionnement">Fonctionnement</a></li>' +
        '<li><a href="/livreur#carte">Couverture</a></li><li><a href="/livreur#tarif">Tarif</a></li>' +
        '<li><a href="/livreur/suivi">Suivi colis</a></li><li><a href="/livreur#contact">Contact</a></li></ul>' +
        '<div class="nav-cta"><a href="/livreur/partenaire" class="btn btn-ghost btn-sm">' + icon('user', 'ico') + ' Espace partenaire</a>' +
        '<a href="/livreur/inscription-livreur" class="btn btn-primary btn-sm nav-courier">' + icon('truck', 'ico') + ' Devenir livreur</a>' +
        '<a href="/livreur/inscription" class="btn btn-green btn-sm">Devenir partenaire</a></div>' +
        langButton() + themeButton() + '<button class="nav-toggle" aria-label="Menu"><span></span><span></span><span></span></button></div></header>';
      const header = document.querySelector('.site-header');
      header.querySelector('.nav-toggle').addEventListener('click', () => header.classList.toggle('open'));
      header.querySelectorAll('.nav-links a').forEach((a) => a.addEventListener('click', () => header.classList.remove('open')));
    }
    const f = document.getElementById('lv-footer');
    if (f) {
      f.outerHTML = '<div class="flag-stripe"></div><footer class="site-footer"><div class="container"><div class="footer-grid">' +
        '<div><a href="/livreur" class="footer-logo"><img class="logo-light" src="/livreur/img/logo.png?v=2" alt="Karat Logistique" /><img class="logo-dark" src="/livreur/img/logo-dark.png?v=2" alt="Karat Logistique" /></a><p style="margin-top:16px;max-width:340px;font-size:14.5px">L\'agence de livraison des e-commerçants, basée à Nouakchott : stockage, confirmation, livraison dans toutes les wilayas, encaissement et reversement.</p>' +
        '<div class="footer-pay"><span>Espèces</span><span>Bankily</span><span>Masrvi</span><span>Sedad</span></div></div>' +
        '<div><h4>Services</h4><ul><li><a href="/livreur#services">Stockage & préparation</a></li><li><a href="/livreur#services">Confirmation des commandes</a></li><li><a href="/livreur#services">Livraison partout</a></li><li><a href="/livreur#services">Encaissement & reversement</a></li></ul></div>' +
        '<div><h4>Partenaires</h4><ul><li><a href="/livreur/inscription">Devenir partenaire</a></li><li><a href="/livreur/partenaire">Espace partenaire</a></li><li><a href="/livreur/commander">Commander une livraison</a></li><li><a href="/livreur/suivi">Suivre un colis</a></li><li><a href="/livreur/inscription-livreur">Devenir livreur</a></li><li><a href="/livreur#faq">FAQ</a></li></ul></div>' +
        '<div><h4>Contact</h4><ul><li><a data-contact="phone" href="#"><span>…</span></a></li><li><a data-contact="email" href="#"><span>…</span></a></li><li><a data-contact="address"><span>…</span></a></li>' +
        '<li style="margin-top:6px"><a href="/livreur/agence/connexion">' + icon('headset', 'ico') + ' Espace agence</a></li></ul></div>' +
        '</div><div class="footer-bottom"><span>© ' + new Date().getFullYear() + ' Karat Logistique — Nouakchott, République Islamique de Mauritanie</span><span>Vous vendez, on livre</span></div></div></footer>' +
        '<a class="wa-float" data-contact="wa" href="#" target="_blank" rel="noopener" aria-label="WhatsApp">' + WA_SVG + '</a>';
    }
    fillContacts();
    if (window.LVAnim) window.LVAnim.publicExtras();
  }

  async function fillContacts() {
    const d = await info();
    if (!d || !d.contact) return;
    const c = d.contact;
    const tel = 'tel:' + String(c.phone).replace(/[^+\d]/g, '');
    document.querySelectorAll('[data-contact]').forEach((el) => {
      const k = el.getAttribute('data-contact');
      if (k === 'wa') el.href = 'https://wa.me/' + c.whatsapp;
      else if (k === 'phone') { el.href = tel; const s = el.querySelector('span:last-of-type'); if (s) s.textContent = c.phone; }
      else if (k === 'phone-text') el.textContent = c.phone + ' · ' + c.email;
      else if (k === 'email') { el.href = 'mailto:' + c.email; const s = el.querySelector('span:last-of-type'); if (s) s.textContent = c.email; }
      else if (k === 'address') { const s = el.querySelector('span:last-of-type') || el; s.textContent = c.address; }
    });
  }

  // ----- Coque des espaces (barre latérale + onglets) -----
  // sections : [{ id, label, icon }] ; chaque section a un <div data-view="id">.
  const SPACE_TAG = { agence: 'Centre de contrôle', partenaire: 'Partenaire', coursier: 'Livreur' };
  async function appShell(role, sub, sections, onShow) {
    const me = await api('/me');
    if (!me.ok || me.data.user.role !== role) {
      location.href = loginPage(role) + '?suite=' + encodeURIComponent(location.pathname);
      return null;
    }
    const user = me.data.user;
    currentRole = user.role;
    const app = document.querySelector('.app');
    // Chaque espace a sa propre identité visuelle (voir .space-* dans livreur.css).
    document.body.classList.add('space-' + role);
    const side = app.querySelector('.sidebar');
    side.innerHTML = brand(sub) + '<nav class="side-nav">' + sections.map((s) =>
      '<button data-go="' + s.id + '">' + icon(s.icon) + '<span>' + esc(s.label) + '</span><em class="count hidden" data-count="' + s.id + '"></em></button>').join('') +
      '</nav><div class="side-foot"><strong>' + esc(user.business_name || user.name) + '</strong><span class="muted">' + esc(phoneFmt(user.phone)) + '</span>' +
      '<button class="btn btn-ghost btn-sm btn-block" data-logout>' + icon('logout', 'ico') + ' Déconnexion</button></div>';
    app.querySelector('.topbar .actions').insertAdjacentHTML('afterbegin', langButton() + themeButton());
    const title = app.querySelector('.topbar h1');
    title.insertAdjacentHTML('afterend', '<span class="space-tag">' + esc(SPACE_TAG[role] || role) + '</span>');
    function show(id) {
      const s = sections.find((x) => x.id === id) || sections[0];
      side.querySelectorAll('[data-go]').forEach((b) => b.classList.toggle('active', b.dataset.go === s.id));
      document.querySelectorAll('[data-view]').forEach((v) => v.classList.toggle('hidden', v.dataset.view !== s.id));
      title.textContent = s.label;
      app.classList.remove('nav-open');
      if (location.hash.slice(1) !== s.id) history.replaceState(null, '', '#' + s.id);
      onShow(s.id);
      window.scrollTo(0, 0);
    }
    side.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (b) show(b.dataset.go);
      if (e.target.closest('[data-logout]')) logout();
    });
    document.addEventListener('click', (e) => {
      const g = e.target.closest('[data-goto]');
      if (g) { e.preventDefault(); show(g.dataset.goto); }
    });
    app.querySelector('.menu-btn').addEventListener('click', (e) => { e.stopPropagation(); app.classList.toggle('nav-open'); });
    app.querySelector('.main').addEventListener('click', () => app.classList.remove('nav-open'));
    // La page appelle start() une fois ses vues prêtes.
    return { user, show, start: () => show(location.hash.slice(1)) };
  }

  // ----- Temps réel -----
  // Exécute fn toutes les ms millisecondes, en pause quand l'onglet est caché,
  // et ajoute un indicateur « En direct » dans la barre du haut.
  function live(fn, ms) {
    const actions = document.querySelector('.topbar .actions');
    if (actions && !document.querySelector('.live-badge')) {
      actions.insertAdjacentHTML('afterbegin', '<span class="live-badge" title="Mise à jour automatique"><i></i>En direct</span>');
    }
    let busy = false;
    const tick = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try { await fn(); } catch (_) { /* réseau momentanément indisponible */ }
      busy = false;
    };
    setInterval(tick, ms);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }

  // Alerte : message + petit son + compteur dans le titre de l'onglet.
  let unseen = 0;
  const baseTitle = document.title;
  function notify(text) {
    toast('🔔 ' + text);
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [880, 1320].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.16);
        g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.16 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.16 + 0.15);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.16);
        o.stop(ctx.currentTime + i * 0.16 + 0.16);
      });
    } catch (_) { /* son indisponible */ }
    if (document.hidden) { unseen++; document.title = '(' + unseen + ') ' + baseTitle; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { unseen = 0; document.title = baseTitle; } });
  const modalOpen = () => !!document.querySelector('#lv-modal.open');

  function setCount(id, n) {
    const el = document.querySelector('[data-count="' + id + '"]');
    if (!el) return;
    el.textContent = n;
    el.classList.toggle('hidden', !n);
  }

  // Deux espaces : connexion partenaire, ou connexion agence (agents + livreurs).
  let currentRole = null;
  function loginPage(role) {
    return role === 'partenaire' ? '/livreur/connexion' : '/livreur/agence/connexion';
  }

  async function logout() {
    await api('/logout', {});
    location.href = loginPage(currentRole);
  }

  return {
    icon, brand, api, esc, money, bilanDoc, phoneFmt, date, badge, USER_STATUS, msg, clearMsg, toast, modal, closeModal, live, notify, modalOpen,
    formData, submit, info, zoneOptions, publicChrome, mapSvg, fillContacts, appShell, setCount, logout, WA_SVG, themeButton, langButton,
  };
})();
