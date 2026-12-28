/* Boutique : filtres, tri et recherche instantanés, reflétés dans l'adresse de la page. */
(function () {
  'use strict';
  var $ = RB.$, $$ = RB.$$, T = RB.T;
  var grid = $('#shop-grid'), form = $('#filters'), chips = $$('.chips a');
  var cards = $$('.card', grid);
  var max = $('#f-max'), out = $('output', form);
  var cat = ($('.chips [aria-current]') || { dataset: { cat: '' } }).dataset.cat;
  // Recherche sans accents ni casse ; en arabe, les variantes de l'alif et la chadda sont ignorées.
  var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[’‘]/g, "'"); };
  cards.forEach(function (c) { c._t = norm(c.dataset.text); });

  function apply(first) {
    var words = norm(form.q.value).split(/\s+/).filter(Boolean), type = form.type.value, top = Number(max.value), tri = form.tri.value;
    var shown = cards.filter(function (c) {
      var ok = (!cat || c.dataset.cat === cat) && (!type || c.dataset.needs.split(' ').indexOf(type) >= 0) && Number(c.dataset.price) <= top && words.every(function (w) { return c._t.indexOf(w) >= 0; });
      c.hidden = !ok; return ok;
    });
    var by = { prix: function (a, b) { return (a.dataset.price - 0 || 1e9) - (b.dataset.price - 0 || 1e9); }, '-prix': function (a, b) { return b.dataset.price - a.dataset.price; }, nom: function (a, b) { return a.dataset.name.localeCompare(b.dataset.name, RB.data.lang); } }[tri] || function (a, b) { return a.dataset.sort - b.dataset.sort; };
    cards.slice().sort(by).forEach(function (c) { grid.appendChild(c); });
    out.textContent = RB.money(top);
    $('#shop-count').textContent = shown.length + ' ' + (shown.length > 1 ? T.count_many : T.count_one);
    $('#shop-empty').hidden = shown.length > 0;
    $('#shop-reset').hidden = !(cat || words.length || type || tri || top < Number(max.max));
    if (first) {
      grid.classList.remove('is-new');
      if (window.gsap) { var calm = matchMedia('(prefers-reduced-motion: reduce)').matches; gsap.fromTo(shown, { opacity: 0, y: calm ? 0 : 28 }, { opacity: 1, y: 0, duration: 0.8, stagger: calm ? 0 : 0.08, ease: 'power2.out', clearProps: 'all' }); }
      return;
    }
    var q = new URLSearchParams();
    if (form.q.value.trim()) q.set('q', form.q.value.trim());
    if (type) q.set('type', type);
    if (tri) q.set('tri', tri);
    if (top < Number(max.max)) q.set('max', top);
    history.replaceState(null, '', RB.data.urls.shop + (cat ? '/' + cat : '') + (q.toString() ? '?' + q : ''));
    if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo(shown, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.03, ease: 'power2.out', overwrite: true, clearProps: 'all' });
  }
  function pick(slug) {
    cat = slug;
    chips.forEach(function (a) { if (a.dataset.cat === slug) { a.setAttribute('aria-current', 'true'); $('#shop-title').textContent = a.dataset.title; $('#shop-text').textContent = a.dataset.desc; document.title = a.dataset.title + ' · Rahmabio'; } else a.removeAttribute('aria-current'); });
  }
  chips.forEach(function (a) { a.addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); pick(a.dataset.cat); apply(); }); });
  var wait;
  form.addEventListener('input', function (e) { if (e.target === max) out.textContent = RB.money(Number(max.value)); clearTimeout(wait); wait = setTimeout(apply, 140); });
  form.addEventListener('submit', function (e) { e.preventDefault(); apply(); });
  $('#shop-reset').addEventListener('click', function () { form.q.value = ''; form.type.value = ''; form.tri.value = ''; max.value = max.max; pick(''); apply(); });
  apply(true);
  if (location.hash === '#recherche') form.q.focus();
})();
