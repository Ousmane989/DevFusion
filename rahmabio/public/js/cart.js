/* Panier et commande. Tous les montants viennent du serveur. */
(function () {
  'use strict';
  var $ = RB.$, $$ = RB.$$, T = RB.T, esc = RB.esc, money = RB.money;
  var page = RB.data.page, seq = 0, promo = '';
  try { promo = sessionStorage.getItem('rb_promo') || ''; } catch (e) { /* rien */ }
  var ICON = { minus: '<path d="M6 12h12"/>', plus: '<path d="M6 12h12M12 6v12"/>' };
  var icon = function (n) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' + ICON[n] + '</svg>'; };
  var btn = function (label, o) { var tag = o.to ? 'a' : 'button'; return '<' + tag + ' class="btn ' + (o.cls || '') + '" ' + (o.to ? 'href="' + esc(o.to) + '" ' : 'type="button" ') + (o.attrs || '') + '><span class="btn-fill" aria-hidden="true"></span><span class="btn-label">' + label + '</span></' + tag + '>'; };

  function rows(q) {
    // Un prix reste à confirmer : pas de total trompeur, tout se précise sur WhatsApp.
    if (RB.data.viaWa && !q.lines.every(function (l) { return l.price; })) return '';
    return '<dl><dt>' + T.subtotal + '</dt><dd>' + money(q.subtotal) + '</dd>' +
      (q.discount ? '<dt>' + T.discount + ' (' + esc(q.promo) + ')</dt><dd>−' + money(q.discount) + '</dd>' : '') +
      '<dt>' + T.delivery + '</dt><dd>' + (q.shipping === null ? T.fee_tbd : q.shipping ? money(q.shipping) : T.free) + '</dd>' +
      '<dt class="tot">' + (q.shipping === null ? T.total_ex : T.total) + '</dt><dd class="tot">' + money(q.total) + '</dd></dl>';
  }
  function quote(extra) {
    var me = ++seq;
    return RB.api('/api/cart', Object.assign({ items: RB.read() }, extra)).then(function (q) {
      if (me !== seq) return null;
      if (q.missing.length) { RB.write(RB.read().filter(function (l) { return q.missing.indexOf(l.id) < 0; })); RB.toast(T.e_gone); }
      return q;
    });
  }
  function empty(el) { el.innerHTML = '<div><p class="empty">' + T.cart_empty + '</p>' + btn(T.shop, { to: RB.data.urls.shop }) + '</div>'; el.removeAttribute('aria-busy'); }

  // ---------- Page panier ----------
  if (page === 'cart') {
    var box = $('#cart');
    var draw = function (focus) {
      if (!RB.read().length) { ++seq; return empty(box); }
      quote().then(function (q) {
        if (!q) return;
        if (!q.lines.length) return empty(box);
        var over = q.lines.some(function (l) { return l.qty > l.stock; });
        box.innerHTML = '<ul class="lines">' + q.lines.map(function (l) {
          var url = RB.data.urls.product + l.slug;
          return '<li class="line" data-id="' + l.id + '">' + (l.image ? '<img src="' + esc(l.image) + '-480.webp" width="90" height="112" alt="">' : '<span class="no-photo"></span>') +
            '<h2><a href="' + url + '">' + esc(l.name) + '</a></h2><span class="line-total' + (l.price ? '' : ' is-wa') + '">' + (l.price ? money(l.total) : T.price_wa) + '</span><span class="card-size"><bdi>' + esc(l.size) + '</bdi></span>' +
            '<div class="qty"><button type="button" data-q="-1" aria-label="' + T.less + '">' + icon('minus') + '</button><input type="number" inputmode="numeric" min="1" max="99" value="' + l.qty + '" aria-label="' + esc(l.name) + '"><button type="button" data-q="1" aria-label="' + T.more + '">' + icon('plus') + '</button></div>' +
            '<button class="text-btn" type="button" data-del>' + T.remove + '</button>' + (l.qty > l.stock ? '<p class="err">' + (l.stock > 0 ? 'Max. ' + l.stock : '0') + '</p>' : '') + '</li>';
        }).join('') + '</ul><aside class="sum">' + rows(q) + (RB.data.viaWa ? '<p>' + T.cart_wa + '</p>' : over ? '' : btn(T.checkout, { to: RB.data.urls.checkout })) + btn(T.order_wa, { to: RB.waUrl(RB.waText(q)), cls: RB.data.viaWa ? '' : 'btn-line', attrs: 'target="_blank" rel="noopener"' }) + '</aside>';
        box.removeAttribute('aria-busy');
        if (focus) { var f = $(focus, box); if (f) f.focus(); }
      }).catch(function (e) { box.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
    };
    box.addEventListener('click', function (e) {
      var li = e.target.closest('.line'); if (!li) return; var id = Number(li.dataset.id);
      var b = e.target.closest('[data-q]');
      if (b) { var n = Number($('input', li).value) + Number(b.dataset.q); if (n < 1) return; $('input', li).value = n; RB.setQty(id, Math.min(99, n)); draw('[data-id="' + id + '"] [data-q="' + b.dataset.q + '"]'); }
      if (e.target.closest('[data-del]')) { RB.setQty(id, 0); draw('.line .text-btn'); }
    });
    box.addEventListener('change', function (e) { var li = e.target.closest('.line'); if (li) { RB.setQty(Number(li.dataset.id), Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1))); draw(); } });
    draw();
  }

  // ---------- Page commande ----------
  if (page === 'checkout') {
    var form = $('#order'), sum = $('#sum'), msg = $('.form-msg', form), send = $('[type=submit]', form);
    var key = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random();
    var refresh = function () {
      if (!RB.read().length) { ++seq; form.hidden = true; return empty(sum); }
      var had = document.activeElement && document.activeElement.id === 'promo';
      quote({ zone: form.zone.value, promo: promo }).then(function (q) {
        if (!q) return;
        if (!q.lines.length) { form.hidden = true; return empty(sum); }
        sum.innerHTML = '<h2>' + RB.data.recap + '</h2><ul class="mini">' + q.lines.map(function (l) { return '<li><span>' + l.qty + ' × ' + esc(l.name) + '</span><span>' + money(l.total) + '</span></li>'; }).join('') + '</ul>' +
          '<form class="promo" novalidate><div class="field"><label for="promo">' + RB.data.promoLabel + '</label><input id="promo" autocapitalize="characters" autocomplete="off" dir="ltr" maxlength="40" value="' + esc(promo) + '"></div>' + btn(RB.data.apply, { cls: 'btn-line' }).replace('type="button"', 'type="submit"') + '</form>' +
          (q.promoError ? '<p class="err">' + esc(q.promoError) + '</p>' : q.promo ? '<p>' + T.promo_ok + '</p>' : '') + rows(q);
        sum.removeAttribute('aria-busy');
        if (had) $('#promo').focus();
      }).catch(function (e) { sum.innerHTML = '<p class="err">' + esc(e.message) + '</p>'; });
    };
    sum.addEventListener('submit', function (e) { e.preventDefault(); promo = $('#promo').value.trim().toUpperCase(); try { sessionStorage.setItem('rb_promo', promo); } catch (x) { /* rien */ } refresh(); });
    form.addEventListener('change', function (e) {
      if (e.target.name === 'payment') $('#apps').hidden = form.payment.value !== 'mobile';
      if (e.target.name === 'zone') refresh();
    });
    form.addEventListener('input', function (e) { var f = e.target.closest('.is-bad'); if (f) f.classList.remove('is-bad'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      $$('.is-bad', form).forEach(function (x) { x.classList.remove('is-bad'); });
      msg.className = 'form-msg'; msg.textContent = '';
      var label = $('.btn-label', send), old = label.textContent;
      send.disabled = true; label.textContent = T.sending;
      var d = Object.fromEntries(new FormData(form));
      RB.api('/api/orders', Object.assign(d, { items: RB.read(), promo: promo, key: key })).then(function (o) {
        RB.write([]); try { sessionStorage.removeItem('rb_promo'); } catch (x) { /* rien */ }
        location.replace(RB.data.urls.checkout + '/merci/' + o.token);
      }, function (er) {
        send.disabled = false; label.textContent = old;
        msg.className = 'form-msg is-bad'; msg.textContent = er.message;
        var f = er.field && $('[data-field="' + er.field + '"]', form);
        if (f) { f.classList.add('is-bad'); var i = $('input,select,textarea', f); if (i) i.focus(); } else refresh();
      });
    });
    addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
    refresh();
  }
})();
