/* ==================================================================
   Karat — espace d'administration (tableau de bord multi-sections).
   Sections : vue d'ensemble, produits, commandes, livraison, boutique.
   Fonctionne sur le vrai back-end (Karat.api) ou en mode démo
   (window.__KARAT_MOCK__). Graphiques SVG « maison ».
   ================================================================== */
(function () {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = (n) => Number(Math.round(n)).toLocaleString('fr-FR');
  let CUR = 'MRU';
  const mMain = (n) => money(n) + ' ' + CUR;
  // Boutique mono-devise : on n'affiche QUE la devise du pays du commerçant
  // (choisi à l'inscription). Plus de conversion « ≈ autre devise ».
  const mAlt = () => '';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = (s) => String(s || 'ma-boutique').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ma-boutique';

  // Racine : la page complète, ou l'écran démo #screen-dashboard.
  const root = document.getElementById('screen-dashboard') || document.querySelector('.dash') || document;
  const q = (sel) => root.querySelector(sel);
  const qa = (sel) => Array.from(root.querySelectorAll(sel));

  // Appel API unifié : mock en démo, fetch réel sinon.
  async function api(path, method, body) {
    if (window.__KARAT_MOCK__) return window.__KARAT_MOCK__(path, method || 'GET', body);
    return Karat.api(path, body, method || (body ? 'POST' : 'GET'));
  }

  // ---------- petites briques graphiques ----------
  function gold(t) { t = Math.max(0, Math.min(1, t)); const a = [122, 95, 31], b = [245, 215, 126]; const c = a.map((v, i) => Math.round(v + (b[i] - v) * t)); return `rgb(${c[0]},${c[1]},${c[2]})`; }
  function countTo(el, target, opts) { opts = opts || {}; const fmt = opts.fmt || money; if (reduce) { el.textContent = fmt(target); return; } const start = performance.now(); (function tick(now) { const p = Math.min(1, (now - start) / 900); const e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(target * e); if (p < 1) requestAnimationFrame(tick); })(performance.now()); }
  function sparkline(values) {
    const w = 120, h = 34, pad = 3, max = Math.max.apply(null, values), min = Math.min.apply(null, values), span = max - min || 1;
    const pts = values.map((v, i) => [pad + (i / (values.length - 1 || 1)) * (w - pad * 2), h - pad - ((v - min) / span) * (h - pad * 2)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = line + ` L${pts[pts.length - 1][0].toFixed(1)} ${h} L${pts[0][0].toFixed(1)} ${h} Z`;
    const up = values[values.length - 1] >= values[0], stroke = up ? '#D4AF37' : '#c98a80', uid = 'k' + Math.random().toString(36).slice(2, 7);
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${stroke}" stop-opacity=".28"/><stop offset="1" stop-color="${stroke}" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#${uid})"/><path d="${line}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function deltaChip(d) { const up = d >= 0; const arrow = up ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M7 17 17 7M9 7h8v8"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 7 7 17M15 17H7V9"/></svg>'; return `<span class="delta ${up ? 'up' : 'down'}">${arrow}${Math.abs(d)}%</span>`; }

  function renderArea(container, series) {
    const W = 760, H = 260, padL = 8, padR = 8, padT = 18, padB = 28;
    const values = series.map((d) => d.value), max = Math.max.apply(null, values) * 1.12, avg = values.reduce((a, b) => a + b, 0) / values.length, n = series.length;
    const x = (i) => padL + (i / (n - 1 || 1)) * (W - padL - padR), y = (v) => padT + (1 - v / (max || 1)) * (H - padT - padB);
    const pts = series.map((d, i) => [x(i), y(d.value)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = line + ` L${x(n - 1).toFixed(1)} ${H - padB} L${x(0).toFixed(1)} ${H - padB} Z`;
    let grid = '';
    for (let g = 0; g <= 4; g++) { const gy = y((max / 4) * g); grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" class="grid"/><text x="${padL}" y="${(gy - 4).toFixed(1)}" class="ytick">${money((max / 4) * g)}</text>`; }
    const avgY = y(avg), step = Math.ceil(n / 7); let xl = '';
    series.forEach((d, i) => { if (i % step === 0 || i === n - 1) xl += `<text x="${x(i).toFixed(1)}" y="${H - 8}" class="xtick">${d.label}</text>`; });
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="area-chart" preserveAspectRatio="none" role="img" aria-label="Chiffre d'affaires"><defs><linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F5D77E" stop-opacity=".38"/><stop offset="1" stop-color="#D4AF37" stop-opacity="0"/></linearGradient></defs>${grid}<line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${W - padR}" y2="${avgY.toFixed(1)}" class="avg-line"/><text x="${W - padR}" y="${(avgY - 5).toFixed(1)}" class="avg-label" text-anchor="end">Moyenne ${money(avg)}</text><path d="${area}" fill="url(#area-grad)"/><path d="${line}" fill="none" stroke="#F5D77E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>${xl}<g class="hover-layer" style="opacity:0"><line class="crosshair" y1="${padT}" y2="${H - padB}"/><circle class="hover-dot" r="4.5"/></g></svg><div class="chart-tip" style="opacity:0"></div>`;
    if (!reduce) { const path = container.querySelector('path[stroke]'); const len = path.getTotalLength(); path.style.strokeDasharray = len; path.style.strokeDashoffset = len; path.getBoundingClientRect(); path.style.transition = 'stroke-dashoffset 1.1s ease'; path.style.strokeDashoffset = '0'; }
    const svg = container.querySelector('svg'), layer = container.querySelector('.hover-layer'), cross = container.querySelector('.crosshair'), dot = container.querySelector('.hover-dot'), tip = container.querySelector('.chart-tip');
    function move(ev) { const rect = svg.getBoundingClientRect(); const px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left) / rect.width; const i = Math.max(0, Math.min(n - 1, Math.round(px * (n - 1)))); const cx = x(i), cy = y(series[i].value); layer.style.opacity = 1; cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); tip.style.opacity = 1; tip.innerHTML = `<span class="t-label">${series[i].label}</span><span class="t-val">${money(series[i].value)} ${CUR}</span>`; tip.style.left = (cx / W) * 100 + '%'; tip.style.top = (cy / H) * 100 + '%'; }
    function leave() { layer.style.opacity = 0; tip.style.opacity = 0; }
    svg.addEventListener('mousemove', move); svg.addEventListener('mouseleave', leave); svg.addEventListener('touchmove', move, { passive: true }); svg.addEventListener('touchend', leave);
  }
  function renderFunnel(container, stages) {
    if (!stages.some((s) => s.value > 0)) { container.innerHTML = '<p class="dash-empty">Aucune donnée pour l\'instant.<br/>Les visites et commandes apparaîtront ici.</p>'; return; }
    const top = stages[0].value || 1;
    container.innerHTML = stages.map((st, i) => { const pctTop = (st.value / top) * 100; const step = i === 0 ? null : Math.round((st.value / (stages[i - 1].value || 1)) * 100); const col = gold(1 - i / Math.max(1, stages.length - 1)); return `<div class="funnel-row"><div class="funnel-head"><span class="funnel-name">${esc(st.stage)}</span><span class="funnel-val">${money(st.value)}${step !== null ? ` <span class="funnel-step">${step}%</span>` : ''}</span></div><div class="funnel-track"><div class="funnel-bar" data-w="${pctTop.toFixed(1)}" style="width:0;background:${col}"></div></div></div>`; }).join('');
    requestAnimationFrame(() => container.querySelectorAll('.funnel-bar').forEach((b, i) => setTimeout(() => { b.style.width = b.dataset.w + '%'; }, reduce ? 0 : 110 * i)));
  }
  function renderDonut(container, legendEl, sources) {
    const realTotal = sources.reduce((t, x) => t + x.value, 0);
    if (!realTotal) { container.innerHTML = '<p class="dash-empty">Aucune visite pour l\'instant.</p>'; legendEl.innerHTML = ''; return; }
    const total = realTotal, R = 60, C = 80, cir = 2 * Math.PI * R, gap = 3; let acc = -90, segs = '';
    sources.forEach((sc, i) => { const frac = sc.value / total; const sweep = frac * 360 - gap; const col = gold(1 - i / Math.max(1, sources.length - 1)); const dash = (Math.max(0, sweep) / 360) * cir; const off = (-(acc + 90) / 360) * cir; segs += `<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="${col}" stroke-width="20" stroke-dasharray="${dash.toFixed(2)} ${(cir - dash).toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 ${C} ${C})" class="donut-seg" style="opacity:0"/>`; acc += frac * 360; });
    container.innerHTML = `<svg viewBox="0 0 160 160" class="donut" role="img" aria-label="Sources de trafic">${segs}<text x="${C}" y="${C - 4}" class="donut-total" text-anchor="middle">${money(total)}</text><text x="${C}" y="${C + 14}" class="donut-cap" text-anchor="middle">visiteurs</text></svg>`;
    legendEl.innerHTML = sources.map((sc, i) => `<li><span class="dot" style="background:${gold(1 - i / Math.max(1, sources.length - 1))}"></span><span class="lg-name">${esc(sc.name)}</span><span class="lg-val">${sc.share}%</span></li>`).join('');
    requestAnimationFrame(() => container.querySelectorAll('.donut-seg').forEach((s, i) => setTimeout(() => { s.style.opacity = 1; }, reduce ? 0 : 90 * i)));
  }

  // ================================================================
  // État & navigation
  // ================================================================
  let currentUser = null;
  let overviewStats = null;
  let booted = false;
  let notifiedPending = false;
  const loaded = {};

  function msg(el, type, text) { if (el) { el.className = 'form-msg show ' + type; el.textContent = text; } }
  function clearMsg(el) { if (el) el.className = 'form-msg'; }

  // Notification in-app (nouvelle commande / a traiter)
  function dashToast(text) {
    let t = document.querySelector('.dash-toast');
    if (!t) { t = document.createElement('div'); t.className = 'dash-toast'; document.body.appendChild(t); }
    t.textContent = text; t.classList.add('show');
    clearTimeout(t._to); t._to = setTimeout(() => t.classList.remove('show'), 4000);
  }
  function setOrdersBadge(n) {
    const el = q('#badge-orders'); if (el) { el.textContent = n || ''; el.classList.toggle('alert', n > 0); }
    const tb = q('#tab-badge-orders'); if (tb) { tb.textContent = n > 99 ? '99+' : (n || ''); tb.classList.toggle('on', n > 0); }
  }

  // Effet de confirmation « enregistré » : le bouton passe au vert avec une
  // coche pendant ~2 s, puis reprend son libellé initial. Un toast renforce le
  // retour visuel pour l'utilisateur.
  const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" width="18" height="18" style="vertical-align:-4px;margin-right:6px"><path d="M20 6 9 17l-5-5"/></svg>';
  function flashSaved(btn, label) {
    if (btn) {
      if (!btn._label) btn._label = btn.innerHTML;
      btn.classList.add('btn-saved');
      btn.innerHTML = CHECK_SVG + (label || 'Enregistré !');
      clearTimeout(btn._savedTo);
      btn._savedTo = setTimeout(() => { btn.classList.remove('btn-saved'); btn.innerHTML = btn._label; }, 2000);
    }
    dashToast('✓ ' + (label || 'Modifications enregistrées'));
  }

  // ================================================================
  // Notifications de commande : son « paiement » + push (téléphone)
  // ================================================================
  let audioCtx = null;
  // Joue un carillon ascendant façon « encaissement » (G5 → C6 → E6).
  // Fonctionne sur tous les appareils via l'API Web Audio (aucun fichier).
  function playOrderSound() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t0 = audioCtx.currentTime;
      [{ f: 784, t: 0 }, { f: 1047, t: 0.11 }, { f: 1319, t: 0.22 }].forEach((n) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'triangle'; o.frequency.value = n.f;
        o.connect(g); g.connect(audioCtx.destination);
        const s = t0 + n.t;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.4, s + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.45);
        o.start(s); o.stop(s + 0.5);
      });
      if (navigator.vibrate) { try { navigator.vibrate([120, 60, 120]); } catch (_) { /* ignore */ } }
    } catch (_) { /* silencieux */ }
  }

  function urlB64ToUint8(base64) {
    const pad = '='.repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
  }

  let swReg = null;
  let notifStarted = false;

  async function initNotifications() {
    if (notifStarted || window.__KARAT_SPA__) return;
    notifStarted = true;
    const card = q('#notif-card');
    if (!card) return;
    const supported = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
    if (!supported) {
      // Souvent un iPhone non « installé » : on explique comment faire.
      card.style.display = 'flex';
      const ti = q('#notif-title'), su = q('#notif-sub'), en = q('#notif-enable');
      if (ti) ti.textContent = 'Activer les alertes sur ce téléphone';
      if (su) su.textContent = "Sur iPhone : ouvrez ce site dans Safari, appuyez sur « Partager » puis « Sur l'écran d'accueil ». Rouvrez Karat depuis l'icône, puis activez les notifications.";
      if (en) en.style.display = 'none';
      return;
    }
    try { swReg = await navigator.serviceWorker.register('/sw.js'); } catch (_) { return; }
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'karat-order') {
        playOrderSound();
        dashToast('🔔 Nouvelle commande !');
        refreshOverviewSoon();
      }
    });
    refreshNotifCard();
  }

  async function refreshNotifCard() {
    const card = q('#notif-card'); if (!card) return;
    const ti = q('#notif-title'), su = q('#notif-sub'), en = q('#notif-enable'), te = q('#notif-test');
    const perm = (window.Notification && Notification.permission) || 'default';
    let sub = null;
    try { sub = swReg ? await swReg.pushManager.getSubscription() : null; } catch (_) { sub = null; }
    // Déjà activées : on masque complètement le bandeau (pas de message permanent).
    if (perm === 'granted' && sub) {
      card.style.display = 'none';
      return;
    }
    card.style.display = 'flex';
    if (perm === 'denied') {
      card.classList.remove('is-on');
      if (ti) ti.textContent = 'Notifications bloquées';
      if (su) su.textContent = 'Autorisez les notifications dans les réglages de votre navigateur pour recevoir vos commandes.';
      if (en) en.style.display = 'none';
      if (te) te.style.display = 'none';
    } else {
      card.classList.remove('is-on');
      if (ti) ti.textContent = 'Recevez vos commandes en direct';
      if (su) su.textContent = "Activez les notifications : une alerte sonore s'affichera sur votre téléphone à chaque nouvelle commande, même l'application fermée.";
      if (en) en.style.display = '';
      if (te) te.style.display = 'none';
    }
  }

  async function enablePush() {
    playOrderSound(); // le geste utilisateur débloque l'audio + aperçu du son
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { refreshNotifCard(); return; }
      if (!swReg) swReg = await navigator.serviceWorker.register('/sw.js');
      const r = await api('/api/push/key', 'GET');
      if (!r.ok || !r.data || !r.data.publicKey) { dashToast('Notifications indisponibles pour le moment.'); return; }
      const sub = await swReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlB64ToUint8(r.data.publicKey),
      });
      const s = await api('/api/push/subscribe', 'POST', { subscription: sub.toJSON ? sub.toJSON() : sub });
      if (s.ok) { dashToast('✓ Notifications activées !'); flashSaved(q('#notif-enable'), 'Activées !'); }
      refreshNotifCard();
    } catch (_) {
      dashToast("Impossible d'activer les notifications.");
    }
  }

  async function testPush() {
    const r = await api('/api/push/test', 'POST', {});
    dashToast(r.ok ? 'Notification de test envoyée 🔔' : 'Envoi impossible.');
  }

  // Sonde périodique : joue le son en temps réel quand le tableau de bord est
  // ouvert (complément du push, utile même sans autorisation de notification).
  let lastOrderId = null, pollTimer = null;
  async function pollOrders() {
    const r = await api('/api/orders/ping', 'GET');
    if (!r.ok || !r.data) return;
    const id = Number(r.data.lastId) || 0;
    if (lastOrderId === null) { lastOrderId = id; }
    else if (id > lastOrderId) {
      lastOrderId = id;
      playOrderSound();
      dashToast('🔔 Nouvelle commande reçue !');
      refreshOverviewSoon();
    }
    setOrdersBadge(r.data.pending || 0);
  }
  function startOrderPolling() {
    if (pollTimer || window.__KARAT_SPA__) return;
    pollOrders();
    pollTimer = setInterval(() => { if (document.visibilityState === 'visible') pollOrders(); }, 25000);
  }

  // Rafraîchit la vue d'ensemble (KPI « ventes du jour », badge) après une
  // nouvelle commande, sans recharger toute la page.
  let refreshTimer = null;
  function refreshOverviewSoon() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      const r = await api('/api/dashboard', 'GET');
      if (r.ok && r.data) { overviewStats = r.data.stats; renderOverview(currentUser, overviewStats); }
    }, 1200);
  }

  function switchSection(name) {
    qa('.dash-section').forEach((s) => s.classList.toggle('active', s.id === 'sec-' + name));
    qa('.side-link').forEach((l) => l.classList.toggle('active', l.dataset.section === name));
    qa('.dash-tab[data-section]').forEach((t) => t.classList.toggle('active', t.dataset.section === name));
    const side = q('#dash-side'); if (side) side.classList.remove('open');
    const scrim = q('#dash-scrim'); if (scrim) scrim.classList.remove('open');
    window.scrollTo(0, 0);
    if (name === 'products' && !loaded.products) loadProducts();
    if (name === 'orders') loadOrders(); // toujours rafraichir (nouvelles commandes clients)
    if (name === 'shipping' && !loaded.store2) loadShipping();
    if (name === 'store' && !loaded.store) loadStore();
    if (name === 'marketing' && !loaded.marketing) loadMarketing();
    if (name === 'analytics') loadAnalytics();       // toujours rafraichir
    if (name === 'payment') loadPayment();            // encaissements a jour
    if (name === 'formation' && !loaded.formation) loadFormation();
    if (name === 'delivery') loadDelivery();
    if (name === 'finance' && !loaded.finance) loadFinance();
    if (name === 'developer' && !loaded.developer) loadDeveloper();
    if (name === 'settings' && !loaded.settings) loadSettings();
  }

  // ================================================================
  // Vue d'ensemble
  // ================================================================
  function renderOverview(user, st) {
    const initials = (user.name || 'K').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    q('#avatar').textContent = initials;
    q('#user-name').textContent = user.name;
    q('#shop-name').textContent = user.shopName;
    if (q('#side-shop-name')) q('#side-shop-name').textContent = user.shopName;
    q('#hello-name').textContent = (user.name || '').split(' ')[0];
    if (q('#side-plan')) q('#side-plan').textContent = 'Libre';
    CUR = user.currency || 'MRU';
    qa('.k-cur').forEach((e) => (e.textContent = CUR));
    // Libellés adaptés à la devise du pays (mono-devise).
    if (q('#pf-price-label')) q('#pf-price-label').textContent = 'Prix (' + CUR + ')';
    if (q('#exp-amount-label')) q('#exp-amount-label').textContent = 'Montant (' + CUR + ')';
    if (q('#ship-free-label')) q('#ship-free-label').textContent = 'Livraison offerte à partir de (' + CUR + ') — 0 pour désactiver';
    ['#pf-fcfa', '#kpi-rev-fcfa', '#kpi-basket-fcfa', '#an-basket-alt'].forEach((s) => { const e = q(s); if (e) e.textContent = ''; });

    qa('#visit-shop, #store-visit-btn, #visit-shop-side').forEach((vs) => {
      if (window.__KARAT_SPA__) { vs.href = '#/boutique'; vs.removeAttribute('target'); }
      else vs.href = '/boutique/' + slugify(user.shopName);
    });

    // Bandeau d'essai / abonnement.
    const bar = q('#trial-bar'); const txt = q('#trial-text');
    if (bar && txt) {
      if (user.status === 'trial' && user.trialEndsAt) {
        const d = Math.max(0, Math.ceil((new Date(user.trialEndsAt).getTime() - Date.now()) / 86400000));
        txt.textContent = d > 0
          ? '✨ Essai gratuit : il vous reste ' + d + ' jour' + (d > 1 ? 's' : '') + '. Activez votre abonnement pour continuer sans interruption.'
          : '✨ Votre essai gratuit se termine aujourd\'hui. Activez votre abonnement dès maintenant.';
        bar.style.display = 'block';
      } else {
        bar.style.display = 'none';
      }
    }

    if (st.today) {
      q('#kpi-today').textContent = money(st.today.sales != null ? st.today.sales : 0);
      const nCmd = st.today.orders;
      q('#kpi-today-sub').textContent =
        nCmd + ' commande' + (nCmd > 1 ? 's' : '') + ' · ' + st.today.pending + ' à traiter';
      if (q('#kpi-today-orders')) q('#kpi-today-orders').textContent = nCmd;
      if (q('#kpi-today-orders-sub')) q('#kpi-today-orders-sub').textContent = st.today.pending + ' à traiter';
    }
    setOrdersBadge(st.pending || 0);
    if (!notifiedPending && st.pending > 0) {
      notifiedPending = true;
      dashToast('🔔 ' + st.pending + ' commande' + (st.pending > 1 ? 's' : '') + ' à traiter');
    }
    applyPeriod(st.defaultPeriod || '30j');
    renderFunnel(q('#funnel'), st.funnel);
    renderDonut(q('#donut'), q('#donut-legend'), st.sources);
  }

  function applyPeriod(key) {
    const st = overviewStats; const P = st.periods[key], k = P.kpis;
    q('#dash-sub').textContent = P.today
      ? 'Voici les performances de votre boutique aujourd\'hui.'
      : 'Voici les performances de votre boutique sur les ' + P.rangeLabel + '.';
    qa('.k-period').forEach((e) => (e.textContent = P.subLabel));
    countTo(q('#kpi-rev'), k.revenue.value); q('#kpi-rev-fcfa').textContent = mAlt(k.revenue.value); q('#kpi-rev-delta').innerHTML = deltaChip(k.revenue.delta); q('#kpi-rev-spark').innerHTML = sparkline(k.revenue.spark);
    countTo(q('#kpi-orders'), k.orders.value); q('#kpi-orders-delta').innerHTML = deltaChip(k.orders.delta); q('#kpi-orders-spark').innerHTML = sparkline(k.orders.spark);
    countTo(q('#kpi-visitors'), k.visitors.value); q('#kpi-visitors-delta').innerHTML = deltaChip(k.visitors.delta); q('#kpi-visitors-spark').innerHTML = sparkline(k.visitors.spark);
    countTo(q('#kpi-conv'), k.conversion.value, { fmt: (v) => v.toFixed(1) }); q('#kpi-conv-delta').innerHTML = deltaChip(k.conversion.delta);
    countTo(q('#kpi-basket'), k.basket.value); q('#kpi-basket-fcfa').textContent = mAlt(k.basket.value); q('#kpi-basket-delta').innerHTML = deltaChip(k.basket.delta);
    renderArea(q('#revenue-chart'), P.series);
  }

  // ================================================================
  // Produits
  // ================================================================
  let categories = [];
  let pfImages = []; // galerie du produit en cours d'édition (1 à 3 data URLs)
  let orderSlug = ''; // adresse de la boutique, pour le lien vers la page de commande
  const TR_FIELDS = { name: 'name', subtitle: 'subtitle', desc: 'description' };
  function statusPill(active) { return active ? '<span class="pill good">En ligne</span>' : '<span class="pill muted-pill">Brouillon</span>'; }
  function thumb(p) { return p.image ? `<img class="prod-thumb" src="${esc(p.image)}" alt="" />` : `<span class="prod-thumb emblem">${esc((p.name[0] || '?').toUpperCase())}</span>`; }

  // Redimensionne une image cote client (max 800px) en data URL JPEG.
  function resizeImage(file, cb, maxSize) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = maxSize || 800; let w = img.width, h = img.height;
        if (w > h && w > max) { h = Math.round(h * max / w); w = max; } else if (h >= w && h > max) { w = Math.round(w * max / h); h = max; }
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
  function renderPfImages() {
    const el = q('#pf-gallery'); if (!el) return;
    if (!pfImages.length) {
      el.innerHTML = '<div class="pf-gal-empty">Aucune photo</div>';
    } else {
      el.innerHTML = pfImages.map((src, i) => `
        <div class="pf-gal-item${i === 0 ? ' main' : ''}">
          <img src="${esc(src)}" alt="" />
          ${i === 0 ? '<span class="pf-gal-badge">Principale</span>' : ''}
          <button type="button" class="pf-gal-x" data-rm="${i}" title="Retirer">×</button>
        </div>`).join('');
      el.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => {
        pfImages.splice(Number(b.dataset.rm), 1); renderPfImages();
      }));
    }
    const add = q('#pf-image-add'); if (add) add.style.display = pfImages.length >= 3 ? 'none' : '';
  }

  function renderProducts(products) {
    const body = q('#products-body'), empty = q('#products-empty');
    q('#badge-products').textContent = products.length || '';
    if (!products.length) { body.innerHTML = ''; empty.style.display = 'block'; return; }
    empty.style.display = 'none';
    body.innerHTML = products.map((p) => `<tr>
      <td class="cell-prod"><div class="prod-cell">${thumb(p)}<div class="prod-cell-txt"><strong>${esc(p.name)}</strong>${p.subtitle ? `<div class="muted small prod-sub">${esc(p.subtitle)}</div>` : ''}</div></div></td>
      <td class="muted">${esc(p.category)}</td>
      <td class="mono num">${mMain(p.price)}</td>
      <td class="mono num">${p.stock}</td>
      <td>${statusPill(p.active)}</td>
      <td class="num row-actions">
        ${orderSlug && p.active ? `<a class="icon-btn" style="display:inline-block" href="/commande/${esc(orderSlug)}?produit=${p.id}" target="_blank" rel="noopener" title="Page de commande"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500"/></svg></a>` : ''}
        <button class="icon-btn" data-edit="${p.id}" title="Modifier"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
        <button class="icon-btn danger" data-del="${p.id}" title="Supprimer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button>
      </td></tr>`).join('');
    body.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openProductForm(products.find((p) => String(p.id) === b.dataset.edit))));
    body.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deleteProduct(b.dataset.del)));
  }

  async function loadProducts() {
    const r = await api('/api/products', 'GET');
    if (!r.ok) return;
    categories = r.data.categories || [];
    const sel = q('#pf-category');
    if (sel && !sel.children.length) sel.innerHTML = categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (!window.__KARAT_SPA__) {
      const st = await api('/api/store', 'GET');
      if (st.ok) orderSlug = (st.data.store && st.data.store.slug) || '';
    }
    renderProducts(r.data.products || []);
    loaded.products = true;
  }

  function openProductForm(prod) {
    const form = q('#product-form');
    form.style.display = 'block';
    clearMsg(q('#pf-msg'));
    qa('#prod-form .field').forEach((f) => f.classList.remove('invalid'));
    q('#pf-title').textContent = prod ? 'Modifier le produit' : 'Nouveau produit';
    q('#pf-id').value = prod ? prod.id : '';
    q('#pf-name').value = prod ? prod.name : '';
    q('#pf-category').value = prod ? prod.category : (categories[0] || 'Autre');
    q('#pf-price').value = prod ? prod.price : '';
    q('#pf-stock').value = prod ? prod.stock : '';
    q('#pf-desc').value = prod ? prod.description : '';
    ['ar', 'en'].forEach((l) => Object.keys(TR_FIELDS).forEach((f) => {
      const el = q('#pf-' + l + '-' + f); if (!el) return;
      const t = prod && prod.translations && prod.translations[l];
      el.value = (t && t[TR_FIELDS[f]]) || '';
    }));
    if (q('#pf-translations')) q('#pf-translations').open = !!(prod && prod.translations && Object.keys(prod.translations).length);
    if (q('#pf-subtitle')) q('#pf-subtitle').value = prod ? (prod.subtitle || '') : '';
    if (q('#pf-compare')) q('#pf-compare').value = prod && prod.compareAt ? prod.compareAt : '';
    if (q('#pf-variants')) q('#pf-variants').value = prod && prod.variants ? prod.variants.join(', ') : '';
    if (q('#pf-rating')) q('#pf-rating').value = prod && prod.rating ? prod.rating : '';
    if (q('#pf-reviews')) q('#pf-reviews').value = prod && prod.reviewsCount ? prod.reviewsCount : '';
    q('#pf-active').checked = prod ? prod.active : true;
    if (q('#pf-price-label')) q('#pf-price-label').textContent = 'Prix (' + CUR + ')';
    if (q('#pf-compare-label')) q('#pf-compare-label').textContent = 'Prix barré / promo (' + CUR + ')';
    q('#pf-fcfa').textContent = mAlt(prod ? prod.price : 0);
    pfImages = prod ? ((prod.images && prod.images.length) ? prod.images.slice(0, 3) : (prod.image ? [prod.image] : [])) : [];
    renderPfImages();
    const fileInput = q('#pf-image-file'); if (fileInput) fileInput.value = '';
    form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  }
  function closeProductForm() { q('#product-form').style.display = 'none'; }

  async function submitProduct(e) {
    e.preventDefault();
    const m = q('#pf-msg'); clearMsg(m);
    qa('#prod-form .field').forEach((f) => f.classList.remove('invalid'));
    const id = q('#pf-id').value;
    const payload = {
      name: q('#pf-name').value.trim(), category: q('#pf-category').value,
      priceMru: Number(q('#pf-price').value), stock: Number(q('#pf-stock').value),
      description: q('#pf-desc').value.trim(), images: pfImages, active: q('#pf-active').checked,
      subtitle: q('#pf-subtitle') ? q('#pf-subtitle').value.trim() : '',
      compareAt: q('#pf-compare') ? Number(q('#pf-compare').value) || 0 : 0,
      variants: q('#pf-variants') ? q('#pf-variants').value : '',
      rating: q('#pf-rating') ? Number(q('#pf-rating').value) || 0 : 0,
      reviewsCount: q('#pf-reviews') ? Number(q('#pf-reviews').value) || 0 : 0,
    };
    if (q('#pf-translations')) {
      payload.translations = {};
      ['ar', 'en'].forEach((l) => {
        payload.translations[l] = {};
        Object.keys(TR_FIELDS).forEach((f) => { payload.translations[l][TR_FIELDS[f]] = q('#pf-' + l + '-' + f).value.trim(); });
      });
    }
    const r = await api('/api/products' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', payload);
    if (!r.ok) {
      if (r.data && r.data.errors) { Object.keys(r.data.errors).forEach((f) => { const el = q('[data-field="' + f + '"]'); if (el) el.classList.add('invalid'); }); msg(m, 'error', 'Veuillez corriger les champs indiqués.'); }
      else msg(m, 'error', (r.data && r.data.error) || 'Erreur.');
      return;
    }
    if (r.data && r.data.translationsSaved === false) {
      if (r.data.product) q('#pf-id').value = r.data.product.id;
      msg(m, 'error', "Produit enregistré, mais pas les traductions. Réessayez.");
      await loadProducts();
      return;
    }
    closeProductForm();
    await loadProducts();
  }
  async function deleteProduct(id) {
    if (!window.confirm('Supprimer ce produit ? Cette action est définitive.')) return;
    const r = await api('/api/products/' + id, 'DELETE');
    if (r.ok) await loadProducts();
  }

  // ================================================================
  // Commandes
  // ================================================================
  let orderStatuses = [];
  function applySummary(sm) { countTo(q('#ord-total'), sm.total); countTo(q('#ord-toprocess'), sm.toProcess); countTo(q('#ord-delivered'), sm.delivered); countTo(q('#ord-rev'), sm.revenue); setOrdersBadge(sm.toProcess); }
  function statusSelect(o) {
    const opts = orderStatuses.map((s) => `<option value="${s.key}" ${s.key === o.status ? 'selected' : ''}>${esc(s.label)}</option>`).join('');
    return `<span class="stsel tone-${o.tone}"><select data-order="${o.id}">${opts}</select></span>`;
  }
  let ordersData = [];
  async function loadOrders() {
    const r = await api('/api/orders', 'GET');
    if (!r.ok) return;
    const { orders, summary, statuses } = r.data;
    ordersData = orders || [];
    orderStatuses = statuses || [];
    applySummary(summary);
    const FLAG = { SN: '🇸🇳', MR: '🇲🇷' };
    const flag = FLAG[currentUser && currentUser.country] || '🛍️';
    const phoneSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8.1 9.6a16 16 0 0 0 6 6l1.2-1.1a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2z"/></svg>';
    const trashSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>';
    const empty = q('#orders-empty'); if (empty) empty.style.display = orders.length ? 'none' : 'block';
    q('#orders-full-body').innerHTML = orders.map((o) => `
      <article class="ord-card" data-row="${o.id}" title="Voir le détail de la commande">
        <div class="ord-top">
          <div class="ord-idblock"><span class="ord-name">${esc(o.customer)}</span><span class="ord-ref">${esc(o.ref)} · ${esc(o.date)}</span></div>
          <span class="ord-amount">${mMain(o.amount)}</span>
        </div>
        ${o.phone ? `<a class="ord-phone tel-link" href="tel:${esc(o.phone)}">${phoneSvg}<span>${esc(o.phone)}</span></a>` : ''}
        <div class="ord-place">${flag} ${esc(o.city || 'Ville non précisée')} · Paiement à la livraison</div>
        ${o.productsLabel ? `<div class="ord-items">${esc(o.productsLabel)}</div>` : ''}
        <div class="ord-foot">
          ${statusSelect(o)}
          <button class="ord-del" data-del="${o.id}" title="Supprimer la commande" aria-label="Supprimer">${trashSvg}</button>
        </div>
      </article>`).join('');
    q('#orders-full-body').querySelectorAll('select[data-order]').forEach((sel) => sel.addEventListener('change', () => changeStatus(sel)));
    q('#orders-full-body').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); deleteOrder(b.dataset.del); }));
    // Clic sur la carte = détail complet (sauf sur le statut, le tél ou la corbeille).
    q('#orders-full-body').querySelectorAll('.ord-card[data-row]').forEach((c) => c.addEventListener('click', (e) => {
      if (e.target.closest('select, a, .stsel, .ord-del')) return;
      openOrderModal(c.dataset.row);
    }));
    loaded.orders = true;
  }

  async function deleteOrder(id) {
    if (!window.confirm('Supprimer définitivement cette commande ?')) return;
    const r = await api('/api/orders/' + id, 'DELETE');
    if (r.ok) loadOrders();
  }

  // ---- Détail d'une commande (client + articles) ----
  function openOrderModal(id) {
    const o = ordersData.find((x) => String(x.id) === String(id));
    if (!o) return;
    const wa = (o.phone || '').replace(/[^0-9]/g, '');
    const items = (o.items || []).map((it) => `<div class="od-item">
      <div class="od-item-main"><span class="od-item-name">${esc(it.name)}${it.variant ? ` <span class="od-variant">${esc(it.variant)}</span>` : ''}</span><span class="od-item-qty">× ${it.qty || 1}</span></div>
      <span class="od-item-price">${mMain((it.price || 0) * (it.qty || 1))}</span>
    </div>`).join('') || '<p class="muted small">Aucun article.</p>';
    const line = (label, val) => `<div class="od-row"><span>${label}</span><span>${val}</span></div>`;
    q('#order-detail').innerHTML = `
      <div class="od-head">
        <div><span class="od-ref">${esc(o.ref)}</span><div class="od-date">${esc(o.date)} · Paiement à la livraison</div></div>
        <span class="pill ${esc(o.tone)} od-status">${esc(o.statusLabel || o.status)}</span>
      </div>
      <div class="od-sec">
        <h4>Client</h4>
        <div class="od-rows">
          ${line('Nom', esc(o.customer))}
          ${o.phone ? line('Téléphone', `<a class="link-gold" href="tel:${esc(o.phone)}">${esc(o.phone)}</a>`) : ''}
          ${line('Ville', esc(o.city) || '—')}
          ${o.address ? line('Adresse', esc(o.address)) : ''}
          ${o.note ? line('Note', esc(o.note)) : ''}
        </div>
        ${o.phone ? `<div class="od-contact">
          <a class="btn btn-ghost btn-sm" href="tel:${esc(o.phone)}">📞 Appeler</a>
          <a class="btn btn-ghost btn-sm" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">💬 WhatsApp</a>
        </div>` : ''}
      </div>
      <div class="od-sec">
        <h4>Articles (${o.itemsCount || (o.items || []).length})</h4>
        <div class="od-items">${items}</div>
      </div>
      <div class="od-sec od-totals">
        ${line('Sous-total', mMain(o.subtotal))}
        ${line('Livraison', o.shipping ? mMain(o.shipping) : 'Offerte')}
        <div class="od-row od-total"><span>Total</span><span>${mMain(o.amount)}</span></div>
      </div>
      <div class="od-sec">
        <h4>Statut de la commande</h4>
        ${statusSelect(o)}
      </div>`;
    const modal = q('#order-modal');
    const sel = q('#order-detail select[data-order]');
    if (sel) sel.addEventListener('change', async () => {
      await changeStatus(sel);
      const meta = orderStatuses.find((s) => s.key === sel.value);
      const pill = q('.od-status'); if (pill && meta) { pill.textContent = meta.label; pill.className = 'pill ' + meta.tone + ' od-status'; }
      loadOrders(); // rafraîchit la liste et les données en arrière-plan
    });
    modal.classList.add('open'); document.body.style.overflow = 'hidden';
  }
  function closeOrderModal() { const m = q('#order-modal'); if (m) { m.classList.remove('open'); document.body.style.overflow = ''; } }
  async function changeStatus(sel) {
    const id = sel.dataset.order, status = sel.value;
    const r = await api('/api/orders/' + id + '/status', 'PUT', { status });
    if (r.ok) {
      const meta = orderStatuses.find((s) => s.key === status);
      const wrap = sel.closest('.stsel'); if (wrap && meta) wrap.className = 'stsel tone-' + meta.tone;
      if (r.data.summary) applySummary(r.data.summary);
      // Le chiffre d'affaires depend des commandes livrees : on rafraichit la vue d'ensemble.
      const rd = await api('/api/dashboard', 'GET');
      if (rd.ok) { currentUser = rd.data.user; overviewStats = rd.data.stats; renderOverview(currentUser, overviewStats); }
    }
  }

  // ================================================================
  // Livraison
  // ================================================================
  let shipping = { freeOver: 0, zones: [] };
  function renderZones() {
    const wrap = q('#ship-zones');
    wrap.innerHTML = shipping.zones.map((z, i) => `<div class="ship-row">
      <input class="zone-name" data-i="${i}" type="text" value="${esc(z.zone)}" placeholder="Zone (ex. Nouakchott)" />
      <div class="zone-fee"><input class="zone-fee-in" data-i="${i}" type="number" min="0" value="${z.fee}" /> <span>${CUR}</span></div>
      <button class="icon-btn danger" data-rm="${i}" title="Retirer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
    </div>`).join('');
    wrap.querySelectorAll('.zone-name').forEach((el) => el.addEventListener('input', () => { shipping.zones[el.dataset.i].zone = el.value; }));
    wrap.querySelectorAll('.zone-fee-in').forEach((el) => el.addEventListener('input', () => { shipping.zones[el.dataset.i].fee = Number(el.value) || 0; }));
    wrap.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { shipping.zones.splice(Number(b.dataset.rm), 1); renderZones(); }));
  }
  async function loadShipping() {
    const r = await api('/api/store', 'GET');
    if (!r.ok) return;
    shipping = r.data.store.shipping || { freeOver: 0, zones: [] };
    q('#ship-free').value = shipping.freeOver || 0;
    renderZones();
    loaded.store2 = true;
  }
  async function saveShipping() {
    shipping.freeOver = Number(q('#ship-free').value) || 0;
    const r = await api('/api/store/shipping', 'PUT', shipping);
    msg(q('#ship-msg'), r.ok ? 'success' : 'error', r.ok ? 'Livraison enregistrée.' : 'Erreur lors de l\'enregistrement.');
    if (r.ok) flashSaved(q('#ship-save'), 'Livraison enregistrée !');
  }

  // ================================================================
  // Ma boutique (thèmes)
  // ================================================================
  let themes = [], store = null, selectedTheme = 'or-noir';
  let storeLogo = '', storeBanner = '';
  function renderBrand() {
    const lp = q('#logo-preview'); if (lp) lp.innerHTML = storeLogo ? `<img src="${esc(storeLogo)}" alt="" />` : '<span>Aucun</span>';
    const bp = q('#banner-preview'); if (bp) bp.innerHTML = storeBanner ? `<img src="${esc(storeBanner)}" alt="" />` : '<span>Aucune</span>';
  }
  function themeCard(t) {
    return `<button type="button" class="theme-card ${t.id === selectedTheme ? 'selected' : ''}" data-theme="${t.id}">
      <span class="theme-swatch" style="background:${t.bg}"><span class="sw-accent" style="background:linear-gradient(120deg,${t.accent},${t.accent2})"></span><span class="sw-dot" style="background:${t.surface};border-color:${t.accent}"></span></span>
      <span class="theme-info"><span class="theme-name">${esc(t.name)}</span><span class="theme-desc">${esc(t.desc)}</span></span>
      <span class="theme-check">✓</span>
    </button>`;
  }
  function renderThemePreview() {
    const t = themes.find((x) => x.id === selectedTheme) || themes[0];
    const tagline = q('#store-tagline').value || store.tagline || 'Bienvenue dans notre boutique';
    const name = (currentUser && currentUser.shopName) || 'Ma boutique';
    const prev = q('#store-preview');
    const card = (i) => `<div class="sp-card" style="background:${t.surface}"><div class="sp-img" style="background:linear-gradient(135deg,${t.accent}33,${t.surface})"></div><div class="sp-line" style="background:${t.accent}"></div><div class="sp-line short" style="background:${t.text}40"></div></div>`;
    prev.style.background = t.bg; prev.style.color = t.text;
    prev.innerHTML = `<div class="sp-head"><span class="sp-logo" style="background:linear-gradient(120deg,${t.accent},${t.accent2})"></span><span class="sp-name" style="color:${t.text}">${esc(name)}</span><span class="sp-cart" style="border-color:${t.accent};color:${t.accent}">Panier</span></div>
      <div class="sp-hero"><div class="sp-tag" style="color:${t.text}">${esc(tagline)}</div><div class="sp-btn" style="background:linear-gradient(120deg,${t.accent},${t.accent2})">Découvrir</div></div>
      <div class="sp-grid">${card() + card() + card()}</div>`;
  }
  function selectTheme(id) { selectedTheme = id; qa('.theme-card').forEach((c) => c.classList.toggle('selected', c.dataset.theme === id)); renderThemePreview(); }

  async function loadStore() {
    const r = await api('/api/store', 'GET');
    if (!r.ok) return;
    themes = r.data.themes; store = r.data.store; selectedTheme = store.theme;
    q('#theme-grid').innerHTML = themes.map(themeCard).join('');
    qa('.theme-card').forEach((c) => c.addEventListener('click', () => selectTheme(c.dataset.theme)));
    q('#store-tagline').value = store.tagline || '';
    if (q('#store-hero')) q('#store-hero').value = store.heroTitle || '';
    if (q('#store-about')) q('#store-about').value = store.about || '';
    if (q('#store-returns')) q('#store-returns').value = store.returnsPolicy || '';
    if (q('#store-slug')) q('#store-slug').value = store.slug || '';
    if (q('#slug-suffix')) q('#slug-suffix').textContent = '.' + (store.baseDomain || 'karat.shop');
    q('#store-desc').value = store.description || '';
    if (q('#store-phone')) q('#store-phone').value = store.phone || '';
    if (q('#store-whatsapp')) q('#store-whatsapp').value = store.whatsapp || '';
    if (q('#store-email')) q('#store-email').value = store.email || '';
    if (q('#store-address')) q('#store-address').value = store.address || '';
    storeLogo = store.logo || ''; storeBanner = store.banner || '';
    renderBrand();
    q('#store-tagline').addEventListener('input', renderThemePreview);
    updateVisitLink(store.slug);
    updateStoreLink(store);
    renderThemePreview();
    loaded.store = true;
  }
  async function saveStore() {
    const val = (id) => (q(id) ? q(id).value.trim() : '');
    const sf = q('[data-field="slug"]'); if (sf) sf.classList.remove('invalid');
    const payload = {
      theme: selectedTheme, tagline: val('#store-tagline'), heroTitle: val('#store-hero'), about: val('#store-about'),
      returnsPolicy: val('#store-returns'),
      slug: val('#store-slug'), description: val('#store-desc'),
      phone: val('#store-phone'), whatsapp: val('#store-whatsapp'), email: val('#store-email'), address: val('#store-address'),
      logo: storeLogo, banner: storeBanner,
    };
    const r = await api('/api/store', 'PUT', payload);
    if (r.ok) {
      store = r.data.store;
      if (q('#store-slug')) q('#store-slug').value = store.slug || '';
      updateVisitLink(store.slug); updateStoreLink(store);
      msg(q('#store-msg'), 'success', 'Boutique mise à jour. Thème « ' + (themes.find((t) => t.id === selectedTheme) || {}).name + ' » appliqué.');
      flashSaved(q('#store-save'), 'Boutique enregistrée !');
    } else if (r.data && r.data.errors && r.data.errors.slug) {
      if (sf) sf.classList.add('invalid');
      msg(q('#store-msg'), 'error', 'Cette adresse de boutique est déjà prise. Choisissez-en une autre.');
    } else {
      msg(q('#store-msg'), 'error', 'Erreur lors de l\'enregistrement.');
    }
  }
  function updateVisitLink(slug) { if (window.__KARAT_SPA__ || !slug) return; qa('#visit-shop, #store-visit-btn, #visit-shop-side').forEach((a) => { a.href = '/boutique/' + slug; }); }
  function updateStoreLink(st) {
    const a = q('#store-link'); if (!a || !st) return;
    a.textContent = st.domain || ((st.slug || '') + '.' + (st.baseDomain || 'karat.shop'));
    if (window.__KARAT_SPA__) { a.href = '#/boutique'; a.removeAttribute('target'); }
    else a.href = st.storeUrl || ('/boutique/' + (st.slug || ''));
  }

  // ================================================================
  // Marketing (Facebook / Instagram)
  // ================================================================
  let mktStore = null;
  // URL absolue de la boutique, base des liens de campagne.
  function storeBaseUrl(st) {
    if (!st) return '';
    if (!window.__KARAT_SPA__) {
      const p = st.storeUrl || ('/boutique/' + (st.slug || ''));
      return location.origin + p;
    }
    return 'https://' + (st.domain || ((st.slug || 'ma-boutique') + '.karat.shop'));
  }
  function copyFrom(sel) {
    const el = q(sel); if (!el) return;
    el.select && el.select();
    const done = () => dashToast('✓ Lien copié');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(el.value).then(done).catch(() => { try { document.execCommand('copy'); done(); } catch (_) {} });
    else { try { document.execCommand('copy'); done(); } catch (_) {} }
  }
  function updateUtm() {
    if (!mktStore) return;
    const base = storeBaseUrl(mktStore);
    const platform = (q('#utm-platform') && q('#utm-platform').value) || 'facebook';
    const camp = slugify((q('#utm-campaign') && q('#utm-campaign').value) || 'campagne');
    const medium = platform === 'whatsapp' ? 'social' : 'paid';
    const link = base + '?utm_source=' + platform + '&utm_medium=' + medium + '&utm_campaign=' + encodeURIComponent(camp);
    if (q('#utm-link')) q('#utm-link').value = link;
    const share = q('#utm-share'); if (!share) return;
    const enc = encodeURIComponent(link);
    const wtext = encodeURIComponent('Découvrez ma boutique 🛍️ ' + link);
    share.innerHTML = `<span class="mkt-share-l">Partager :</span>
      <a class="btn btn-ghost btn-sm" href="https://www.facebook.com/sharer/sharer.php?u=${enc}" target="_blank" rel="noopener">📘 Facebook</a>
      <a class="btn btn-ghost btn-sm" href="https://wa.me/?text=${wtext}" target="_blank" rel="noopener">💬 WhatsApp</a>`;
  }
  function fillMarketing(st) {
    mktStore = st;
    const mk = st.marketing || {};
    if (q('#mkt-pixel')) q('#mkt-pixel').value = mk.metaPixelId || '';
    if (q('#mkt-pixel-active')) q('#mkt-pixel-active').checked = mk.metaPixelActive !== false;
    if (q('#mkt-fb')) q('#mkt-fb').value = mk.fbPage || '';
    if (q('#mkt-ig')) q('#mkt-ig').value = mk.instagram || '';
    if (q('#mkt-domain')) q('#mkt-domain').value = mk.metaDomainVerification || '';
    const cat = window.__KARAT_SPA__ ? '' : (location.origin + '/api/public/store/' + (st.slug || '') + '/catalog.csv');
    if (q('#mkt-catalog')) q('#mkt-catalog').value = cat || (mk.catalogUrl || '');
    const cl = q('#mkt-catalog-link'); if (cl) { const href = q('#mkt-catalog').value; cl.href = href; if (window.__KARAT_SPA__) { cl.href = '#'; } }
    updatePixelStatus();
    updateUtm();
  }
  // Badge « Actif / Désactivé » : actif seulement si un identifiant valide est
  // renseigné ET l'interrupteur activé (chiffres, 8 à 20 caractères).
  function updatePixelStatus() {
    const badge = q('#pixel-status'); if (!badge) return;
    const id = ((q('#mkt-pixel') && q('#mkt-pixel').value) || '').replace(/\D/g, '');
    const on = q('#mkt-pixel-active') ? q('#mkt-pixel-active').checked : true;
    const active = on && id.length >= 8;
    badge.textContent = active ? 'Actif' : 'Désactivé';
    badge.className = 'pill ' + (active ? 'good' : 'muted-pill');
  }
  async function loadMarketing() {
    const r = await api('/api/store', 'GET');
    if (r.ok) fillMarketing(r.data.store);
    await loadAdMarketing();
    loaded.marketing = true;
  }
  // options.silent : sauvegarde discrète (interrupteur du Pixel), sans bouton.
  async function saveMarketing(options) {
    const opt = options || {};
    const payload = {
      metaPixelId: (q('#mkt-pixel') && q('#mkt-pixel').value.trim()) || '',
      metaPixelActive: q('#mkt-pixel-active') ? q('#mkt-pixel-active').checked : true,
      fbPage: (q('#mkt-fb') && q('#mkt-fb').value.trim()) || '',
      instagram: (q('#mkt-ig') && q('#mkt-ig').value.trim()) || '',
      metaDomainVerification: (q('#mkt-domain') && q('#mkt-domain').value.trim()) || '',
    };
    const r = await api('/api/store', 'PUT', payload);
    if (r.ok) {
      fillMarketing(r.data.store);
      if (opt.silent) { dashToast('✓ ' + (opt.label || 'Enregistré')); }
      else { msg(q('#mkt-msg'), 'success', 'Paramètres marketing enregistrés.'); flashSaved(q('#mkt-save'), 'Enregistré !'); }
    } else { msg(q('#mkt-msg'), 'error', 'Erreur lors de l\'enregistrement.'); }
  }

  // ---------------- Suivi publicitaire (KPI, comptes, campagnes) --------------
  let mktPeriod = '30j';
  let mktCampaigns = [];
  const PERIOD_LABELS = { today: "Aujourd'hui", '7j': '7 jours', '30j': '30 jours', '12m': '12 mois', year: 'Année en cours' };
  const ratio = (n) => (n == null ? '—' : (Number(n).toFixed(2) + '×'));
  const cur = (n) => (n == null ? '—' : mMain(n));

  async function loadAdMarketing() {
    const r = await api('/api/marketing?period=' + encodeURIComponent(mktPeriod), 'GET');
    if (!r.ok) return;
    renderAdMarketing(r.data);
  }
  function renderAdMarketing(d) {
    const k = d.kpis || {};
    if (q('#mkt-period-label')) q('#mkt-period-label').textContent = PERIOD_LABELS[d.period] || '30 jours';
    if (q('#kpi-spend')) q('#kpi-spend').textContent = money(k.spend || 0);
    if (q('#kpi-spend-sub')) q('#kpi-spend-sub').textContent = (k.campaigns || 0) + ' campagne' + ((k.campaigns || 0) > 1 ? 's' : '');
    if (q('#kpi-roas')) q('#kpi-roas').textContent = ratio(k.roas);
    if (q('#kpi-cpa')) q('#kpi-cpa').textContent = cur(k.cpa);
    if (q('#kpi-cpm')) q('#kpi-cpm').textContent = cur(k.cpm);
    if (q('#kpi-cpm-sub')) q('#kpi-cpm-sub').textContent = money(k.impressions || 0) + ' impression' + ((k.impressions || 0) > 1 ? 's' : '');
    if (q('#kpi-ctr')) q('#kpi-ctr').textContent = k.ctr == null ? '—' : (k.ctr + ' %');
    if (q('#kpi-ctr-sub')) q('#kpi-ctr-sub').textContent = money(k.clicks || 0) + ' clic' + ((k.clicks || 0) > 1 ? 's' : '');
    if (q('#kpi-cpc')) q('#kpi-cpc').textContent = cur(k.cpc);
    renderAccounts(d.accounts || []);
    renderCampaigns(d.campaigns || [], k);
  }
  function renderAccounts(accounts) {
    const el = q('#acc-list'); if (!el) return;
    if (!accounts.length) { el.innerHTML = '<div class="camp-empty">Aucun compte publicitaire. Cliquez sur « Connecter un compte » pour en ajouter un.</div>'; return; }
    const PLAT = { meta: 'Meta (Facebook / Instagram)', tiktok: 'TikTok', google: 'Google', autre: 'Autre' };
    el.innerHTML = accounts.map((a) => `<div class="acc-card">
      <div class="acc-card-top">
        <div><h4>${esc(a.name)}</h4><div class="acc-meta">${esc(PLAT[a.platform] || a.platform)}${a.accountRef ? ' · ' + esc(a.accountRef) : ''}</div></div>
        <button class="icon-btn danger" data-acc-del="${a.id}" title="Supprimer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
      </div>
      <div class="acc-rows">
        <div class="acc-row"><span>Devise du compte</span><span>${a.currency ? esc(a.currency) : '—'}</span></div>
        <div class="acc-row"><span>Dernier import</span><span>${a.lastSyncAt ? esc(fmtDate(a.lastSyncAt)) : 'jamais'}</span></div>
      </div>
      <button class="btn btn-ghost btn-sm acc-sync" data-acc-sync="${a.id}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="vertical-align:-3px;margin-right:6px"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/></svg>Synchroniser</button>
    </div>`).join('');
    el.querySelectorAll('[data-acc-del]').forEach((b) => b.addEventListener('click', () => deleteAccount(b.dataset.accDel)));
    el.querySelectorAll('[data-acc-sync]').forEach((b) => b.addEventListener('click', () => syncAccount(b.dataset.accSync)));
  }
  function renderCampaigns(campaigns, k) {
    mktCampaigns = campaigns;
    const sum = q('#camp-summary');
    if (sum) sum.textContent = 'Dépense totale ' + mMain(k.spend || 0) + ' · CA net ' + mMain(k.revenue || 0) + ' · ROAS ' + ratio(k.roas);
    const el = q('#camp-list'); if (!el) return;
    if (!campaigns.length) { el.innerHTML = '<div class="camp-empty">Aucune campagne suivie sur la période.<br/>Créez une ligne au même nom que votre publicité pour suivre sa rentabilité.</div>'; return; }
    const PLAT = { meta: 'Meta', tiktok: 'TikTok', google: 'Google', autre: 'Autre' };
    el.innerHTML = campaigns.map((c) => `<div class="camp-card">
      <div class="camp-card-top">
        <h4>${esc(c.name)} <span class="camp-plat">${esc(PLAT[c.platform] || c.platform)}</span></h4>
        <button class="icon-btn danger" data-camp-del="${c.id}" title="Supprimer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
      </div>
      <div class="camp-stats">
        <div class="cs"><div class="cs-label">Dépense</div><div class="cs-val">${money(c.spend)}</div></div>
        <div class="cs"><div class="cs-label">CA net</div><div class="cs-val">${money(c.revenue)}</div></div>
        <div class="cs"><div class="cs-label">ROAS</div><div class="cs-val gold-text">${ratio(c.roas)}</div></div>
        <div class="cs"><div class="cs-label">Commandes</div><div class="cs-val">${c.orders || 0}</div></div>
      </div>
    </div>`).join('');
    el.querySelectorAll('[data-camp-del]').forEach((b) => b.addEventListener('click', () => deleteCampaign(b.dataset.campDel)));
  }
  function fmtDate(s) { const d = new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') ? '' : 'Z')); return isNaN(d) ? '—' : d.toLocaleDateString('fr-FR'); }

  function setMktPeriod(p) {
    mktPeriod = p;
    qa('#mkt-tabs .mkt-tab').forEach((t) => t.classList.toggle('active', t.dataset.mperiod === p));
    loadAdMarketing();
  }
  function toggle(sel, show) { const el = q(sel); if (el) el.hidden = show === undefined ? !el.hidden : !show; }

  async function saveAccount() {
    const name = fval('#acc-name'); if (!name) { dashToast('Nom du compte requis.'); return; }
    const r = await api('/api/marketing/account', 'POST', { name, platform: fval('#acc-platform'), accountRef: fval('#acc-ref'), currency: fval('#acc-currency') });
    if (r.ok) { ['#acc-name', '#acc-ref', '#acc-currency'].forEach((s) => { if (q(s)) q(s).value = ''; }); toggle('#acc-form', false); dashToast('✓ Compte ajouté'); loadAdMarketing(); }
  }
  async function deleteAccount(id) {
    if (!window.confirm('Supprimer ce compte publicitaire ?')) return;
    const r = await api('/api/marketing/account/' + id, 'DELETE'); if (r.ok) loadAdMarketing();
  }
  async function syncAccount(id) {
    const r = await api('/api/marketing/account/' + id + '/sync', 'POST', {});
    if (r.ok) { dashToast('✓ Synchronisé'); loadAdMarketing(); }
  }
  async function saveCampaign() {
    const name = fval('#camp-name'); if (!name) { dashToast('Nom de la campagne requis.'); return; }
    const r = await api('/api/marketing/campaign', 'POST', { name, platform: fval('#camp-platform') });
    if (r.ok) { if (q('#camp-name')) q('#camp-name').value = ''; toggle('#camp-form', false); dashToast('✓ Campagne créée'); loadAdMarketing(); }
  }
  async function deleteCampaign(id) {
    if (!window.confirm('Supprimer cette campagne et ses saisies ?')) return;
    const r = await api('/api/marketing/campaign/' + id, 'DELETE'); if (r.ok) loadAdMarketing();
  }
  function openEntryForm() {
    if (!mktCampaigns.length) { dashToast('Créez d\'abord une campagne.'); toggle('#camp-form', true); return; }
    const sel = q('#entry-campaign');
    if (sel) sel.innerHTML = mktCampaigns.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
    if (q('#entry-day') && !q('#entry-day').value) q('#entry-day').value = new Date().toISOString().slice(0, 10);
    toggle('#entry-form', true);
  }
  async function saveEntry() {
    const campaignId = q('#entry-campaign') && q('#entry-campaign').value;
    if (!campaignId) { dashToast('Choisissez une campagne.'); return; }
    const body = {
      campaignId: Number(campaignId), day: fval('#entry-day'),
      spend: fval('#entry-spend'), revenue: fval('#entry-revenue'), orders: fval('#entry-orders'),
      impressions: fval('#entry-impr'), clicks: fval('#entry-clicks'),
    };
    const r = await api('/api/marketing/entry', 'POST', body);
    if (r.ok) { ['#entry-spend', '#entry-revenue', '#entry-orders', '#entry-impr', '#entry-clicks'].forEach((s) => { if (q(s)) q(s).value = ''; }); toggle('#entry-form', false); dashToast('✓ Journée enregistrée'); loadAdMarketing(); }
  }

  // ================================================================
  // Utilitaires communs aux nouvelles sections
  // ================================================================
  function fval(sel) { const el = q(sel); return el ? el.value.trim() : ''; }
  function barList(el, items, fmt) {
    if (!el) return;
    if (!items.length) { el.innerHTML = '<p class="dash-empty">Aucune donnée pour l\'instant.</p>'; return; }
    const max = Math.max.apply(null, items.map((i) => i.value)) || 1;
    el.innerHTML = items.map((i, k) => `<div class="bar-row"><div class="bar-head"><span class="bar-name">${esc(i.name)}</span><span class="bar-val">${fmt ? fmt(i) : i.value}</span></div><div class="bar-track"><div class="bar-fill" data-w="${(i.value / max * 100).toFixed(1)}" style="width:0;background:${gold(1 - k / Math.max(1, items.length - 1))}"></div></div></div>`).join('');
    requestAnimationFrame(() => el.querySelectorAll('.bar-fill').forEach((b, i) => setTimeout(() => { b.style.width = b.dataset.w + '%'; }, reduce ? 0 : 60 * i)));
  }

  // ================================================================
  // Analyses
  // ================================================================
  async function loadAnalytics() {
    const r = await api('/api/analytics', 'GET'); if (!r.ok) return;
    const d = r.data, s = d.summary;
    q('#an-delivrate').textContent = s.deliveryRate; q('#an-delivered').textContent = s.delivered + ' livrées';
    q('#an-cancelrate').textContent = s.cancelRate; q('#an-cancelled').textContent = s.cancelled + ' annulées';
    q('#an-units').textContent = s.unitsTotal;
    q('#an-basket').textContent = money(s.avgBasket); q('#an-basket-alt').textContent = mAlt(s.avgBasket);
    barList(q('#an-products'), d.topProducts.map((p) => ({ name: p.name, value: p.qty })), (i) => i.value + ' vendu' + (i.value > 1 ? 's' : ''));
    barList(q('#an-cities'), d.byCity.map((c) => ({ name: c.city, value: c.orders })), (i) => i.value + ' cmd');
    const st = d.byStatus, tot = st.reduce((a, b) => a + b.value, 0) || 1;
    q('#an-status').innerHTML = st.map((x) => `<div class="sbar tone-${x.tone}"><div class="sbar-top"><span>${esc(x.label)}</span><span>${x.value}</span></div><div class="sbar-track"><div class="sbar-fill" style="width:${(x.value / tot * 100).toFixed(1)}%"></div></div></div>`).join('');
    loaded.analytics = true;
  }

  // ================================================================
  // Paiement
  // ================================================================
  async function loadPayment() {
    const r = await api('/api/store', 'GET'); if (!r.ok) return;
    const pay = r.data.store.payment || {};
    if (q('#pay-wave')) q('#pay-wave').value = pay.wave || '';
    if (q('#pay-om')) q('#pay-om').value = pay.om || '';
    const ro = await api('/api/orders', 'GET');
    if (ro.ok) {
      const delivered = (ro.data.orders || []).filter((o) => o.status === 'livree');
      const total = delivered.reduce((s, o) => s + o.amount, 0);
      q('#pay-collected').textContent = money(total);
      q('#pay-collected-count').textContent = delivered.length + ' commande' + (delivered.length > 1 ? 's' : '') + ' livrée' + (delivered.length > 1 ? 's' : '');
      q('#pay-recent').innerHTML = delivered.length
        ? delivered.slice(0, 8).map((o) => `<div class="pay-line"><div><strong>${esc(o.ref)}</strong><span class="muted small">${esc(o.customer)} · ${esc(o.city)}</span></div><span class="mono">${mMain(o.amount)}</span></div>`).join('')
        : '<p class="dash-empty">Aucun encaissement pour l\'instant.</p>';
    }
    loaded.payment = true;
  }
  async function savePayment() {
    const r = await api('/api/store', 'PUT', { wave: fval('#pay-wave'), om: fval('#pay-om') });
    msg(q('#pay-msg'), r.ok ? 'success' : 'error', r.ok ? 'Moyens de paiement enregistrés.' : 'Erreur lors de l\'enregistrement.');
    if (r.ok) flashSaved(q('#pay-save'), 'Paiement enregistré !');
  }

  // ================================================================
  // Comptabilité
  // ================================================================
  function renderDualChart(el, months) {
    if (!el) return;
    const max = Math.max(1, Math.max.apply(null, months.map((m) => Math.max(m.revenue, m.expense))));
    const cols = months.map((m) => `<div class="dc-col"><div class="dc-bars"><div class="dc-bar rev" style="height:${(m.revenue / max * 100).toFixed(1)}%"><span class="dc-tip">CA ${money(m.revenue)}</span></div><div class="dc-bar exp" style="height:${(m.expense / max * 100).toFixed(1)}%"><span class="dc-tip">Dép. ${money(m.expense)}</span></div></div><span class="dc-label">${esc(m.label)}</span></div>`).join('');
    el.innerHTML = `<div class="dc-cols">${cols}</div><div class="dc-legend"><span><i class="dc-dot rev"></i>Chiffre d'affaires</span><span><i class="dc-dot exp"></i>Dépenses</span></div>`;
  }
  function renderFinance(d) {
    const s = d.summary;
    q('#fin-rev').textContent = money(s.revenue); q('#fin-rev-count').textContent = s.ordersCount + ' commande' + (s.ordersCount > 1 ? 's' : '') + ' livrée' + (s.ordersCount > 1 ? 's' : '');
    q('#fin-exp').textContent = money(s.expenses);
    q('#fin-profit').textContent = money(s.profit); q('#fin-margin').textContent = 'Marge ' + s.margin + ' %';
    renderDualChart(q('#fin-chart'), d.monthly);
    const list = q('#exp-list');
    list.innerHTML = d.expenses.length
      ? d.expenses.map((e) => `<div class="exp-row"><div><strong>${esc(e.label)}</strong><span class="muted small">${esc(e.category)} · ${esc(e.spent_on)}</span></div><div class="exp-amt"><span class="mono">${mMain(e.amount_mru)}</span><button class="icon-btn danger" data-exp="${e.id}" title="Supprimer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div></div>`).join('')
      : '<p class="dash-empty">Aucune dépense enregistrée.</p>';
    list.querySelectorAll('[data-exp]').forEach((b) => b.addEventListener('click', () => deleteExpense(b.dataset.exp)));
  }
  async function loadFinance() {
    const r = await api('/api/finance', 'GET'); if (!r.ok) return;
    renderFinance(r.data);
    const sel = q('#exp-cat'); if (sel && !sel.children.length) sel.innerHTML = (r.data.categories || []).map((c) => `<option>${esc(c)}</option>`).join('');
    if (q('#exp-date') && !q('#exp-date').value) q('#exp-date').value = new Date().toISOString().slice(0, 10);
    if (q('#exp-amount-label')) q('#exp-amount-label').textContent = 'Montant (' + CUR + ')';
    const ex = q('#fin-export');
    if (ex) { if (window.__KARAT_SPA__) ex.style.display = 'none'; else ex.href = '/api/finance/export.csv'; }
    loaded.finance = true;
  }
  async function addExpense() {
    const m = q('#exp-msg'); clearMsg(m);
    const payload = { label: fval('#exp-label'), category: q('#exp-cat').value, amount: Number(q('#exp-amount').value), date: q('#exp-date').value };
    const r = await api('/api/finance/expense', 'POST', payload);
    if (!r.ok) { msg(m, 'error', 'Vérifiez le libellé et le montant.'); return; }
    q('#exp-label').value = ''; q('#exp-amount').value = '';
    renderFinance(r.data);
  }
  async function deleteExpense(id) { const r = await api('/api/finance/expense/' + id, 'DELETE'); if (r.ok) renderFinance(r.data); }

  // ================================================================
  // API & Webhooks
  // ================================================================
  function renderDeveloper(d) {
    q('#keys-list').innerHTML = d.keys.length
      ? d.keys.map((k) => `<div class="dev-item"><div><strong>${esc(k.label)}</strong><div class="muted small mono">${esc(k.prefix)}…${k.lastUsedAt ? ' · utilisée' : ''}</div></div><button class="icon-btn danger" data-key="${k.id}" title="Révoquer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`).join('')
      : '<p class="dash-empty">Aucune clé pour l\'instant.</p>';
    q('#keys-list').querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => deleteKey(b.dataset.key)));
    q('#wh-list').innerHTML = d.webhooks.length
      ? d.webhooks.map((w) => `<div class="dev-item"><div class="dev-item-b"><strong class="mono small">${esc(w.url)}</strong><span class="muted small">${esc(w.events.join(', '))}</span></div><div class="dev-item-a"><button class="btn btn-ghost btn-sm" data-whtest="${w.id}">Tester</button><button class="icon-btn danger" data-wh="${w.id}" title="Supprimer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div></div>`).join('')
      : '<p class="dash-empty">Aucun webhook.</p>';
    q('#wh-list').querySelectorAll('[data-wh]').forEach((b) => b.addEventListener('click', () => deleteWebhook(b.dataset.wh)));
    q('#wh-list').querySelectorAll('[data-whtest]').forEach((b) => b.addEventListener('click', () => testWebhook(b.dataset.whtest, b)));
  }
  async function loadDeveloper() {
    const r = await api('/api/dev', 'GET'); if (!r.ok) return;
    renderDeveloper(r.data);
    if (q('#endpoint-list')) q('#endpoint-list').innerHTML = (r.data.endpoints || []).map((e) => `<li><code>${esc(e)}</code></li>`).join('');
    loaded.developer = true;
  }
  async function newKey() {
    const r = await api('/api/dev/key', 'POST', { label: 'Clé du ' + new Date().toLocaleDateString('fr-FR') });
    if (!r.ok) return;
    q('#key-value').value = r.data.key; q('#key-reveal').style.display = 'block';
    await loadDeveloper();
  }
  async function deleteKey(id) { if (!window.confirm('Révoquer cette clé ? Les intégrations qui l\'utilisent cesseront de fonctionner.')) return; const r = await api('/api/dev/key/' + id, 'DELETE'); if (r.ok) loadDeveloper(); }
  async function addWebhook() {
    const m = q('#wh-msg'); clearMsg(m);
    const r = await api('/api/dev/webhook', 'POST', { url: fval('#wh-url') });
    if (!r.ok) { msg(m, 'error', 'URL invalide (elle doit commencer par http/https).'); return; }
    q('#wh-url').value = ''; loadDeveloper();
  }
  async function deleteWebhook(id) { const r = await api('/api/dev/webhook/' + id, 'DELETE'); if (r.ok) loadDeveloper(); }
  async function testWebhook(id, btn) {
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    const r = await api('/api/dev/webhook/' + id + '/test', 'POST', {});
    if (btn) { btn.disabled = false; btn.textContent = 'Tester'; }
    dashToast(r.ok && r.data && r.data.ok ? '✓ Webhook joignable' : '✖ Webhook injoignable (vérifiez l\'URL)');
  }

  // ================================================================
  // Paramètres
  // ================================================================
  async function loadSettings() {
    const r = await api('/api/account', 'GET'); if (!r.ok) return;
    const u = r.data.user;
    q('#set-name').value = u.name || ''; q('#set-email').value = u.email || '';
    q('#set-phone').value = u.phone || ''; q('#set-shop').value = u.shopName || '';
    loaded.settings = true;
  }
  async function saveSettings() {
    const m = q('#set-msg'); clearMsg(m);
    const r = await api('/api/account', 'PUT', { name: fval('#set-name'), phone: fval('#set-phone'), shopName: fval('#set-shop') });
    if (!r.ok) { msg(m, 'error', 'Veuillez corriger les champs.'); return; }
    currentUser = r.data.user;
    if (q('#user-name')) q('#user-name').textContent = currentUser.name;
    if (q('#shop-name')) q('#shop-name').textContent = currentUser.shopName;
    msg(m, 'success', 'Profil mis à jour.');
  }
  async function changePassword() {
    const m = q('#pw-msg'); clearMsg(m);
    const r = await api('/api/account/password', 'POST', { current: q('#pw-current').value, next: q('#pw-next').value });
    if (!r.ok) {
      const e = (r.data && r.data.errors) || {};
      msg(m, 'error', e.current ? 'Mot de passe actuel incorrect.' : (e.next ? 'Nouveau mot de passe : 8 caractères minimum.' : 'Erreur.'));
      return;
    }
    q('#pw-current').value = ''; q('#pw-next').value = '';
    msg(m, 'success', 'Mot de passe modifié.');
  }
  async function deleteAccount() {
    if (!window.confirm('Supprimer définitivement votre compte, votre boutique et toutes vos commandes ? Cette action est irréversible.')) return;
    const r = await api('/api/account', 'DELETE', { password: q('#del-pw').value });
    if (!r.ok) { msg(q('#pw-msg'), 'error', 'Mot de passe incorrect.'); return; }
    window.location.href = window.__KARAT_SPA__ ? '#/' : '/';
  }

  async function doLogout() {
    await api('/api/auth/logout', 'POST', {});
    window.location.href = window.__KARAT_SPA__ ? '#/' : '/';
  }

  // ================================================================
  // Formation Karat — académie vidéo (introduction + 5 chapitres).
  // Les titres/descriptions sont fixes ici ; seules les URLs des vidéos
  // viennent du serveur (définies par l'administrateur). Progression
  // mémorisée par navigateur (localStorage).
  // ================================================================
  const FORMATION_MODULES = [
    { id: 'intro', tag: 'Introduction', title: 'Bienvenue sur Karat', desc: "Découvrez la plateforme Karat et comprenez ce qu'est l'e-commerce : vendre en ligne, encaisser et livrer, simplement." },
    { id: 'ch1', tag: 'Chapitre 1', title: 'Comment ajouter un produit', desc: "Créez votre première fiche produit : photos, prix, description et stock, pour la mettre en vente en quelques minutes." },
    { id: 'ch2', tag: 'Chapitre 2', title: 'Comment personnaliser sa boutique', desc: "Mettez vos couleurs, votre logo et votre bannière pour une boutique professionnelle à votre image." },
    { id: 'ch3', tag: 'Chapitre 3', title: 'Créer une page Facebook et la lier à ma boutique', desc: "Créez votre page Facebook professionnelle avec Meta Business et reliez-la à votre boutique Karat." },
    { id: 'ch4', tag: 'Chapitre 4', title: 'Configurer le Pixel et le connecter à ma boutique', desc: "Installez le Pixel Meta et connectez-le à votre boutique pour mesurer vos visiteurs et vos ventes." },
    { id: 'ch5', tag: 'Chapitre 5', title: 'Lancer une campagne publicitaire', desc: "Créez et lancez votre première publicité sur Meta Business pour attirer des clients vers votre boutique." },
  ];
  let fmVideos = {};
  let fmCurrent = 'intro';

  function fmDone() { try { return JSON.parse(localStorage.getItem('karat_formation_done') || '[]'); } catch (_) { return []; } }
  function fmSetDone(list) { try { localStorage.setItem('karat_formation_done', JSON.stringify(list)); } catch (_) {} }
  function fmIsDone(id) { return fmDone().indexOf(id) !== -1; }
  function fmToggleDone(id) { const l = fmDone(); const i = l.indexOf(id); if (i === -1) l.push(id); else l.splice(i, 1); fmSetDone(l); }
  function fmModule(id) { return FORMATION_MODULES.filter((m) => m.id === id)[0] || FORMATION_MODULES[0]; }

  function ytId(u) { const m = String(u).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/); return m ? m[1] : null; }
  function vimeoId(u) { const m = String(u).match(/vimeo\.com\/(?:video\/)?(\d+)/); return m ? m[1] : null; }
  function fmEmbed(url) {
    url = String(url || '').trim();
    if (!url) return '';
    const yt = ytId(url);
    if (yt) return '<iframe src="https://www.youtube.com/embed/' + yt + '?rel=0&modestbranding=1" title="Vidéo de formation" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>';
    const vm = vimeoId(url);
    if (vm) return '<iframe src="https://player.vimeo.com/video/' + vm + '" title="Vidéo de formation" allow="fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
    if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(url)) return '<video src="' + esc(url) + '" controls playsinline preload="metadata"></video>';
    if (/^https?:\/\//i.test(url)) return '<iframe src="' + esc(url) + '" title="Vidéo de formation" allowfullscreen loading="lazy"></iframe>';
    return '';
  }

  function updateFmProgress() {
    const done = fmDone().filter((id) => FORMATION_MODULES.some((m) => m.id === id)).length;
    const el = q('#academy-progress'); if (!el) return;
    // Le nombre est figé (data-no-i18n) ; seul le mot « terminés » est traduit.
    el.innerHTML = '<span data-no-i18n>' + done + ' / ' + FORMATION_MODULES.length + '</span> terminés';
  }

  function renderFormation() {
    const list = q('#academy-list'); if (!list) return;
    list.innerHTML = FORMATION_MODULES.map((m, i) => {
      const done = fmIsDone(m.id);
      const has = Boolean((fmVideos[m.id] || '').trim());
      const num = done
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5"/></svg>'
        : (i === 0 ? '★' : String(i));
      return '<button class="academy-item' + (m.id === fmCurrent ? ' active' : '') + (done ? ' done' : '') + '" data-mod="' + m.id + '">'
        + '<span class="academy-num">' + num + '</span>'
        + '<span class="academy-item-txt"><span class="academy-item-title">' + esc(m.title) + '</span>'
        + '<span class="academy-item-sub">' + esc(m.tag) + (has ? '' : ' · <em>Bientôt</em>') + '</span></span>'
        + '</button>';
    }).join('');
    updateFmProgress();
    if (window.KaratI18n) window.KaratI18n.apply();
  }

  function playModule(id) {
    fmCurrent = id;
    const m = fmModule(id);
    const stage = q('#academy-stage');
    const embed = fmEmbed(fmVideos[id]);
    if (stage) {
      stage.classList.toggle('empty', !embed);
      stage.innerHTML = embed || '<div class="academy-ph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="10"/><path d="M10 8l6 4-6 4V8z"/></svg><strong>Vidéo bientôt disponible</strong><span>Cette leçon arrive très bientôt.</span></div>';
    }
    if (q('#academy-now-tag')) q('#academy-now-tag').textContent = m.tag;
    if (q('#academy-now-title')) q('#academy-now-title').textContent = m.title;
    if (q('#academy-now-desc')) q('#academy-now-desc').textContent = m.desc;
    const btn = q('#academy-done-btn');
    if (btn) {
      btn.classList.toggle('is-done', fmIsDone(id));
      const lbl = btn.querySelector('span'); if (lbl) lbl.textContent = fmIsDone(id) ? 'Terminé ✓' : 'Marquer comme terminé';
    }
    qa('.academy-item').forEach((b) => b.classList.toggle('active', b.dataset.mod === id));
    if (window.KaratI18n) window.KaratI18n.apply();
  }

  async function loadFormation() {
    const r = await api('/api/formation', 'GET');
    fmVideos = (r.ok && r.data && r.data.videos) || {};
    renderFormation();
    playModule(fmCurrent);
    loaded.formation = true;
  }

  // ================================================================
  // Agence de livraison — collaboration (demande / acceptation)
  // ================================================================
  let lvSite = '';
  async function loadDelivery() {
    const r = await api('/api/delivery/agencies', 'GET');
    lvSite = (r.ok && r.data && r.data.site_url) || '';
    renderAgencies((r.ok && r.data && r.data.agencies) || []);
    loaded.delivery = true;
  }
  function agencyChip(status) {
    if (status === 'accepted') return '<span class="ag-chip ok">Collaboration active ✓</span>';
    if (status === 'pending') return '<span class="ag-chip wait">Demande en attente…</span>';
    if (status === 'rejected') return '<span class="ag-chip no">Demande refusée</span>';
    return '<span class="ag-chip">Non connectée</span>';
  }
  function agencyBtn(a) {
    if (a.status === 'accepted' || a.status === 'pending') {
      return '<button type="button" class="btn btn-ghost btn-sm" data-ag-cancel="' + a.id + '">' + (a.status === 'accepted' ? 'Arrêter' : 'Annuler la demande') + '</button>';
    }
    return '<button type="button" class="btn btn-primary btn-sm" data-ag-req="' + a.id + '">' + (a.status === 'rejected' ? 'Redemander' : 'Demander la collaboration') + '</button>';
  }
  function renderAgencies(list) {
    const el = q('#agency-list'); if (!el) return;
    if (!list.length) { el.innerHTML = '<div class="panel" style="text-align:center;color:var(--text-mute)">Aucune agence de livraison disponible pour le moment.</div>'; return; }
    el.innerHTML = list.map((a) => '<div class="ag-card">'
      + '<div class="ag-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 3v5h-7V8zM5.5 19a2 2 0 1 0 0 .01M18.5 19a2 2 0 1 0 0 .01"/></svg></div>'
      + '<div class="ag-body"><div class="ag-name">' + esc(a.name) + '</div>' + (a.city ? '<div class="ag-city">' + esc(a.city) + '</div>' : '') + agencyChip(a.status) + '</div>'
      + '<div class="ag-act">' + agencyBtn(a) + '</div>' + partnerBlock(a) + '</div>').join('');
    if (window.KaratI18n) window.KaratI18n.apply();
  }
  // Espace partenaire Karat Logistique : le commerçant choisit lui-même son
  // mot de passe (l'agence ne le connaît jamais).
  function partnerBlock(a) {
    if (a.status !== 'accepted' || !a.partner) return '';
    const p = a.partner;
    const phone = '+' + String(p.phone || '').replace(/^(\d{3})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5');
    return '<div class="ag-partner">'
      + '<div class="ag-pline"><b>Votre espace partenaire</b> · identifiant : ' + esc(phone) + (lvSite ? ' · <a href="' + esc(lvSite) + '/connexion" target="_blank" rel="noopener">Ouvrir mon espace</a>' : '') + '</div>'
      + (p.has_password ? '<button type="button" class="btn btn-ghost btn-sm" data-ag-pwd-toggle="' + a.id + '">Changer mon mot de passe</button>' : '<div class="ag-pline ag-warn">Créez votre mot de passe pour accéder à votre espace partenaire (suivi des commandes et du stock en temps réel).</div>')
      + '<form class="ag-pwd' + (p.has_password ? ' hidden' : '') + '" data-ag-pwd="' + a.id + '">'
      + '<input type="password" name="password" minlength="6" required placeholder="Mot de passe (6 caractères min.)" autocomplete="new-password" />'
      + '<input type="password" name="password2" minlength="6" required placeholder="Confirmer" autocomplete="new-password" />'
      + '<button type="submit" class="btn btn-primary btn-sm">' + (p.has_password ? 'Enregistrer' : 'Créer mon mot de passe') + '</button></form></div>';
  }
  async function savePartnerPassword(form) {
    const pw = form.password.value;
    if (pw !== form.password2.value) return dashToast('✖ Les deux mots de passe ne correspondent pas');
    const r = await api('/api/delivery/partner-password', 'POST', { agencyId: Number(form.dataset.agPwd), password: pw });
    if (r.ok) { dashToast('Mot de passe enregistré ✓ Connectez-vous avec votre téléphone'); loadDelivery(); }
    else dashToast('✖ ' + ((r.data && r.data.error) || 'Erreur'));
  }
  async function requestAgency(id) {
    const r = await api('/api/delivery/request', 'POST', { agencyId: Number(id) });
    if (r.ok) { dashToast('Demande envoyée ✓'); loadDelivery(); }
    else dashToast('✖ ' + ((r.data && r.data.error) || 'Erreur'));
  }
  async function cancelAgency(id) {
    if (!window.confirm('Arrêter la collaboration ou annuler la demande ?')) return;
    const r = await api('/api/delivery/cancel', 'POST', { agencyId: Number(id) });
    if (r.ok) { dashToast('Mis à jour'); loadDelivery(); }
  }

  // ================================================================
  // Multi-boutiques : sélecteur + création
  // ================================================================
  let shopsData = [];
  async function loadShops() {
    if (window.__KARAT_SPA__) return;
    const r = await api('/api/shops', 'GET');
    if (!r.ok || !r.data) return;
    shopsData = r.data.shops || [];
    renderShopMenu(shopsData, r.data.activeShopId);
  }
  function renderShopMenu(shops, activeId) {
    const list = q('#shop-menu-list'); if (!list) return;
    const check = '<svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5"/></svg>';
    list.innerHTML = shops.map((sh) => `<button class="shop-item ${sh.active ? 'active' : ''}" data-shop="${sh.id}">
      <span class="shop-item-name">${esc(sh.name)}</span>
      <span class="shop-item-cur">${esc(sh.currency)}</span>
      ${sh.active ? check : ''}
    </button>`).join('');
    list.querySelectorAll('[data-shop]').forEach((b) => b.addEventListener('click', () => {
      const id = Number(b.dataset.shop);
      if (id === activeId) { toggleShopMenu(false); return; }
      switchShop(id);
    }));
    // Sous-titre = nombre de boutiques
    if (q('#side-shop-sub')) q('#side-shop-sub').textContent = shops.length > 1 ? shops.length + ' boutiques' : 'Boutique en ligne';
  }
  function toggleShopMenu(show) {
    const menu = q('#shop-menu'), btn = q('#shop-switch-btn'); if (!menu || !btn) return;
    const open = show === undefined ? menu.hidden : show;
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  async function switchShop(id) {
    const r = await api('/api/shops/switch', 'POST', { shopId: id });
    if (r.ok) { dashToast('Boutique changée'); window.location.reload(); }
  }
  function openShopModal() {
    const m = q('#shop-modal'); if (!m) return;
    // Remplit la liste « copier les produits depuis » avec les boutiques du compte.
    const sel = q('#shop-copy-from');
    if (sel) sel.innerHTML = '<option value="">Aucune — boutique vide</option>' +
      shopsData.map((sh) => `<option value="${sh.id}">${esc(sh.name)}</option>`).join('');
    if (q('#shop-name-input')) q('#shop-name-input').value = '';
    clearMsg(q('#shop-msg'));
    m.classList.add('open'); document.body.style.overflow = 'hidden'; toggleShopMenu(false);
  }
  function closeShopModal() { const m = q('#shop-modal'); if (m) { m.classList.remove('open'); document.body.style.overflow = ''; } }
  async function createShop() {
    const name = fval('#shop-name-input');
    if (name.length < 2) { msg(q('#shop-msg'), 'error', 'Nom de la boutique requis.'); return; }
    const r = await api('/api/shops', 'POST', { name, country: fval('#shop-country-input'), copyFromShopId: fval('#shop-copy-from') });
    if (r.ok) { closeShopModal(); dashToast(r.data && r.data.copied ? '✓ Boutique créée · ' + r.data.copied + ' produit(s) copié(s)' : '✓ Boutique créée'); window.location.reload(); }
    else { msg(q('#shop-msg'), 'error', (r.data && r.data.errors && r.data.errors.name) || 'Création impossible.'); }
  }

  // ================================================================
  // Init
  // ================================================================
  function wireChrome() {
    qa('.side-link').forEach((l) => l.addEventListener('click', () => switchSection(l.dataset.section)));
    // Sous-élément « Pixels » : ouvre Marketing puis déplie le panneau Pixels.
    q('#side-pixels') && q('#side-pixels').addEventListener('click', () => {
      switchSection('marketing');
      setTimeout(() => {
        const prow = q('#pixels-row'), ppanel = q('#pixels-panel');
        if (prow && ppanel && !ppanel.classList.contains('open')) {
          ppanel.classList.add('open'); prow.setAttribute('aria-expanded', 'true');
          ppanel.style.maxHeight = ppanel.scrollHeight + 'px';
        }
        if (ppanel) ppanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 140);
    });
    const stog = q('#side-toggle');
    const setSide = (open) => { const s = q('#dash-side'), sc = q('#dash-scrim'); if (s) s.classList.toggle('open', open); if (sc) sc.classList.toggle('open', open); };
    if (stog) stog.addEventListener('click', () => setSide(!q('#dash-side').classList.contains('open')));
    const scrim = q('#dash-scrim'); if (scrim) scrim.addEventListener('click', () => setSide(false));
    // Formation : choix d'une leçon + « marquer comme terminé ».
    const alist = q('#academy-list');
    if (alist) alist.addEventListener('click', (e) => { const b = e.target.closest('.academy-item'); if (b) playModule(b.dataset.mod); });
    const adone = q('#academy-done-btn');
    if (adone) adone.addEventListener('click', () => { fmToggleDone(fmCurrent); renderFormation(); playModule(fmCurrent); });
    // Agence de livraison : demander / annuler une collaboration.
    const agList = q('#agency-list');
    if (agList) agList.addEventListener('click', (e) => {
      let b;
      if ((b = e.target.closest('[data-ag-req]'))) return requestAgency(b.dataset.agReq);
      if ((b = e.target.closest('[data-ag-cancel]'))) return cancelAgency(b.dataset.agCancel);
      if ((b = e.target.closest('[data-ag-pwd-toggle]'))) { const f = document.querySelector('[data-ag-pwd="' + b.dataset.agPwdToggle + '"]'); if (f) f.classList.toggle('hidden'); return; }
    });
    if (agList) agList.addEventListener('submit', (e) => {
      const f = e.target.closest('[data-ag-pwd]');
      if (f) { e.preventDefault(); savePartnerPassword(f); }
    });
    // Barre d'onglets du bas (téléphone) : navigation rapide type appli.
    qa('.dash-tab[data-section]').forEach((t) => t.addEventListener('click', () => switchSection(t.dataset.section)));
    q('#tab-more') && q('#tab-more').addEventListener('click', () => setSide(!q('#dash-side').classList.contains('open')));
    qa('.period-btn').forEach((btn) => btn.addEventListener('click', () => { qa('.period-btn').forEach((b) => b.classList.remove('active')); btn.classList.add('active'); applyPeriod(btn.dataset.period); }));

    q('#add-product-btn') && q('#add-product-btn').addEventListener('click', () => openProductForm(null));
    q('#pf-cancel') && q('#pf-cancel').addEventListener('click', closeProductForm);
    q('#prod-form') && q('#prod-form').addEventListener('submit', submitProduct);
    q('#pf-price') && q('#pf-price').addEventListener('input', () => { q('#pf-fcfa').textContent = mAlt(Number(q('#pf-price').value) || 0); });
    q('#pf-image-file') && q('#pf-image-file').addEventListener('change', (e) => {
      const files = Array.from(e.target.files || []);
      files.forEach((f) => { if (pfImages.length >= 3) return; resizeImage(f, (data) => { if (pfImages.length < 3) { pfImages.push(data); renderPfImages(); } }); });
      e.target.value = '';
    });
    q('#ship-add') && q('#ship-add').addEventListener('click', () => { shipping.zones.push({ zone: '', fee: 0 }); renderZones(); });
    q('#ship-save') && q('#ship-save').addEventListener('click', saveShipping);
    q('#store-save') && q('#store-save').addEventListener('click', saveStore);
    q('#logo-file') && q('#logo-file').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; resizeImage(f, (data) => { storeLogo = data; renderBrand(); }, 400); });
    q('#logo-clear') && q('#logo-clear').addEventListener('click', () => { storeLogo = ''; renderBrand(); const fi = q('#logo-file'); if (fi) fi.value = ''; });
    q('#banner-file') && q('#banner-file').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; resizeImage(f, (data) => { storeBanner = data; renderBrand(); }, 1400); });
    q('#banner-clear') && q('#banner-clear').addEventListener('click', () => { storeBanner = ''; renderBrand(); const fi = q('#banner-file'); if (fi) fi.value = ''; });

    q('#mkt-save') && q('#mkt-save').addEventListener('click', () => saveMarketing());
    q('#mkt-pixel') && q('#mkt-pixel').addEventListener('input', updatePixelStatus);
    // Interrupteur du Pixel : enregistrement AUTOMATIQUE (survit au rafraîchissement).
    q('#mkt-pixel-active') && q('#mkt-pixel-active').addEventListener('change', () => {
      updatePixelStatus();
      const on = q('#mkt-pixel-active').checked;
      saveMarketing({ silent: true, label: 'Pixel ' + (on ? 'activé' : 'désactivé') });
    });
    q('#mkt-pixel-create') && q('#mkt-pixel-create').addEventListener('click', () => {
      window.open('https://business.facebook.com/events_manager2/list/pixel/', '_blank', 'noopener');
      dashToast('Créez votre Pixel sur Meta, puis copiez son identifiant ici et enregistrez.');
    });
    q('#utm-platform') && q('#utm-platform').addEventListener('change', updateUtm);

    // Période, ligne Pixels dépliable, comptes & campagnes
    qa('#mkt-tabs .mkt-tab').forEach((t) => t.addEventListener('click', () => setMktPeriod(t.dataset.mperiod)));
    const prow = q('#pixels-row'), ppanel = q('#pixels-panel');
    if (prow && ppanel) prow.addEventListener('click', () => {
      const open = ppanel.classList.toggle('open');
      prow.setAttribute('aria-expanded', open ? 'true' : 'false');
      ppanel.style.maxHeight = open ? ppanel.scrollHeight + 'px' : null;
    });
    q('#acc-add-btn') && q('#acc-add-btn').addEventListener('click', () => toggle('#acc-form', true));
    q('#acc-cancel') && q('#acc-cancel').addEventListener('click', () => toggle('#acc-form', false));
    q('#acc-save') && q('#acc-save').addEventListener('click', saveAccount);
    q('#camp-add-btn') && q('#camp-add-btn').addEventListener('click', () => toggle('#camp-form', true));
    q('#camp-cancel') && q('#camp-cancel').addEventListener('click', () => toggle('#camp-form', false));
    q('#camp-save') && q('#camp-save').addEventListener('click', saveCampaign);
    q('#entry-add-btn') && q('#entry-add-btn').addEventListener('click', openEntryForm);
    q('#entry-cancel') && q('#entry-cancel').addEventListener('click', () => toggle('#entry-form', false));
    q('#entry-save') && q('#entry-save').addEventListener('click', saveEntry);
    q('#utm-campaign') && q('#utm-campaign').addEventListener('input', updateUtm);
    qa('[data-copy]').forEach((b) => b.addEventListener('click', () => copyFrom(b.dataset.copy)));

    // Paiement / Comptabilité / API / Paramètres
    q('#pay-save') && q('#pay-save').addEventListener('click', savePayment);
    q('#exp-add') && q('#exp-add').addEventListener('click', addExpense);
    q('#key-new') && q('#key-new').addEventListener('click', newKey);
    q('#wh-add') && q('#wh-add').addEventListener('click', addWebhook);
    q('#set-save') && q('#set-save').addEventListener('click', saveSettings);
    q('#pw-save') && q('#pw-save').addEventListener('click', changePassword);
    q('#account-delete') && q('#account-delete').addEventListener('click', deleteAccount);

    qa('#logout, #logout-side, #logout-settings').forEach((b) => b.addEventListener('click', doLogout));

    q('#notif-enable') && q('#notif-enable').addEventListener('click', enablePush);
    q('#notif-test') && q('#notif-test').addEventListener('click', testPush);

    qa('#order-modal [data-order-close]').forEach((b) => b.addEventListener('click', closeOrderModal));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeOrderModal(); closeShopModal(); } });

    // Sélecteur de boutique
    q('#shop-switch-btn') && q('#shop-switch-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleShopMenu(); });
    q('#shop-add-btn') && q('#shop-add-btn').addEventListener('click', openShopModal);
    q('#shop-create-save') && q('#shop-create-save').addEventListener('click', createShop);
    qa('#shop-modal [data-shop-close]').forEach((b) => b.addEventListener('click', closeShopModal));
    document.addEventListener('click', (e) => { if (!e.target.closest('.side-shop-wrap')) toggleShopMenu(false); });
  }

  async function init() {
    const r = await api('/api/dashboard', 'GET');
    if (!r.ok) { if (r.status === 401 && !window.__KARAT_SPA__) window.location.href = '/connexion?suite=/tableau-de-bord'; return; }
    currentUser = r.data.user; overviewStats = r.data.stats;
    renderOverview(currentUser, overviewStats);
    if (!booted) { wireChrome(); booted = true; }
    initNotifications();
    startOrderPolling();
    loadShops();
  }

  window.KaratDashboard = { init };
  if (!window.__KARAT_SPA__) document.addEventListener('DOMContentLoaded', init);
})();
