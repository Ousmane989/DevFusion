/* Animations Rahmabio — GSAP + ScrollTrigger. Uniquement « transform » et « opacity ». */
(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return; // le script de tête rend alors tout visible
  window.rbAnim = true;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true }); // la barre d'adresse mobile ne fait pas sauter la page
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var rtl = root.dir === 'rtl' ? -1 : 1;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Ouverture (CSS) : le moindre geste l'écourte.
  var intro = root.classList.contains('with-intro');
  if (intro) {
    var skip = function () { root.classList.add('intro-skip'); };
    ['pointerdown', 'wheel', 'touchmove', 'keydown'].forEach(function (e) { addEventListener(e, skip, { once: true, passive: true }); });
  }

  // 2. Grande image : titre mot par mot, feuilles qui flottent et profondeur au défilement.
  var hero = $('.hero');
  if (hero) {
    var wait = intro ? Math.max(0, 1.45 - performance.now() / 1000) : 0.05;
    var tl = gsap.timeline({ delay: wait, defaults: { ease: 'power2.out' } });
    tl.fromTo('.hero .w', { opacity: 0, y: calm ? 0 : 22 }, { opacity: 1, y: 0, duration: 0.8, stagger: calm ? 0 : 0.11 })
      .fromTo(['.hero-lead', '.hero-cta'], { opacity: 0, y: calm ? 0 : 16 }, { opacity: 1, y: 0, duration: 0.7, stagger: calm ? 0 : 0.12 }, calm ? 0 : '-=0.55');
    if (!calm) {
      var floating = [];
      $$('.fl').forEach(function (f, i) {
        var d = Number(f.dataset.depth);
        var inner = f.firstElementChild;
        var a = parseFloat(f.style.getPropertyValue('--a')) * rtl;
        gsap.set(inner, { rotation: a });
        floating.push(gsap.to(inner, { rotation: a + (i % 2 ? 11 : -11), x: (i % 2 ? 9 : -9), y: 12 + d * 10, duration: 4.5 + i * 0.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
        gsap.to(f, { y: -40 - d * 260, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } });
      });
      gsap.fromTo('.hero-mask img', { yPercent: 0 }, { yPercent: -9, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      // Hors de l'écran, les feuilles s'arrêtent : pas de batterie gaspillée.
      ScrollTrigger.create({ trigger: hero, start: 'top bottom', end: 'bottom top', onToggle: function (s) { floating.forEach(function (t) { t.paused(!s.isActive); }); } });
    }
  }

  // 3. Les sections montent en fondu, les cartes arrivent l'une après l'autre.
  function reveal(targets, stagger) {
    ScrollTrigger.batch(targets, {
      start: 'top 90%', once: true,
      onEnter: function (els) { gsap.fromTo(els, { opacity: 0, y: calm ? 0 : 28 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out', stagger: calm ? 0 : stagger, clearProps: 'transform', overwrite: true }); },
    });
  }
  if ($('[data-reveal]')) reveal('[data-reveal]', 0.12);
  if ($('[data-stagger]')) reveal('[data-stagger] > *', 0.1);

  // 4. Le flacon : ses ingrédients viennent se placer au fil du défilement.
  var scene = $('.scene');
  if (scene && !calm) {
    scene.classList.add('pin-on');
    var stage = $('.stage', scene);
    var caps = $$('.cap', scene);
    var st = gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: scene, start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true } });
    st.fromTo('.bottle', { scale: 0.9 }, { scale: 1, duration: 3.6, ease: 'none' }, 0);
    gsap.set(caps.slice(1), { opacity: 0 });
    [1, 2, 3].forEach(function (n) {
      var at = (n - 1) * 1.1;
      $$('.ing[data-step="' + n + '"]', scene).forEach(function (el, i) {
        var a = Number(el.dataset.a) * rtl;
        // Point de départ : dans le prolongement du centre du flacon vers l'ingrédient.
        var fx = function (axis) { return function () { var v = axis === 'x' ? el.offsetLeft - stage.offsetWidth / 2 : el.offsetTop - stage.offsetHeight / 2; return v * 1.15; }; };
        st.fromTo(el, { x: fx('x'), y: n === 2 ? function () { return -stage.offsetHeight * 0.55; } : fx('y'), rotation: a + (n === 2 ? 0 : (i % 2 ? 80 : -80)), scale: 0.55, opacity: 0 },
          { x: 0, y: 0, rotation: a, scale: 1, opacity: 1, duration: 0.85, ease: n === 2 ? 'power1.out' : 'power2.out' }, at + i * 0.05);
      });
      if (n > 1) {
        st.to(caps[n - 2], { opacity: 0, y: -14, duration: 0.18 }, at - 0.08);
        st.fromTo(caps[n - 1], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.28 }, at + 0.08);
      }
    });
    st.fromTo('.scene-end', { opacity: 0 }, { opacity: 1, duration: 0.3 }, 3.15).to({}, { duration: 0.25 });
  } else if (scene) {
    gsap.fromTo($$('.ing', scene), { opacity: 0 }, { opacity: 1, duration: 0.6, scrollTrigger: { trigger: scene, start: 'top 60%' } });
  }

  // 9. Commande confirmée : les feuilles s'ouvrent autour du message.
  var bloom = $('.bloom');
  if (bloom) {
    var petals = $$('.bl', bloom);
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .fromTo($('.dot', bloom), { scale: calm ? 1 : 0, opacity: calm ? 0 : 1, transformOrigin: '50% 50%' }, { scale: 1, opacity: 1, duration: 0.4 })
      .fromTo(petals, calm ? { opacity: 0 } : { scale: 0, opacity: 0, rotation: function (i) { return i % 2 ? -26 : 26; }, svgOrigin: '130 203.9' }, { scale: 1, opacity: 1, rotation: 0, duration: 0.9, stagger: calm ? 0 : 0.14 }, 0.15)
      .fromTo($$('[data-thanks]'), { opacity: 0, y: calm ? 0 : 14 }, { opacity: 1, y: 0, duration: 0.7, stagger: calm ? 0 : 0.1 }, calm ? 0.1 : 0.55);
  }

  // 6. Ajout au panier : une feuille s'envole du bouton jusqu'au panier.
  window.rbFly = function (from) {
    var cart = $('.cart-link');
    if (!cart) return;
    if (calm) { gsap.fromTo(cart, { opacity: 0.35 }, { opacity: 1, duration: 0.3 }); return; }
    var a = from.getBoundingClientRect(); var b = cart.getBoundingClientRect();
    var el = document.createElement('span');
    el.className = 'fly'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg viewBox="0 0 60 140"><path fill="#5A8A3C" d="M30 138C2 108-2 48 30 2c32 46 28 106 0 136Z"/><path d="M30 134V26" stroke="#fff" stroke-opacity=".4" stroke-width="2.4"/></svg>';
    document.body.appendChild(el);
    var x0 = a.left + a.width / 2 - 13; var y0 = a.top - 12; var x1 = b.left + b.width / 2 - 13; var y1 = b.top - 12;
    var side = x1 > x0 ? 1 : -1;
    gsap.set(el, { x: x0, y: y0, rotation: 0, scale: 0.4, opacity: 0 });
    gsap.timeline({ onComplete: function () { el.remove(); } })
      .to(el, { scale: 1, opacity: 1, duration: 0.18, ease: 'power2.out' }, 0)
      .to(el, { x: x1, duration: 0.8, ease: 'sine.in' }, 0)
      .to(el, { y: y1, duration: 0.8, ease: 'sine.out' }, 0)
      .to(el, { rotation: side * 220, duration: 0.8, ease: 'sine.inOut' }, 0)
      .to(el, { scale: 0.35, opacity: 0, duration: 0.18 }, 0.68)
      .fromTo(cart, { scale: 1 }, { scale: 1.16, duration: 0.14, ease: 'power2.out' }, 0.74)
      .to(cart, { scale: 1, duration: 0.35, ease: 'back.out(3)', clearProps: 'transform' }, 0.88);
  };

  // Les images et polices peuvent modifier la hauteur de la page.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
})();
