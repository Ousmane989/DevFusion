/* Karat Logistique — traduction du site (français, arabe, anglais).
   Chargé dans <head> sur toutes les pages, juste après theme.js.
   Le site est écrit en français ; dans une autre langue, chaque texte affiché
   (y compris ceux ajoutés ensuite par les scripts et les messages du serveur)
   est remplacé à la volée grâce au dictionnaire /livreur/i18n/<langue>.json.
   Les nombres sont gérés à part : « il y a 5 min » est cherché sous la forme
   « il y a {0} min ». Les textes absents du dictionnaire restent en français.
   L'arabe s'affiche de droite à gauche (dir="rtl"). */
(function () {
  'use strict';
  var KEY = 'lv-lang';
  var LANGS = { fr: 'FR', ar: 'عربي', en: 'EN' };
  var root = document.documentElement;
  var lang = 'fr';
  try { lang = localStorage.getItem(KEY) || ''; } catch (_) { lang = ''; }
  var q = /[?&]lang=(fr|ar|en)\b/.exec(location.search);
  if (q) { lang = q[1]; try { localStorage.setItem(KEY, lang); } catch (_) { /* privé */ } }
  if (!LANGS[lang]) lang = 'fr';
  root.setAttribute('lang', lang);
  root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

  var dict = null;
  var NUM = /\d(?:[\d\u202f\u00a0 .,]*\d)?/g;
  var LETTER = /[A-Za-zÀ-ÿ]/;
  var done = typeof WeakMap === 'function' ? new WeakMap() : null;
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, NOSCRIPT: 1 };
  var MONTHS = null;

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  // Traduction d'un texte : exact, puis avec les nombres remplacés par {0}, {1}…
  function tr(text) {
    if (!dict || !text || !LETTER.test(text)) return null;
    var k = norm(text);
    var t = dict[k];
    if (t != null) return t;
    var nums = [];
    var tpl = k.replace(NUM, function (m) { nums.push(m); return '{' + (nums.length - 1) + '}'; });
    if (nums.length) {
      t = dict[tpl];
      if (t != null) return t.replace(/\{(\d+)\}/g, function (_, i) { return nums[+i] != null ? nums[+i] : ''; });
    }
    // Dates (« 23 déc. 2026 ») : noms de mois et de jours.
    if (MONTHS) {
      var hit = false;
      var out = k.replace(MONTHS.re, function (m) { hit = true; return MONTHS.map[m.toLowerCase()] || m; });
      if (hit && !LETTER.test(out.replace(MONTHS.re, ''))) return out;
      if (hit) { t = dict[out]; if (t != null) return t; }
    }
    // Phrase terminée par « : » ou un signe : on traduit le cœur.
    var m = /^(.*?)(\s*[:·…!?.]+)$/.exec(k);
    if (m && m[1]) { var c = tr(m[1]); if (c != null) return c + m[2]; }
    // « Libellé : valeur », « Bonsoir, Nom », « Texte · suite » : on traduit chaque morceau connu.
    var parts = k.split(/(\s+[:·—→]\s+|,\s+|\s+·\s*)/);
    if (parts.length > 1) {
      var any = false;
      var res = parts.map(function (p, i) {
        if (i % 2) return dict[p.trim()] != null ? ' ' + dict[p.trim()] + ' ' : p;
        var x = p && dict[p];
        if (x != null) { any = true; return x; }
        var y = p ? trNum(p) : null;
        if (y != null) { any = true; return y; }
        return p;
      }).join('');
      if (any) return res;
    }
    return null;
  }

  function trNum(p) {
    var nn = [];
    var tp = p.replace(NUM, function (mm) { nn.push(mm); return '{' + (nn.length - 1) + '}'; });
    var t = dict[tp];
    return t == null ? null : t.replace(/\{(\d+)\}/g, function (_, i) { return nn[+i] != null ? nn[+i] : ''; });
  }

  function doText(n) {
    var v = n.nodeValue;
    if (done && done.get(n) === v) return;
    var t = tr(v);
    if (t != null) {
      var lead = /^\s*/.exec(v)[0];
      var tail = /\s*$/.exec(v)[0];
      var nv = lead + t + tail;
      if (nv !== v) n.nodeValue = nv;
      if (done) done.set(n, nv);
    } else if (done) done.set(n, v);
  }
  function doEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (a) { var t = tr(a); if (t != null && t !== a) el.setAttribute(ATTRS[i], t); }
    }
    if (el.tagName === 'INPUT' && /^(submit|button)$/i.test(el.type) && el.value) {
      var tv = tr(el.value); if (tv != null) el.value = tv;
    }
  }
  function skipped(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP[e.tagName] || e.getAttribute('translate') === 'no' || (e.classList && e.classList.contains('notranslate'))) return true;
    }
    return false;
  }
  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) { if (node.parentNode && !skipped(node.parentNode)) doText(node); return; }
    if (node.nodeType !== 1 || skipped(node)) return;
    doEl(node);
    var w = document.createTreeWalker(node, 5, { acceptNode: function (x) {
      if (x.nodeType === 1 && (SKIP[x.tagName] || x.getAttribute('translate') === 'no' || x.classList.contains('notranslate'))) return 2; // ignore tout le sous-arbre
      return 1;
    } });
    var n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) doText(n); else doEl(n);
    }
  }

  function start() {
    if (document.title) { var tt = tr(document.title); if (tt) document.title = tt; }
    var md = document.querySelector('meta[name="description"]');
    if (md) { var td = tr(md.getAttribute('content') || ''); if (td) md.setAttribute('content', td); }
    walk(document.body);
    root.classList.remove('i18n-wait');
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (r.type === 'childList') { for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]); }
        else if (r.type === 'characterData') { if (r.target.parentNode && !skipped(r.target.parentNode)) doText(r.target); }
        else if (r.type === 'attributes') doEl(r.target);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['value']) });
  }

  // Boîtes de dialogue du navigateur (confirmations, saisies).
  ['alert', 'confirm', 'prompt'].forEach(function (f) {
    var orig = window[f];
    window[f] = function (msg) {
      var a = Array.prototype.slice.call(arguments);
      if (typeof msg === 'string') {
        a[0] = msg.split('\n').map(function (l) { var t = tr(l); return t == null ? l : t; }).join('\n');
      }
      return orig.apply(window, a);
    };
  });

  if (lang !== 'fr') {
    root.classList.add('i18n-wait');
    setTimeout(function () { root.classList.remove('i18n-wait'); }, 2500);
    var ready = new Promise(function (res) {
      if (document.readyState !== 'loading') res(); else document.addEventListener('DOMContentLoaded', res);
    });
    fetch('/livreur/i18n/' + lang + '.json?v=20261224d').then(function (r) { return r.json(); }).then(function (d) {
      dict = d;
      var mm = d['@months'];
      if (mm) {
        var keys = Object.keys(mm).sort(function (a, b) { return b.length - a.length; })
          .map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
        MONTHS = { map: mm, re: new RegExp('(?:^|(?<=[\\s\\d]))(' + keys.join('|') + ')(?=$|[\\s,\\d])', 'gi') };
      }
      return ready;
    }).then(start).catch(function () { root.classList.remove('i18n-wait'); });
  }

  // Sélecteur de langue (FR · عربي · EN), placé par lv.js dans les en-têtes.
  window.LVI18N = {
    lang: lang,
    t: function (s) { var t = tr(s); return t == null ? s : t; },
    button: function () {
      return '<div class="lang-switch notranslate" role="group" aria-label="' + ({ fr: 'Langue', ar: 'اللغة', en: 'Language' })[lang] + '">' + Object.keys(LANGS).map(function (l) {
        return '<button type="button" data-lang="' + l + '"' + (l === lang ? ' class="on" aria-pressed="true"' : '') + (l === 'ar' ? ' lang="ar"' : '') + '>' + LANGS[l] + '</button>';
      }).join('') + '</div>';
    },
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-lang]');
    if (!b) return;
    try { localStorage.setItem(KEY, b.getAttribute('data-lang')); } catch (_) { /* privé */ }
    location.reload();
  });
})();
