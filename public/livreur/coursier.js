/* Espace livreur : tournée du jour, preuve de livraison, caisse. */
(async function () {
  'use strict';
  const { api, esc, money, badge, date, toast, modal, closeModal, icon } = LV;
  const SECTIONS = [
    { id: 'tournee', label: 'Ma tournée', icon: 'route' },
    { id: 'caisse', label: 'Ma caisse', icon: 'cash' },
  ];
  const shell = await LV.appShell('coursier', 'Espace livreur', SECTIONS, (id) => VIEWS[id]());
  if (!shell) return;

  const NEXT = {
    assignee: [['recuperee', 'Colis récupéré', 'btn-primary']],
    reportee: [['recuperee', 'Colis récupéré', 'btn-primary'], ['en_cours', 'Reprendre la livraison', 'btn-ghost']],
    recuperee: [['en_cours', 'En route vers le client', 'btn-primary']],
    en_cours: [['livree', 'Livré', 'btn-success'], ['echec', 'Échec', 'btn-danger'], ['reportee', 'Reporter', 'btn-ghost']],
  };

  function card(o, done) {
    // Course en ville : points GPS exacts posés par le client sur la carte.
    const maps = o.drop_lat != null ? 'https://www.google.com/maps/dir/?api=1&destination=' + o.drop_lat + ',' + o.drop_lng
      : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.address + ', ' + o.zone_name + ', Mauritanie');
    const pickMaps = o.pickup_lat != null ? 'https://www.google.com/maps/dir/?api=1&destination=' + o.pickup_lat + ',' + o.pickup_lng : '';
    const tel = 'tel:+' + o.recipient_phone;
    const wa = 'https://wa.me/' + o.recipient_phone;
    return '<div class="order-card"><div class="top"><span class="code">' + esc(o.code) + '</span>' + badge(o.status, o.status_label) + '</div>' +
      '<div class="meta"><span><b>' + esc(o.recipient_name) + '</b> · ' + esc(LV.phoneFmt(o.recipient_phone)) + '</span>' +
      '<span>' + esc(o.zone_name) + ' — ' + esc(o.address) + '</span>' +
      (o.pickup_address && !done ? '<span class="muted">Enlèvement : ' + esc(o.pickup_address) + (o.partner_name ? ' (' + esc(o.partner_name) + ')' : '') + (pickMaps ? ' · <a target="_blank" rel="noopener" href="' + pickMaps + '">Itinéraire enlèvement</a>' : '') + '</span>' : '') +
      (o.distance_km ? '<span class="muted">Course en ville : ' + String(o.distance_km).replace('.', ',') + ' km</span>' : '') +
      (o.description ? '<span class="muted">Colis : ' + esc(o.description) + '</span>' : '') +
      (o.note ? '<span class="muted">Note : ' + esc(o.note) + '</span>' : '') + '</div>' +
      '<div class="amount">' + (o.held ? (done ? 'Encaissé : ' : 'À encaisser : ') + '<span class="gold">' + money(o.held) + '</span>' : '<span class="dim" style="font-size:16px">Rien à encaisser</span>') + '</div>' +
      (o.gain != null ? '<p class="gain-line">Votre gain : <b>' + money(o.gain) + '</b>' + (o.held ? ' · <span>à remettre à l\'agence :</span> ' + money(o.held - o.gain) : '') + '</p>' : '') +
      (done ? '' : '<div class="btns"><a class="btn btn-dark btn-sm" href="' + tel + '">' + icon('phone', 'ico') + ' Appeler</a><a class="btn btn-dark btn-sm" target="_blank" rel="noopener" href="' + wa + '">WhatsApp</a><a class="btn btn-dark btn-sm" target="_blank" rel="noopener" href="' + maps + '">' + icon('pin', 'ico') + ' Itinéraire</a></div>' +
        '<div class="btns">' + (NEXT[o.status] || []).map(([st, l, cls]) => '<button class="btn ' + cls + '" data-act="' + st + '" data-id="' + o.id + '">' + l + '</button>').join('') + '</div>') +
      '</div>';
  }

  async function act(id, status) {
    if (status === 'livree' || status === 'echec' || status === 'reportee') {
      const livree = status === 'livree';
      const body = modal(livree ? 'Confirmer la livraison' : (status === 'echec' ? 'Signaler un échec' : 'Reporter la livraison'),
        '<form id="c-proof"><div class="form-msg"></div>' +
        (livree ? '<div class="field"><label>Nom de la personne qui a reçu le colis</label><input name="received_by" required /></div><div class="field"><label>Remarque (facultatif)</label><input name="note" /></div>'
          : '<div class="field"><label>Motif</label><select name="reason"><option>Client injoignable</option><option>Client absent</option><option>Client a refusé le colis</option><option>Adresse introuvable</option><option>Client demande un autre jour</option><option>Autre</option></select></div><div class="field"><label>Détails</label><input name="detail" /></div>') +
        '<button class="btn ' + (livree ? 'btn-success' : 'btn-primary') + ' btn-block" type="submit">Valider</button></form>');
      const f = body.querySelector('form');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const d = LV.formData(f);
        const payload = Object.assign(livree ? { status, received_by: d.received_by, note: d.note } : { status, note: d.reason + (d.detail ? ' — ' + d.detail : '') }, posBody());
        const r = await api('/courier/orders/' + id + '/status', payload);
        if (!r.ok) return LV.msg(f.querySelector('.form-msg'), 'error', r.data.error);
        closeModal(); toast(livree ? 'Livraison confirmée ✓' : 'Enregistré'); VIEWS.tournee();
      });
      return;
    }
    const r = await api('/courier/orders/' + id + '/status', Object.assign({ status }, posBody()));
    if (!r.ok) return toast(r.data.error, true);
    toast('Statut mis à jour'); VIEWS.tournee();
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (b) act(b.dataset.id, b.dataset.act);
    const t = e.target.closest('[data-take]');
    if (t) {
      t.disabled = true;
      const r = await api('/courier/orders/' + t.dataset.take + '/take', posBody());
      if (!r.ok) { t.disabled = false; toast(r.data.error, true); return VIEWS.tournee(); }
      toast('Course ajoutée à votre tournée ✓'); VIEWS.tournee();
    }
    if (e.target.closest('[data-geo-retry]')) startGeo();
  });

  // --------- Position en temps réel (partagée avec l'agence pendant le service) ---------
  const geoBox = document.getElementById('c-geo');
  const geoText = document.getElementById('c-geo-text');
  let lastSent = 0;
  let watchId = null;
  let lastPos = null;
  const posBody = () => (lastPos ? { lat: lastPos.coords.latitude, lng: lastPos.coords.longitude, acc: Math.round(lastPos.coords.accuracy || 0) } : {});
  // L'écran reste allumé pendant le service : la page continue d'envoyer la
  // position (un site ne peut pas suivre un téléphone verrouillé).
  let wakeLock = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (_) { /* refusé ou non pris en charge */ }
  }
  // Le bandeau reste masqué quand le partage fonctionne ; il n'apparaît
  // qu'en cas de problème (localisation refusée ou coupée).
  function geoState(ok, text) {
    geoBox.classList.toggle('ok', ok);
    geoBox.classList.toggle('hidden', ok);
    geoText.innerHTML = text;
  }
  function sendPos(p) {
    lastPos = p;
    keepAwake();
    const now = Date.now();
    if (now - lastSent < 20000) return; // au plus une position toutes les 20 s
    lastSent = now;
    api('/courier/location', { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) });
    geoState(true, 'Position partagée avec l\'agence · mise à jour ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) +
      '<small style="display:block;font-weight:500;opacity:.85">Gardez cette page ouverte pendant votre tournée' + ('wakeLock' in navigator ? ' : l\'écran reste allumé.' : ' et l\'écran allumé.') + '</small>');
  }
  // Application Android « Karat Livreur » : suivi natif qui continue écran
  // verrouillé (notification « suivi actif ») ; la position part par le
  // réseau natif, avec un jeton, même quand la page est en arrière-plan.
  const CAP = window.Capacitor;
  const BG = CAP && CAP.isNativePlatform && CAP.isNativePlatform() && CAP.Plugins && CAP.Plugins.BackgroundGeolocation;
  let nativeWatcher = null;
  let devToken = null;
  async function nativeSend(force) {
    if (!lastPos) return;
    const now = Date.now();
    if (!force && now - lastSent < 20000) return;
    lastSent = now;
    try {
      if (!devToken) { const t = await api('/courier/device-token'); devToken = t.ok && t.data.token; }
      await CAP.Plugins.CapacitorHttp.request({
        url: location.origin + '/api/livreur/courier/location', method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + devToken }, data: posBody(),
      });
      geoState(true, 'Suivi actif (application) · ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) +
        '<small style="display:block;font-weight:500;opacity:.85">Votre position reste partagée même téléphone verrouillé, pendant votre service.</small>');
    } catch (_) { /* réseau indisponible : nouvel essai à la prochaine position */ }
  }
  async function startNativeGeo() {
    if (nativeWatcher) return;
    nativeWatcher = await BG.addWatcher({
      backgroundTitle: 'Karat Livreur — suivi actif',
      backgroundMessage: 'Votre position est partagée avec l\'agence pendant votre service.',
      requestPermissions: true, stale: false, distanceFilter: 0,
    }, (loc, err) => {
      if (err) {
        geoState(false, 'Localisation refusée : autorisez-la pour l\'application Karat Livreur. <button class="btn btn-primary btn-sm" data-geo-open>Ouvrir les réglages</button>');
        if (err.code === 'NOT_AUTHORIZED') { BG.removeWatcher({ id: nativeWatcher }); nativeWatcher = null; }
        return;
      }
      lastPos = { coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy } };
      nativeSend(false);
    });
    // Même immobile, le livreur reste « en service » : position renvoyée chaque minute.
    setInterval(() => nativeSend(true), 60000);
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-geo-open]') && BG) BG.openSettings(); });

  // Hors de l'application, sur Android : proposer de l'installer.
  if (!BG && /Android/i.test(navigator.userAgent)) {
    const dl = document.getElementById('c-app');
    dl.classList.remove('hidden');
    dl.querySelector('.ic').innerHTML = icon('download');
  }

  function startGeo() {
    if (BG) return startNativeGeo();
    if (!navigator.geolocation) return geoState(false, 'Votre téléphone ne permet pas la localisation : vous ne pouvez pas prendre de course.');
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    lastSent = 0;
    watchId = navigator.geolocation.watchPosition(sendPos, (err) => {
      geoState(false, (err && err.code === 1
        ? 'Localisation refusée : autorisez-la pour ce site dans les réglages du navigateur pour recevoir et prendre des courses.'
        : 'Position introuvable : activez le GPS (localisation) de votre téléphone.') + ' <button class="btn btn-primary btn-sm" data-geo-retry>Réessayer</button>');
    }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 });
  }
  startGeo();
  // Le navigateur peut suspendre la localisation en arrière-plan : on renvoie
  // la position dès que l'espace revient au premier plan.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastSent = 0; startGeo(); keepAwake(); } });
  document.getElementById('c-refresh').addEventListener('click', () => shell.show(location.hash.slice(1)));

  function kpi(label, value, sub, accent) {
    return '<div class="kpi' + (accent ? ' accent' : '') + '"><span>' + label + '</span><strong>' + value + '</strong><small>' + (sub || '') + '</small></div>';
  }

  const VIEWS = {
    async tournee() {
      const [t, c, av] = await Promise.all([api('/courier/tour'), api('/courier/cash'), api('/courier/available')]);
      const avail = (av.data && av.data.orders) || [];
      document.getElementById('c-avail').innerHTML = avail.length
        ? avail.map((o) => '<div class="order-card"><div class="top"><span class="code">' + esc(o.code) + '</span>' + badge(o.status, o.status_label) + '</div>' +
            '<div class="meta"><span><b>' + esc(o.zone_name) + '</b> — ' + esc(o.address) + '</span>' +
            (o.pickup_address ? '<span class="muted">Enlèvement : ' + esc(o.pickup_address) + (o.partner_name ? ' (' + esc(o.partner_name) + ')' : '') + '</span>' : '') +
            '<span class="muted">' + (o.items_count || 1) + ' produit(s) · à encaisser ' + money(o.collected) + '</span>' +
            '<span class="gain-line">Votre gain : <b>' + money(o.gain || 0) + '</b></span></div>' +
            '<div class="btns"><button class="btn btn-primary" data-take="' + o.id + '"' + (av.data.location_ok ? '' : ' disabled title="Activez votre position"') + '>Prendre cette course</button></div></div>').join('')
        : '<div class="empty">Aucune commande confirmée en attente. Vous serez alerté dès qu\'il y en a une.</div>';
      const active = t.data.active || [];
      const done = t.data.done || [];
      const toCollect = active.reduce((s, o) => s + (o.held != null ? o.held : o.collected), 0);
      document.getElementById('c-kpis').innerHTML =
        kpi('À livrer', active.length, 'courses en cours') +
        kpi('Livrées aujourd\'hui', done.filter((o) => o.status === 'livree').length, done.filter((o) => o.status === 'echec').length + ' échec(s)') +
        kpi('Reste à encaisser', money(toCollect), 'sur la tournée') +
        kpi('Caisse à remettre', money(c.data.held || 0), 'votre gain déjà déduit', true);
      LV.setCount('tournee', active.length);
      document.getElementById('c-active').innerHTML = active.length ? active.map((o) => card(o)).join('') : '<div class="empty">Aucune course assignée pour le moment. Actualisez plus tard.</div>';
      document.getElementById('c-done').innerHTML = done.length ? done.map((o) => card(o, true)).join('') : '<div class="empty">Rien pour l\'instant.</div>';
    },
    async caisse() {
      const r = await api('/courier/cash');
      const d = r.data;
      document.getElementById('c-cash-kpis').innerHTML =
        kpi('Mes gains', money(d.gains || 0), 'livraisons pas encore remises') +
        kpi('Caisse à remettre', money(d.held), (d.orders || []).length + ' livraisons', true) +
        kpi('Dernière remise', d.remits && d.remits[0] ? money(d.remits[0].amount) : '—', d.remits && d.remits[0] ? date(d.remits[0].created_at, true) : '');
      document.getElementById('c-cash-list').innerHTML = (d.orders || []).length
        ? '<table><thead><tr><th>Code</th><th>Client</th><th>Livré le</th><th class="num">Encaissé</th><th class="num">Votre gain</th><th class="num">À remettre</th></tr></thead><tbody>' +
          d.orders.map((o) => '<tr><td class="code">' + esc(o.code) + '</td><td>' + esc(o.recipient_name) + '</td><td class="muted">' + date(o.delivered_at, true) + '</td><td class="num">' + money(o.cash) + '</td><td class="num" style="color:var(--success)">' + money(o.gain) + '</td><td class="num"><b>' + money(o.remit) + '</b></td></tr>').join('') + '</tbody></table>' +
          '<p class="muted" style="padding:12px 22px;font-size:13px">Vous gardez votre gain et remettez le reste à l\'agence : 100 MRU par produit livré, et 80 % du prix des courses en ville.</p>'
        : '<div class="empty">Aucun encaissement en attente. 👍</div>';
      document.getElementById('c-remits').innerHTML = (d.remits || []).length
        ? '<table><thead><tr><th>Date</th><th class="num">Livraisons</th><th class="num">Montant</th><th>Reçu par</th></tr></thead><tbody>' +
          d.remits.map((x) => '<tr><td>' + date(x.created_at, true) + '</td><td class="num">' + x.orders_count + '</td><td class="num">' + money(x.amount) + '</td><td class="muted">' + esc(x.received_by) + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="empty">Aucune remise pour le moment.</div>';
    },
  };
  shell.start();

  // Temps réel : alerte dès qu'une course est assignée ou qu'une commande
  // confirmée est disponible.
  let known = null;
  let knownAvail = null;
  LV.live(async () => {
    const [r, a] = await Promise.all([api('/courier/tour'), api('/courier/available')]);
    if (!r.ok || !a.ok) return;
    const ids = (r.data.active || []).map((o) => o.id);
    const av = (a.data.orders || []).map((o) => o.id);
    let changed = false;
    if (known && ids.some((id) => !known.includes(id))) { LV.notify('Nouvelle course assignée'); changed = true; }
    if (knownAvail && av.some((id) => !knownAvail.includes(id))) { LV.notify('Nouvelle commande confirmée à livrer'); changed = true; }
    if (knownAvail && av.length !== knownAvail.length) changed = true;
    if (changed && !LV.modalOpen() && (location.hash.slice(1) || 'tournee') === 'tournee') VIEWS.tournee();
    known = ids; knownAvail = av;
  }, 10000);
})();
