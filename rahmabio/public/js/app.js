/* Rahmabio — panier, menus, formulaires, partage, TikTok, boutique. Aucune dépendance. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var RB = JSON.parse($('#rb').textContent);
  var T = RB.t;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (n) { var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0' + T.currency; return RB.lang === 'ar' ? '\u2066' + s + '\u2069' : s; };

  function api(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ lang: RB.lang }, body)) })
      .catch(function () { throw { message: T.e_network }; })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw { message: d.error || T.e_generic, field: d.field }; return d; }); });
  }

  // ---------- Petit message ----------
  var toastT;
  function toast(m) { var el = $('.toast'); el.textContent = m; requestAnimationFrame(function () { el.classList.add('is-on'); }); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('is-on'); }, 3200); }

  // ---------- Panier (dans le navigateur ; les prix viennent toujours du serveur) ----------
  var KEY = 'rb_cart';
  function read() { try { var c = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(c) ? c.filter(function (l) { return l && l.id > 0 && l.qty > 0; }) : []; } catch (e) { return []; } }
  function write(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* navigation privée */ } badge(); waLink(); }
  function setQty(id, qty) { var c = read(); var l = c.find(function (x) { return x.id === id; }); if (l) l.qty = qty; else c.push({ id: id, qty: qty }); write(c.filter(function (x) { return x.qty > 0; })); }
  function add(id, n) { var l = read().find(function (x) { return x.id === id; }); setQty(id, Math.min(99, (l ? l.qty : 0) + n)); }
  function badge() { var n = read().reduce(function (s, l) { return s + l.qty; }, 0); var el = $('.cart-count'); el.textContent = n; el.hidden = !n; }

  function waText(q) {
    var out = [T.wa_order];
    q.lines.forEach(function (l) { out.push('• ' + l.qty + ' × ' + l.name + (l.size ? ' (' + l.size + ')' : '') + (l.price ? ' : ' + money(l.total) : '')); });
    if (q.discount) out.push(T.discount + ' (' + q.promo + ') : -' + money(q.discount));
    if (q.lines.every(function (l) { return l.price; })) out.push((q.shipping === null ? T.total_ex : T.total) + ' : ' + money(q.total));
    return out.join('\n');
  }
  // Fiche produit : le lien de commande suit la quantité choisie.
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-wa-qty]'); if (!a) return;
    var i = $(a.dataset.waQty), n = Math.max(1, Math.min(99, parseInt(i && i.value, 10) || 1));
    var u = new URL(a.href); u.searchParams.set('text', u.searchParams.get('text').replace(/• \d+ ×/, '• ' + n + ' ×')); a.href = u.href;
  }, true);
  var waUrl = function (text) { return 'https://wa.me/' + RB.wa + '?text=' + encodeURIComponent(text); };
  // Le bouton flottant reprend le contenu du panier dès qu'il y en a un.
  var waSeq = 0;
  function waLink() {
    var links = $$('[data-wa]'); var c = read(); var me = ++waSeq;
    if (!links.length) return;
    if (!c.length) { links.forEach(function (a) { a.href = waUrl(T.wa_hello); }); return; }
    api('/api/cart', { items: c }).then(function (q) { if (me === waSeq && q.lines.length) links.forEach(function (a) { a.href = waUrl(waText(q)); }); }).catch(function () {});
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-add]');
    if (b) {
      var input = b.dataset.qty && $(b.dataset.qty);
      add(Number(b.dataset.add), input ? Math.max(1, Math.min(99, parseInt(input.value, 10) || 1)) : 1);
      if (window.rbFly) window.rbFly(b);
      toast(T.added);
      return;
    }
    var o = e.target.closest('[data-open]');
    if (o) { var d = document.getElementById(o.dataset.open); d.showModal(); o.setAttribute('aria-expanded', 'true'); d.addEventListener('close', function () { o.setAttribute('aria-expanded', 'false'); }, { once: true }); return; }
    if (e.target.closest('[data-close]')) { e.target.closest('dialog').close(); return; }
    var st = e.target.closest('[data-step-qty]');
    if (st) { var inp = $('input', st.parentNode); inp.value = Math.max(1, Math.min(Number(inp.max) || 99, (parseInt(inp.value, 10) || 1) + Number(st.dataset.stepQty))); inp.dispatchEvent(new Event('change', { bubbles: true })); }
  });

  // ---------- Boutons : la goutte part du doigt ou du curseur ----------
  function wet(e) {
    var b = e.target.closest && e.target.closest('.btn'); if (!b) return;
    var r = b.getBoundingClientRect();
    b.style.setProperty('--bx', (e.clientX - r.left) + 'px'); b.style.setProperty('--by', (e.clientY - r.top) + 'px');
    if (e.type === 'pointerdown') { b.classList.add('is-wet'); setTimeout(function () { b.classList.remove('is-wet'); }, 420); }
  }
  document.addEventListener('pointerover', wet, { passive: true });
  document.addEventListener('pointerdown', wet, { passive: true });

  // Une transition de page interrompue (clics rapides) n'est pas une erreur.
  addEventListener('pageswap', function (e) { var v = e.viewTransition; if (v) [v.ready, v.finished, v.updateCallbackDone].forEach(function (p) { if (p) p.catch(function () {}); }); });

  addEventListener('scroll', function () { $('.top').classList.toggle('is-stuck', scrollY > 8); }, { passive: true });

  // ---------- Seconde photo : chargée au premier survol seulement ----------
  if (matchMedia('(hover: hover)').matches) document.addEventListener('pointerover', function (e) {
    var c = e.target.closest && e.target.closest('.card'); var i = c && $('.alt-photo[data-src]', c);
    if (!i) return;
    i.onload = function () { i.classList.add('is-ready'); };
    i.srcset = i.dataset.srcset; i.src = i.dataset.src; i.removeAttribute('data-src');
  }, { passive: true });

  // ---------- TikTok : lecteur officiel, chargé à l'apparition ----------
  var tt = $$('[data-tiktok]');
  if (tt.length) {
    var load = function (el) {
      var f = document.createElement('iframe');
      f.src = 'https://www.tiktok.com/player/v1/' + encodeURIComponent(el.dataset.tiktok) + '?rel=0&description=0&music_info=0';
      f.title = el.dataset.title; f.allow = 'fullscreen; encrypted-media'; f.allowFullscreen = true;
      el.appendChild(f);
    };
    if (!('IntersectionObserver' in window)) tt.forEach(load);
    else {
      var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); load(x.target); } }); }, { threshold: 0.15 });
      tt.forEach(function (x) { io.observe(x); });
    }
  }

  // ---------- Partage ----------
  $$('[data-share-wa]').forEach(function (a) { a.href = 'https://wa.me/?text=' + encodeURIComponent(document.title + '\n' + location.href.split('#')[0]); });
  $$('[data-share-tt]').forEach(function (b) {
    // TikTok n'offre pas de lien de partage web : menu de partage du téléphone, sinon copie du lien.
    b.addEventListener('click', function () {
      var url = location.href.split('#')[0];
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast(T.copied); }, function () { window.prompt(T.copied, url); });
    });
  });

  // ---------- Formulaires simples (lettre, contact, référence de paiement) ----------
  var OK = { newsletter: 'news_ok', contact: 'c_ok', payref: 'pay_ref_ok' };
  $$('form[data-form]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('.form-msg', f); var b = $('[type=submit]', f);
      b.disabled = true;
      api('/api/' + f.dataset.form, Object.fromEntries(new FormData(f)))
        .then(function () { msg.className = 'form-msg'; msg.textContent = T[OK[f.dataset.form]]; f.reset(); }, function (er) { msg.className = 'form-msg is-bad'; msg.textContent = er.message; })
        .then(function () { b.disabled = false; });
    });
  });

  window.RB = { $: $, $$: $$, data: RB, T: T, esc: esc, money: money, api: api, read: read, write: write, setQty: setQty, waUrl: waUrl, waText: waText, toast: toast };
  badge(); waLink();
  addEventListener('storage', function (e) { if (e.key === KEY) { badge(); waLink(); } });
  addEventListener('pageshow', function (e) { if (e.persisted) { badge(); waLink(); } });
})();
