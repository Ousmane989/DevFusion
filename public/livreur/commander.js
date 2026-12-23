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

  function start(user) {
    me = user;
    $('auth-card').classList.add('hidden');
    $('client-bar').innerHTML = '<span>Connecté : <b>' + esc(me.name) + '</b> · ' + esc(LV.phoneFmt(me.phone)) + '</span><button type="button" class="btn btn-ghost btn-sm" id="btn-logout">Se déconnecter</button>';
    $('client-bar').classList.remove('hidden');
    $('btn-logout').addEventListener('click', logout);
    form.classList.remove('hidden');
    setMode(mode);
    loadOrders();
  }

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
    $('btn-again').addEventListener('click', () => location.reload());
    done.scrollIntoView({ behavior: 'smooth', block: 'start' });
    loadOrders();
  });

  // ---------------- Mes livraisons ----------------
  async function loadOrders() {
    const r = await LV.api('/client/orders');
    const box = $('my-orders');
    if (!r.ok || !r.data.orders.length) { box.classList.add('hidden'); return; }
    box.innerHTML = '<h3 style="margin:0 0 12px;font-size:18px">Mes livraisons</h3><div class="my-list">' + r.data.orders.map((o) =>
      '<a class="my-row" href="/livreur/suivi?code=' + encodeURIComponent(o.code) + '"><div><b class="code">' + esc(o.code) + '</b><span class="muted">' +
      esc(o.recipient) + ' · ' + esc(o.zone) + ' · ' + LV.date(o.created_at) + '</span></div><div class="r">' + LV.badge(o.status, o.status_label) +
      '<span class="muted">' + LV.money(o.fee) + '</span></div></a>').join('') + '</div>';
    box.classList.remove('hidden');
  }

  // ---------------- Démarrage ----------------
  (async () => {
    info = await LV.info();
    if (info && info.city_pricing) $('p-base').textContent = LV.money(info.city_pricing.base);
    const r = await LV.api('/me');
    if (r.ok && r.data.user.role === 'client') return start(r.data.user);
    if (r.ok) {
      const o = $('other-card');
      o.innerHTML = '<p style="margin:0 0 12px">Vous êtes connecté avec un compte <b>' + esc(r.data.user.role) + '</b>. Pour commander comme client, déconnectez-vous puis créez un compte client.</p>' +
        '<div class="actions"><a class="btn btn-primary" href="' + esc(r.data.home || '/livreur') + '">Mon espace</a><button type="button" class="btn btn-ghost" id="btn-out">Se déconnecter</button></div>';
      o.classList.remove('hidden');
      $('btn-out').addEventListener('click', logout);
      return;
    }
    $('auth-card').classList.remove('hidden');
  })();
})();
