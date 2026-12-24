// Page « Commander une livraison » : inscription / connexion du client, puis
// commande (course en ville avec prix selon la distance, ou envoi vers une
// autre ville au tarif par produit) et liste de ses livraisons.
(function () {
  'use strict';
  LV.publicChrome();
  const $ = (id) => document.getElementById(id);
  const esc = LV.esc;
  const form = $('order-form');
  let info = null;
  let me = null;
  let mode = 'ville';
  let quote = null; // { km, fee }
  const pts = { A: null, B: null };
  let map = null;
  const markers = {};

  // ---------------- Compte ----------------
  function tab(name) {
    $('auth-tabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $('signup-form').classList.toggle('hidden', name !== 'signup');
    $('login-form').classList.toggle('hidden', name !== 'login');
  }
  $('auth-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) tab(b.dataset.tab); });

  function firstEmpty(f) {
    const el = Array.prototype.find.call(f.querySelectorAll('[required]'), (x) => !x.value.trim() && x.offsetParent !== null);
    if (el) { LV.msg(f.querySelector('.form-msg'), 'error', 'Remplissez le champ « ' + el.closest('.field').querySelector('label').textContent + ' ».'); el.focus(); }
    return el;
  }
  // Position obligatoire à l'inscription (demandée au navigateur).
  function locate() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve({ error: 'Votre téléphone ne permet pas la localisation : impossible de créer le compte.' });
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) }),
        (err) => resolve({ error: err && err.code === 1
          ? 'Position refusée : autorisez la localisation pour ce site dans les réglages de votre navigateur, puis réessayez.'
          : 'Position introuvable : activez le GPS (localisation) de votre téléphone, puis réessayez.' }),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    });
  }
  $('geo-ic').innerHTML = LV.icon('pin');
  $('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (firstEmpty(f)) return;
    const box = $('geo-need');
    $('geo-txt').textContent = 'Demande de votre position…';
    const pos = await locate();
    if (pos.error) {
      box.classList.add('ko'); box.classList.remove('ok');
      $('geo-txt').textContent = pos.error;
      LV.msg(f.querySelector('.form-msg'), 'error', 'Vous devez partager votre position pour créer votre compte.');
      return;
    }
    box.classList.add('ok'); box.classList.remove('ko');
    $('geo-txt').textContent = 'Position partagée ✓';
    const r = await LV.submit(f, '/client/inscription', pos);
    if (r.ok) start(r.data.user);
  });
  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (firstEmpty(e.target)) return;
    const r = await LV.submit(e.target, '/login', { space: 'client' });
    if (r.ok) start(r.data.user);
  });

  async function logout() {
    await LV.api('/logout', {});
    location.reload();
  }

  // ---------------- Appli du client connecté ----------------
  // Écrans : accueil, nouvelle livraison, profil, historique, assistance,
  // adresses, paramètres, sécurité, paiement, informations. Navigation par
  // « #écran » dans l'adresse : le bouton Retour du téléphone fonctionne.
  let orders = [];
  const VIEWS = ['home', 'commande', 'profil', 'historique', 'assistance', 'adresses', 'parametres', 'securite', 'paiement', 'infos'];
  function go(to) {
    if (to === 'commande-wilaya') { pendingMode = 'wilaya'; to = 'commande'; }
    else if (to === 'commande') pendingMode = pendingMode || 'ville';
    if (('#' + to) === location.hash) show(); else location.hash = to === 'home' ? '' : to;
  }
  let pendingMode = null;
  function show() {
    if (!me) return;
    let v = location.hash.replace('#', '') || 'home';
    if (VIEWS.indexOf(v) < 0) v = 'home';
    document.querySelectorAll('#capp .cv').forEach((s) => s.classList.toggle('on', s.dataset.v === v));
    window.scrollTo(0, 0);
    if (v === 'commande') {
      if (!$('order-done').classList.contains('hidden') && !pendingMode) return;
      form.classList.remove('hidden'); $('order-done').classList.add('hidden');
      setMode(pendingMode || mode);
      pendingMode = null;
    }
    if (v === 'historique') loadOrders();
    if (v === 'adresses') homeMap();
  }
  window.addEventListener('hashchange', show);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('#capp [data-to]');
    if (t) { e.preventDefault(); go(t.dataset.to); return; }
    if (e.target.closest('#capp .c-back')) { e.preventDefault(); if (history.length > 1 && location.hash) history.back(); else go('home'); return; }
    if (e.target.closest('#capp [data-act=logout]')) { e.preventDefault(); logout(); }
  });

  function initials(n) {
    return String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  }
  function start(user) {
    me = user;
    $('auth-card').classList.add('hidden');
    document.body.classList.add('capp-on');
    $('capp').classList.remove('hidden');
    $('capp').querySelectorAll('[data-ic]').forEach((el) => { el.innerHTML = LV.icon(el.dataset.ic); });
    $('c-where-ic').innerHTML = LV.icon('search');
    $('c-avatar').textContent = initials(me.name);
    $('c-name').textContent = me.name;
    $('c-phone').textContent = LV.phoneFmt(me.phone);
    $('set-lang').innerHTML = LV.langButton();
    $('set-theme').innerHTML = LV.themeButton();
    $('c-ban-map').innerHTML = '<i></i><i></i><i></i>' + LV.icon('pin');
    fillInfo();
    show();
    loadOrders();
  }
  function fillInfo() {
    if (!info) return;
    const cp = info.city_pricing || { base: 100, base_km: 3, per_km: 20 };
    const per = (info.fee_per_item || 150);
    $('c-base').textContent = LV.money(cp.base);
    $('c-ban-fee').textContent = $('c-wil-fee').textContent = LV.money(per) + ' par produit';
    $('inf-city').textContent = LV.money(cp.base) + ' jusqu\'à ' + cp.base_km + ' km, puis ' + LV.money(cp.per_km) + ' par km. Le prix exact s\'affiche avant de commander.';
    $('inf-wil').textContent = LV.money(per) + ' par produit, quelle que soit la ville.';
    const c = info.contact || {};
    $('as-phone').textContent = c.phone ? LV.phoneFmt(c.phone) : '';
    $('as-call').href = 'tel:+' + String(c.phone || '').replace(/\D/g, '');
    $('as-wa').href = 'https://wa.me/' + String(c.whatsapp || c.phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent('Bonjour Karat Logistique, j\'ai une question sur une livraison.');
    $('as-addr').textContent = c.address || 'Nouakchott';
  }

  // Accueil : livraison en cours et destinations récentes.
  const ACTIVE = ['nouvelle', 'confirmee', 'assignee', 'recuperee', 'en_cours', 'reportee'];
  function recentDest() {
    const seen = {};
    return orders.filter((o) => {
      const k = (o.address || '') + '|' + o.zone_id;
      if (!o.address || seen[k]) return false;
      seen[k] = 1; return true;
    });
  }
  function destRow(o, i) {
    return '<button type="button" class="c-row" data-dest="' + i + '"><span class="c-row-ic">' + LV.icon('pin') + '</span><span class="c-row-t"><b>' + esc(o.address) + '</b><small>' +
      esc(o.zone) + ' · ' + esc(o.recipient) + '</small></span>' + (o.distance_km ? '<span class="c-row-r">' + String(o.distance_km).replace('.', ',') + ' km</span>' : '') + '</button>';
  }
  function renderHome() {
    const act = orders.find((o) => ACTIVE.indexOf(o.status) >= 0);
    const dest = recentDest();
    let h = '';
    if (act) h += '<a class="c-row c-row-live" href="/livreur/suivi?code=' + encodeURIComponent(act.code) + '"><span class="c-row-ic">' + LV.icon('truck') + '</span><span class="c-row-t"><b>Livraison en cours · ' + esc(act.code) + '</b><small>' + esc(act.status_label) + ' · ' + esc(act.zone) + '</small></span><i class="c-chev"></i></a>';
    h += dest.slice(0, 3).map(destRow).join('');
    h += '<button type="button" class="c-row" data-to="commande-wilaya"><span class="c-row-ic c-ic-o">' + LV.icon('route') + '</span><span class="c-row-t"><b>Vers une autre ville</b><small>' + LV.money((info && info.fee_per_item) || 150) + ' par produit</small></span><i class="c-chev"></i></button>';
    $('c-recent').innerHTML = h;
    $('c-addr-list').innerHTML = dest.length ? dest.slice(0, 8).map(destRow).join('') : '<p class="muted">Rien pour l\'instant.</p>';
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#capp [data-dest]');
    if (!b) return;
    const o = recentDest()[+b.dataset.dest];
    if (!o) return;
    pendingMode = 'ville';
    go('commande');
    setTimeout(() => prefill(o), 60);
  });
  // Nouvelle livraison vers un destinataire déjà connu.
  function prefill(o) {
    const isCity = (info.zones || []).some((z) => z.id === o.zone_id && z.region === 'Nouakchott');
    if (!isCity) setMode('wilaya');
    form.recipient_name.value = o.recipient || '';
    form.recipient_phone.value = o.recipient_phone || '';
    form.address.value = o.address || '';
    form.zone_id.value = String(o.zone_id || '');
    if (isCity && o.drop_lat != null) {
      const putB = (n) => { if (map) setPoint('B', L.latLng(o.drop_lat, o.drop_lng)); else if (n) setTimeout(() => putB(n - 1), 200); };
      putB(15);
    }
    total();
  }

  // Adresses : point de départ par défaut.
  let hMap = null;
  let hMarker = null;
  async function homeMap() {
    await loadLeaflet();
    const has = me.last_lat != null;
    const ll = has ? L.latLng(me.last_lat, me.last_lng) : L.latLng(18.0865, -15.9785);
    if (!hMap) {
      hMap = L.map('c-home-map', { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(hMap);
    }
    hMap.setView(ll, has ? 15 : 12);
    $('c-nopos').classList.toggle('hidden', has);
    if (has) { if (hMarker) hMarker.setLatLng(ll); else hMarker = L.marker(ll, { icon: pin('A') }).addTo(hMap); }
    setTimeout(() => hMap.invalidateSize(), 60);
  }
  $('btn-pos').addEventListener('click', async () => {
    const box = $('addr-msg');
    const pos = await locate();
    if (pos.error) return LV.msg(box, 'error', pos.error.replace(' : impossible de créer le compte', ''));
    const r = await LV.api('/client/position', pos);
    if (!r.ok) return LV.msg(box, 'error', r.data.error || 'Une erreur est survenue.');
    me.last_lat = r.data.lat; me.last_lng = r.data.lng;
    LV.msg(box, 'success', 'Position mise à jour');
    homeMap();
    // La prochaine course partira de ce point.
    if (map && markers.A) setPoint('A', L.latLng(me.last_lat, me.last_lng));
  });

  // Sécurité : mot de passe.
  $('pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const box = f.querySelector('.form-msg');
    if (firstEmpty(f)) return;
    if (f.password.value !== f.confirm.value) return LV.msg(box, 'error', 'Les deux mots de passe ne correspondent pas.');
    const r = await LV.api('/client/password', { current: f.current.value, password: f.password.value });
    if (!r.ok) return LV.msg(box, 'error', r.data.error || 'Une erreur est survenue.');
    f.reset();
    LV.msg(box, 'success', 'Mot de passe modifié');
  });

  // ---------------- Carte (course en ville) ----------------
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = '/livreur/vendor/leaflet/leaflet.js'; sc.onload = resolve; sc.onerror = reject;
      document.head.appendChild(sc);
    });
  }
  function pin(letter) {
    return L.divIcon({ className: '', html: '<div class="fleet-pin ' + (letter === 'A' ? 'on' : '') + '"><span>' + letter + '</span></div>', iconSize: [38, 38], iconAnchor: [19, 38] });
  }
  function setPoint(k, ll) {
    pts[k] = { lat: ll.lat, lng: ll.lng };
    if (markers[k]) markers[k].setLatLng(ll);
    else {
      markers[k] = L.marker(ll, { icon: pin(k), draggable: true }).addTo(map);
      markers[k].on('dragend', () => { const p = markers[k].getLatLng(); pts[k] = { lat: p.lat, lng: p.lng }; refreshQuote(); });
    }
    $('pick-help').innerHTML = !pts.B ? 'Touchez maintenant la carte pour placer l\'<b>arrivée (B)</b>.' : 'Déplacez les points A et B si besoin.';
    refreshQuote();
  }
  async function initMap() {
    if (map) { setTimeout(() => map.invalidateSize(), 50); return; }
    await loadLeaflet();
    const c = (info && info.contact) || {};
    map = L.map('pick-map', { zoomControl: true }).setView([c.lat || 18.0865, c.lng || -15.9785], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
    map.on('click', (e) => setPoint(!pts.A ? 'A' : 'B', e.latlng));
    if (me && me.last_lat != null && !pts.A) { const ll = L.latLng(me.last_lat, me.last_lng); setPoint('A', ll); map.setView(ll, 15); }
    setTimeout(() => map.invalidateSize(), 50);
  }
  $('btn-me').addEventListener('click', () => {
    if (!navigator.geolocation) return LV.msg(form.querySelector('.form-msg'), 'error', 'Votre téléphone ne permet pas la localisation.');
    navigator.geolocation.getCurrentPosition((p) => {
      const ll = L.latLng(p.coords.latitude, p.coords.longitude);
      setPoint('A', ll); map.setView(ll, 15);
    }, () => LV.msg(form.querySelector('.form-msg'), 'error', 'Position introuvable : autorisez la localisation ou touchez la carte.'), { enableHighAccuracy: true, timeout: 15000 });
  });
  $('btn-reset').addEventListener('click', () => {
    ['A', 'B'].forEach((k) => { if (markers[k]) { map.removeLayer(markers[k]); delete markers[k]; } pts[k] = null; });
    $('pick-help').innerHTML = 'Touchez la carte pour placer le <b>départ (A)</b>, puis l\'<b>arrivée (B)</b>. Vous pouvez déplacer les points.';
    refreshQuote();
  });

  let qSeq = 0;
  async function refreshQuote() {
    quote = null;
    const box = $('quote');
    if (!pts.A || !pts.B) { box.innerHTML = '<span>Placez les deux points pour voir le prix.</span>'; total(); return; }
    const seq = ++qSeq;
    box.innerHTML = '<span>Calcul du prix…</span>';
    const r = await LV.api('/quote', { pickup_lat: pts.A.lat, pickup_lng: pts.A.lng, drop_lat: pts.B.lat, drop_lng: pts.B.lng });
    if (seq !== qSeq) return;
    if (!r.ok) { box.innerHTML = '<span class="err">' + esc(r.data.error || 'Prix indisponible.') + '</span>'; total(); return; }
    quote = r.data;
    box.innerHTML = '<span>Distance estimée : <b>' + String(quote.km).replace('.', ',') + ' km</b></span><b>' + LV.money(quote.fee) + '</b>';
    total();
  }

  // ---------------- Prix et mode ----------------
  function fee() {
    if (mode === 'ville') return quote ? quote.fee : null;
    const n = Math.max(1, Math.min(999, parseInt(form.items_count.value, 10) || 1));
    return ((info && info.fee_per_item) || 150) * n;
  }
  function total() {
    const f = fee();
    $('fee-total').textContent = f == null ? '—' : LV.money(f);
    const cod = Math.max(0, parseInt(form.cod_amount.value, 10) || 0);
    const due = cod + (form.fee_payer.value === 'destinataire' && f ? f : 0);
    $('cod-line').textContent = f == null ? '' : due ? 'Le destinataire paiera ' + LV.money(due) + ' au livreur.' : 'Le destinataire n\'aura rien à payer.';
  }
  function setMode(m) {
    mode = m;
    $('mode-tabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    const city = m === 'ville';
    $('mode-ville').classList.toggle('hidden', !city);
    $('items-field').classList.toggle('hidden', city);
    $('zone-label').textContent = city ? 'Commune d\'arrivée' : 'Ville de destination';
    ['n-pick', 'n-dest', 'n-pack'].forEach((c, i) => { form.querySelector('.' + c).textContent = city ? i + 2 : i + 1; });
    if (info) {
      const zones = (info.zones || []).filter((z) => (z.region === 'Nouakchott') === city);
      form.zone_id.innerHTML = LV.zoneOptions(zones);
    }
    if (city) initMap();
    total();
  }
  $('mode-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); });
  ['input', 'change'].forEach((ev) => form.addEventListener(ev, total));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = form.querySelector('.form-msg');
    if (mode === 'ville' && !quote) { LV.msg(box, 'error', 'Placez le départ (A) et l\'arrivée (B) sur la carte.'); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (firstEmpty(form)) return;
    const extra = { mode };
    if (mode === 'ville') Object.assign(extra, { pickup_lat: pts.A.lat, pickup_lng: pts.A.lng, drop_lat: pts.B.lat, drop_lng: pts.B.lng, items_count: 1 });
    const r = await LV.submit(form, '/commander', extra);
    if (!r.ok) { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const d = r.data;
    form.classList.add('hidden');
    const done = $('order-done');
    done.innerHTML = '<div style="text-align:center;padding:16px 0"><h2 style="margin-bottom:8px">Commande envoyée ✓</h2>' +
      '<p class="dim">L\'agence va vous appeler pour confirmer. Dès qu\'un livreur est en route, vous le voyez en direct sur la carte.</p>' +
      '<p class="code" style="font-size:30px;margin:18px 0;letter-spacing:.06em">' + esc(d.code) + '</p>' +
      '<p class="muted">Prix de la livraison : <b>' + LV.money(d.fee) + '</b>' + (d.distance_km ? ' · ' + String(d.distance_km).replace('.', ',') + ' km' : '') + '</p>' +
      '<div class="actions" style="justify-content:center;margin-top:18px"><a class="btn btn-primary" href="' + esc(d.track_url) + '">Suivre ma livraison</a>' +
      '<a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Suivez votre livraison Karat Logistique : ' + location.origin + d.track_url) + '">Envoyer le lien au destinataire</a>' +
      '<button type="button" class="btn btn-ghost" id="btn-again">Nouvelle commande</button></div></div>';
    done.classList.remove('hidden');
    $('btn-again').addEventListener('click', () => { form.reset(); $('btn-reset').click(); pendingMode = mode; show(); });
    window.scrollTo(0, 0);
    loadOrders();
  });

  // ---------------- Mes livraisons ----------------
  async function loadOrders() {
    const r = await LV.api('/client/orders');
    orders = r.ok ? r.data.orders : [];
    renderHome();
    const box = $('my-orders');
    if (!orders.length) { box.innerHTML = '<div class="c-empty">' + LV.icon('box') + '<p>Aucune livraison pour le moment.</p><button type="button" class="btn btn-primary" data-to="commande">Commander une livraison</button></div>'; return; }
    box.innerHTML = '<div class="my-list">' + orders.map((o) =>
      '<a class="my-row" href="/livreur/suivi?code=' + encodeURIComponent(o.code) + '"><div><b class="code">' + esc(o.code) + '</b><span class="muted">' +
      esc(o.recipient) + ' · ' + esc(o.zone) + ' · ' + LV.date(o.created_at) + '</span></div><div class="r">' + LV.badge(o.status, o.status_label) +
      '<span class="muted">' + LV.money(o.fee) + '</span></div></a>').join('') + '</div>';
  }

  // ---------------- Démarrage ----------------
  (async () => {
    info = await LV.info();
    if (info && info.city_pricing) $('p-base').textContent = LV.money(info.city_pricing.base);
    fillInfo();
    const r = await LV.api('/me');
    if (r.ok && r.data.user.role === 'client') return start(r.data.user);
    // Autre type de compte (agence, partenaire, livreur) : rien n'est affiché ici,
    // la page propose simplement l'inscription et la connexion client.
    $('auth-card').classList.remove('hidden');
  })();
})();
