/* Espace administrateur Rahmabio. Interface en français, pensée pour le téléphone. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app'); const logo = $('#logo').innerHTML;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0MRU';
  const date = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let me = null; let tt;
  // Formulaires modifiés mais pas encore enregistrés.
  const dirty = new Set(); let here = null;
  const wa = () => me.salesMode === 'whatsapp';
  const reveal = (i) => { for (let d = i.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; };
  const fold = (id, title, body, open) => `<details class="fold" id="s-${id}"${open ? ' open' : ''}><summary><h2>${title}</h2></summary><div class="fold-in">${body}</div></details>`;

  async function api(method, url, body) {
    let r;
    try { r = await fetch('/api/admin' + url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); } catch (_) { throw new Error('Connexion interrompue. Vérifiez votre réseau.'); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && url !== '/login') { me = null; login(); throw new Error('Votre session a expiré. Reconnectez-vous.'); }
    if (!r.ok) throw Object.assign(new Error(d.error || 'Une erreur est survenue.'), { field: d.field });
    return d;
  }
  function toast(m, bad) { const el = $('.toast'); el.textContent = m; el.classList.toggle('is-bad', !!bad); el.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('is-on'), 3200); }
  const act = async (fn, ok) => { try { await fn(); if (ok) toast(ok); return true; } catch (e) { toast(e.message, true); return false; } };

  // ---------- Champs ----------
  const f = (label, name, v, { type = 'text', help = '', attrs = '', dir = '' } = {}) => `<label class="f"><span>${label}</span><input name="${name}" type="${type}" value="${esc(v)}" ${dir ? `dir="${dir}"` : ''} ${attrs}>${help ? `<small>${help}</small>` : ''}</label>`;
  const area = (label, name, v, { help = '', dir = '' } = {}) => `<label class="f"><span>${label}</span><textarea name="${name}" ${dir ? `dir="${dir}"` : ''}>${esc(v)}</textarea>${help ? `<small>${help}</small>` : ''}</label>`;
  const sel = (label, name, v, opts) => `<label class="f"><span>${label}</span><select name="${name}">${opts.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const chk = (label, name, v, value = '1') => `<label class="c"><input type="checkbox" name="${name}" value="${esc(value)}"${v ? ' checked' : ''}> ${label}</label>`;
  const saveBar = (back, del) => `<p class="msg" role="alert"></p><div class="save"><button class="btn">Enregistrer</button><a class="btn line" href="#${back}">Retour</a>${del ? '<button class="link bad" type="button" data-del>Supprimer</button>' : ''}</div>`;
  const values = (form) => { const o = Object.fromEntries(new FormData(form)); form.querySelectorAll('input[type=checkbox]').forEach((c) => { if (!c.dataset.multi) o[c.name] = c.checked; }); return o; };

  function onSave(form, run, back) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const b = $('button.btn', form); const msg = $('.msg', form); b.disabled = true; msg.textContent = '';
      try { await run(values(form)); dirty.delete(form); toast('Enregistré.'); if (back) location.hash = back; } catch (er) { msg.textContent = er.message; const i = er.field && form.elements[er.field]; if (i && i.focus) { reveal(i); i.focus(); } }
      b.disabled = false;
    });
  }
  function onDelete(form, url, what, back) { const b = $('[data-del]', form); if (b) b.onclick = async () => { if (confirm(`Supprimer ${what} ? Cette action est définitive.`) && await act(() => api('DELETE', url), 'Supprimé.')) { dirty.delete(form); location.hash = back; } }; }

  // ---------- Connexion ----------
  function login() {
    app.innerHTML = `<div class="login"><form>${logo}<h1>Espace administrateur</h1>${f('E-mail', 'email', '', { type: 'email', attrs: 'autocomplete="username" required' })}${f('Mot de passe', 'password', '', { type: 'password', attrs: 'autocomplete="current-password" required' })}<label class="c"><input type="checkbox" id="see"> Afficher le mot de passe</label><p class="msg" role="alert"></p><button class="btn">Se connecter</button></form></div>`;
    $('#see').onchange = (e) => { $('[name=password]').type = e.target.checked ? 'text' : 'password'; };
    $('form').addEventListener('submit', async (e) => { e.preventDefault(); const b = $('button'); b.disabled = true; try { await api('POST', '/login', values(e.target)); await start(); } catch (er) { $('.msg').textContent = er.message; b.disabled = false; } });
  }

  // ---------- Cadre ----------
  const ic = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const TABS = [
    ['accueil', 'Accueil', '<path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'],
    ['produits', 'Produits', '<path d="M9 3h6v4l2 3v10a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V10l2-3zM9 7h6M7 13h10"/>'],
    ['commandes', 'Commandes', '<path d="M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1"/>'],
    ['messages', 'Messages', '<path d="M4 5h16v12H9l-5 4z"/>'],
    ['promotions', 'Promotions', '<path d="M4 4h8l8 8-8 8-8-8zM8 8h.01"/>'],
    ['tiktok', 'Vidéos TikTok', '<path d="M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM10.5 9v6l4.5-3z"/>'],
    ['avis', 'Avis clients', '<path d="m12 4 2.5 5.2 5.5.8-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.5-.8z"/>'],
    ['reglages', 'Réglages', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'],
  ];
  function frame() {
    const link = ([k, l, d]) => `<a href="#${k}" data-tab="${k}">${ic(d)}<span>${l}</span></a>`;
    app.innerHTML = `<header class="bar"><a href="#accueil" aria-label="Accueil de l’administration">${logo}</a><a class="btn line" href="/" target="_blank" rel="noopener">Voir le site</a></header>
    <nav class="nav" aria-label="Rubriques"><div class="nav-main">${TABS.slice(0, 4).map(link).join('')}<button type="button" id="more" aria-expanded="false" aria-controls="rest">${ic('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>')}<span>Plus</span></button></div><div class="nav-rest" id="rest">${TABS.slice(4).map(link).join('')}<button type="button" id="out">${ic('<path d="M11 4H4v16h7M15 8l4 4-4 4M19 12H9"/>')}<span>Déconnexion</span></button></div></nav><main id="main" tabindex="-1"></main>`;
    $('#more').onclick = () => more(!$('.nav').classList.contains('is-open'));
    $('#out').onclick = async () => { if (dirty.size && !confirm('Des modifications ne sont pas enregistrées. Vous déconnecter quand même ?')) return; dirty.clear(); await act(() => api('POST', '/logout')); me = null; login(); };
  }
  const more = (on) => { const n = $('.nav'); if (!n) return; n.classList.toggle('is-open', on); $('#more').setAttribute('aria-expanded', on); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') more(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.nav')) more(false); });
  app.addEventListener('input', (e) => { const form = e.target.closest('form.edit'); if (form) dirty.add(form); });
  // Un champ refusé dans une partie repliée doit être visible.
  app.addEventListener('invalid', (e) => reveal(e.target), true);
  addEventListener('beforeunload', (e) => { if (dirty.size) e.preventDefault(); });
  const badge = (tab, n) => { const a = $(`[data-tab=${tab}]`); if (!a) return; $('b', a)?.remove(); if (n) a.insertAdjacentHTML('beforeend', `<b>${n}</b>`); };
  let turn = 0;
  async function route() {
    if (!me) return;
    more(false);
    if (dirty.size && here !== null && location.hash !== here && !confirm('Des modifications ne sont pas enregistrées. Quitter cette page quand même ?')) { history.replaceState(null, '', here || '#accueil'); return; }
    dirty.clear(); here = location.hash;
    const [tab, id] = (location.hash.slice(1) || 'accueil').split('/'); const main = $('#main'); const view = VIEWS[tab] || VIEWS.accueil; const mine = ++turn;
    document.querySelectorAll('.nav a').forEach((a) => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#more').classList.toggle('is-on', !!$('.nav-rest [aria-current]'));
    const box = document.createElement('div');
    try { await view(box, id); } catch (e) { box.innerHTML = `<p class="msg">${esc(e.message)}</p>`; }
    if (mine !== turn || !me) return;
    main.replaceChildren(box); scrollTo(0, 0);
    const target = tab === 'reglages' && id && document.getElementById('s-' + id); if (target) target.scrollIntoView();
  }

  const VIEWS = {
    async accueil(el) {
      const o = await api('GET', '/overview'); badge('commandes', o.newOrders); badge('messages', o.unread);
      const fact = (tab, n, l) => `<a href="#${tab}"><strong>${n}</strong>${l}</a>`;
      const shop = o.salesMode === 'whatsapp' && !o.newOrders;
      el.innerHTML = `<div class="head"><h1>Bonjour</h1></div>
      <div class="facts">${shop ? fact('produits/en-vente', o.products, 'produits en vente') + fact('produits/sans-prix', o.noPrice, 'sans prix affiché') + fact('produits/masques', o.hidden, 'produits masqués') + fact('messages', o.unread, 'messages non lus')
        : fact('commandes', o.newOrders, 'commandes à confirmer') + fact('commandes', o.toCheck, 'paiements à vérifier') + fact('commandes', o.monthOrders, 'commandes ce mois-ci') + fact('commandes', money(o.monthTotal), 'ce mois-ci')}</div>
      <section class="sec"><h2>Que voulez-vous faire ?</h2><div class="quick"><a href="#produits/nouveau">Ajouter un produit</a><a href="#produits/en-vente">Changer un prix</a><a href="#avis/nouveau">Ajouter un avis client</a><a href="#tiktok">Ajouter une vidéo TikTok</a><a href="#promotions/nouveau">Créer un code promo</a><a href="#reglages/bandeau">Écrire une annonce</a></div></section>
      ${o.todo.length ? `<section class="sec todo"><h2>À compléter</h2><p>${o.done} points sur ${o.checks} sont en ordre.</p><progress max="${o.checks}" value="${o.done}" aria-label="Avancement"></progress><ul>${o.todo.map((t) => `<li><a href="#${t.tab}"><span>${esc(t.label)}</span>${ic('<path d="m9 5 7 7-7 7"/>')}</a></li>`).join('')}</ul></section>` : ''}
      ${o.low.length ? `<section class="sec todo"><h2>Stock bas</h2><ul>${o.low.map((p) => `<li><a href="#produits/${p.id}"><span>${esc(p.name_fr)}</span><b>${p.stock} en stock</b></a></li>`).join('')}</ul></section>` : ''}`;
    },

    async commandes(el, filter) {
      const list = await api('GET', '/orders' + (filter ? '?status=' + encodeURIComponent(filter) : ''));
      const st = Object.entries(me.orderStatus); const ps = Object.entries(me.paymentStatus);
      el.innerHTML = `<div class="head"><h1>Commandes</h1>${list.length ? '<a class="btn line" href="/api/admin/orders.csv" download>Exporter</a>' : ''}</div>
      ${wa() ? '<p class="note">Vos ventes passent par WhatsApp : les commandes de vos clients arrivent dans votre application WhatsApp, pas sur cette page.</p>' : ''}
      <label class="f"${list.length || filter ? '' : ' hidden'} style="max-width:16rem"><span>Afficher</span><select id="flt"><option value="">Toutes</option>${st.map(([k, l]) => `<option value="${k}"${k === filter ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="sec">${list.map((o) => `<details class="order" data-id="${o.id}"><summary><strong>${esc(o.ref)} · ${esc(o.name)}</strong><span class="r"><strong>${money(o.total)}</strong></span><p>${date(o.created_at)} · ${esc(o.zone_label)}</p><span class="r"><span class="pill${o.status === 'nouvelle' ? ' warn' : o.status === 'annulee' ? ' off' : ''}">${me.orderStatus[o.status]}</span></span></summary>
        <div class="in"><div><h3>Articles</h3><ul>${o.items.map((l) => `<li><span>${l.qty} × ${esc(l.name_fr)} (${esc(l.size)})</span><span>${money(l.price * l.qty)}</span></li>`).join('')}${o.discount ? `<li><span>Remise ${esc(o.promo_code)}</span><span>−${money(o.discount)}</span></li>` : ''}<li><span>Livraison</span><span>${o.shipping === null ? 'à fixer' : money(o.shipping)}</span></li><li class="tot"><span>Total</span><span>${money(o.total)}</span></li></ul>
          <h3 style="margin-top:1rem">Client</h3><p><a href="tel:+${esc(o.phone)}">+${esc(o.phone)}</a> · <a href="https://wa.me/${esc(o.phone)}?text=${encodeURIComponent(o.lang === 'ar' ? `السلام عليكم ${o.name}، معكم Rahmabio بخصوص طلبكم ${o.ref}.` : `Bonjour ${o.name}, ici Rahmabio au sujet de votre commande ${o.ref}.`)}" target="_blank" rel="noopener">WhatsApp</a>${o.lang === 'ar' ? ' · commande passée en arabe' : ''}</p><p>${esc(o.address)}</p>${o.note ? `<p>« ${esc(o.note)} »</p>` : ''}
          <p style="margin-top:.6rem">${o.payment === 'cod' ? 'Paiement à la livraison' : `Paiement mobile : ${esc(o.provider)}${o.payment_ref ? `, référence <strong>${esc(o.payment_ref)}</strong>` : ', référence non reçue'}`}</p></div>
          <form class="ctl">${sel('Statut', 'status', o.status, st)}${sel('Paiement', 'payment_status', o.payment_status, ps)}${f('Frais de livraison (MRU)', 'shipping', o.shipping ?? '', { type: 'number', attrs: 'min="0" inputmode="numeric"', help: 'Laissez vide tant qu’ils ne sont pas fixés.' })}${area('Note interne', 'admin_note', o.admin_note)}<p class="msg" role="alert"></p><button class="btn">Enregistrer</button><small>Annuler une commande remet ses articles en stock.</small></form></div></details>`).join('') || (wa() && !filter ? '' : '<p>Aucune commande pour le moment.</p>')}</div>`;
      $('#flt', el).onchange = (e) => { location.hash = 'commandes' + (e.target.value ? '/' + e.target.value : ''); };
      el.querySelectorAll('.order form').forEach((form) => onSave(form, async (v) => { await api('PATCH', '/orders/' + form.closest('.order').dataset.id, v); await route(); }));
    },

    async produits(el, id) {
      const FILTERS = { 'en-vente': ['En vente', (p) => p.active], masques: ['Masqués', (p) => !p.active], 'sans-prix': ['Sans prix', (p) => p.active && !p.price], ingredients: ['Ingrédients à vérifier', (p) => p.active && /\[/.test(p.ingredients)], tous: ['Tous', () => true] };
      if (id && !FILTERS[id]) return editProduct(el, id);
      const list = await api('GET', '/products'); const cur = id || 'en-vente'; const cat = Object.fromEntries(me.categories.map((c) => [c.slug, c.fr]));
      const row = (p) => `<div class="row prod${p.active ? '' : ' is-off'}" data-id="${p.id}"><a class="pic" href="#produits/${p.id}" tabindex="-1" aria-hidden="true">${p.images[0] ? `<img src="${esc(p.images[0])}-480.webp" alt="" loading="lazy">` : '<span class="ph"></span>'}</a><div><a class="name" href="#produits/${p.id}">${esc(p.name_fr)}</a><p>${[p.size, cat[p.category]].filter(Boolean).map(esc).join(' · ')}</p>${p.is_example ? '<span class="pill warn">Exemple</span>' : ''}</div><a class="edit-m" href="#produits/${p.id}" aria-label="Modifier ${esc(p.name_fr)}">Modifier</a>
        <div class="acts"><label class="price"><span class="sr">Prix de ${esc(p.name_fr)}</span><input data-k="price" type="number" min="0" inputmode="numeric" placeholder="Prix" value="${p.price || ''}"><span>MRU</span></label>${wa() ? '' : `<label class="price">Stock <input data-k="stock" type="number" min="0" inputmode="numeric" value="${p.stock}"></label>`}<label class="sw"><input data-k="active" type="checkbox" role="switch"${p.active ? ' checked' : ''}><i></i><span class="on">En vente</span><span class="off" aria-hidden="true">Masqué</span></label><a class="btn line" href="#produits/${p.id}" aria-label="Modifier ${esc(p.name_fr)}">Modifier</a></div></div>`;
      el.innerHTML = `<div class="head"><h1>Produits</h1><a class="btn" href="#produits/nouveau">Ajouter un produit</a></div><p>Changez un prix ou masquez un produit ici : c’est enregistré tout de suite, et visible sur le site en une minute environ.</p>
      <div class="chips" role="group" aria-label="Afficher">${Object.entries(FILTERS).map(([k, [l, t]]) => `<a href="#produits/${k}"${k === cur ? ' aria-current="true"' : ''}>${l} <b>${list.filter(t).length}</b></a>`).join('')}</div>
      <label class="f find"><span class="sr">Rechercher un produit</span><input type="search" id="q" placeholder="Rechercher un produit" autocomplete="off"></label><div class="rows">${list.filter(FILTERS[cur][1]).map(row).join('')}</div><p class="none" hidden>Aucun produit ici.</p>`;
      const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const find = () => { const q = plain($('#q', el).value.trim()); let n = 0; el.querySelectorAll('.row').forEach((r) => { r.hidden = !plain($('.name', r).textContent + ' ' + $('p', r).textContent).includes(q); if (!r.hidden) n += 1; }); $('.none', el).hidden = n > 0; };
      $('#q', el).oninput = find; find();
      el.addEventListener('change', async (e) => {
        const r = e.target.closest('.row'); const k = e.target.dataset.k; if (!r || !k) return;
        const p = list.find((x) => String(x.id) === r.dataset.id); const i = e.target; const v = k === 'active' ? i.checked : i.value; i.disabled = true;
        const ok = await act(() => api('PATCH', `/products/${p.id}${k === 'stock' ? '/stock' : ''}`, { [k]: v }), k === 'active' ? (v ? 'Remis en vente.' : 'Masqué du site.') : k === 'price' ? (Number(v) ? 'Prix enregistré.' : 'Prix retiré.') : 'Stock mis à jour.');
        i.disabled = false;
        if (ok) { p[k] = k === 'active' ? (v ? 1 : 0) : Math.max(0, Math.round(Number(v) || 0)); r.classList.toggle('is-off', !p.active); Object.values(FILTERS).forEach(([, t], n) => { el.querySelectorAll('.chips b')[n].textContent = list.filter(t).length; }); }
        if (k === 'active') i.checked = !!p.active; else i.value = p[k] || (k === 'stock' ? 0 : '');
      });
    },

    async promotions(el, id) {
      const kinds = [['percent', 'Pourcentage'], ['fixed', 'Montant fixe (MRU)'], ['shipping', 'Livraison offerte']]; const list = await api('GET', '/promos');
      if (id) {
        const p = list.find((x) => String(x.id) === id) || { code: '', kind: 'percent', value: '', min_total: '', starts_on: '', ends_on: '', max_uses: '', active: 1 };
        el.innerHTML = `<h1>${p.id ? esc(p.code) : 'Nouvelle promotion'}</h1><form class="edit sec"><div class="g2">${f('Code', 'code', p.code, { attrs: 'required autocapitalize="characters" autocomplete="off"', help: 'Ce que le client saisit, par exemple DOUCEUR10.' })}${sel('Type', 'kind', p.kind, kinds)}${f('Valeur', 'value', p.value, { type: 'number', attrs: 'min="0"', help: 'En % ou en MRU. Sans effet pour une livraison offerte.' })}${f('Achat minimum (MRU)', 'min_total', p.min_total || '', { type: 'number', attrs: 'min="0"' })}${f('Début', 'starts_on', p.starts_on, { type: 'date' })}${f('Fin', 'ends_on', p.ends_on, { type: 'date' })}${f('Nombre d’utilisations', 'max_uses', p.max_uses || '', { type: 'number', attrs: 'min="0"', help: 'Vide : sans limite.' })}</div>${chk('Active', 'active', p.active)}${saveBar('promotions', p.id)}</form>`;
        const form = $('form', el); onSave(form, (v) => api(p.id ? 'PUT' : 'POST', '/promos' + (p.id ? '/' + p.id : ''), v), 'promotions'); onDelete(form, '/promos/' + p.id, 'cette promotion', 'promotions'); return;
      }
      el.innerHTML = `<div class="head"><h1>Promotions</h1><a class="btn" href="#promotions/nouveau">Créer un code</a></div><p>Pour baisser le prix d’un seul produit, renseignez plutôt son « prix barré » dans sa fiche.</p><div class="rows sec">${list.map((p) => `<div class="row plain"><div><strong>${esc(p.code)}</strong> ${p.active ? '' : '<span class="pill off">Inactive</span>'}<p>${p.kind === 'percent' ? p.value + ' %' : p.kind === 'fixed' ? money(p.value) : 'Livraison offerte'}${p.min_total ? ` dès ${money(p.min_total)}` : ''} · utilisée ${p.uses} fois${p.max_uses ? ` sur ${p.max_uses}` : ''}${p.ends_on ? ` · jusqu’au ${p.ends_on.split('-').reverse().join('/')}` : ''}</p></div><div class="acts"><a class="btn line" href="#promotions/${p.id}">Modifier</a></div></div>`).join('') || '<p style="padding:1rem 0">Aucune promotion.</p>'}</div>`;
    },

    async tiktok(el) {
      const list = await api('GET', '/videos');
      el.innerHTML = `<div class="head"><h1>Vidéos TikTok</h1><button class="btn" type="button" id="add">Ajouter une vidéo</button></div><p>Sur TikTok, ouvrez la vidéo, touchez Partager puis Copier le lien, et collez-le ici. L’accueil affiche les 6 premières ; prévoyez-en au moins 4.</p><div class="sec">${list.map((v, i) => `<form class="setrow" data-id="${v.id}"><div class="g2">${f(`Vidéo ${i + 1} ${v.video_id ? '' : '(emplacement vide)'}`, 'url', v.url, { type: 'url', attrs: 'placeholder="https://www.tiktok.com/@rahmabiocosmetique1/video/…"' })}<div class="g3">${f('Titre français', 'title_fr', v.title_fr)}${f('Titre arabe', 'title_ar', v.title_ar, { dir: 'rtl' })}${f('Ordre', 'sort', v.sort, { type: 'number', attrs: 'min="0"' })}</div></div>${chk('Visible', 'active', v.active)}<p class="msg" role="alert"></p><div class="acts"><button class="btn">Enregistrer</button> <button class="link bad" type="button" data-del>Supprimer</button></div></form>`).join('')}</div>`;
      $('#add', el).onclick = async () => { if (await act(() => api('POST', '/videos', { url: '', sort: Math.max(0, ...list.map((v) => v.sort)) + 1, active: true }))) route(); };
      el.querySelectorAll('form').forEach((form) => { onSave(form, async (v) => { await api('PUT', '/videos/' + form.dataset.id, v); await route(); }); $('[data-del]', form).onclick = async () => { if (confirm('Supprimer cette vidéo du site ?') && await act(() => api('DELETE', '/videos/' + form.dataset.id), 'Supprimé.')) route(); }; });
    },

    async avis(el, id) {
      const list = await api('GET', '/reviews');
      if (id) {
        const r = list.find((x) => String(x.id) === id) || { name: '', city: '', text_fr: '', text_ar: '', active: 1 };
        el.innerHTML = `<h1>${r.id ? 'Modifier l’avis' : 'Nouvel avis'}</h1><form class="edit sec"><div class="g2">${f('Prénom', 'name', r.name, { attrs: 'required' })}${f('Ville', 'city', r.city)}${area('Texte français', 'text_fr', r.text_fr)}${area('Texte arabe', 'text_ar', r.text_ar, { dir: 'rtl' })}</div>${chk('Visible sur le site', 'active', r.active)}${saveBar('avis', r.id)}</form>`;
        const form = $('form', el); onSave(form, (v) => api(r.id ? 'PUT' : 'POST', '/reviews' + (r.id ? '/' + r.id : ''), v), 'avis'); onDelete(form, '/reviews/' + r.id, 'cet avis', 'avis'); return;
      }
      el.innerHTML = `<div class="head"><h1>Avis clients</h1><a class="btn" href="#avis/nouveau">Ajouter un avis</a></div><p>Publiez uniquement de vrais témoignages, avec l’accord de la personne. Évitez ceux qui parlent de guérison ou de maladie.</p><div class="rows sec">${list.map((r) => `<div class="row plain"><div><strong>${esc(r.name)}</strong> ${r.active ? '' : '<span class="pill off">Masqué</span>'}<p>${esc((r.text_fr || r.text_ar).slice(0, 140))}</p></div><div class="acts"><a class="btn line" href="#avis/${r.id}">Modifier</a></div></div>`).join('') || '<p style="padding:1rem 0">Aucun avis publié pour le moment.</p>'}</div>`;
    },

    async messages(el) {
      const d = await api('GET', '/messages'); badge('messages', d.messages.filter((m) => !m.is_read).length);
      el.innerHTML = `<div class="head"><h1>Messages</h1>${d.subscribers ? `<a class="btn line" href="/api/admin/subscribers.csv" download>Exporter les ${d.subscribers} inscrits à la lettre</a>` : ''}</div><div class="rows">${d.messages.map((m) => `<div class="row plain" data-id="${m.id}"><div><strong>${esc(m.name || 'Sans nom')}</strong> ${m.is_read ? '' : '<span class="pill warn">Nouveau</span>'}<p>${esc(m.contact)} · ${date(m.created_at)}</p><div style="white-space:pre-wrap;margin-top:.4rem">${esc(m.body)}</div></div><div class="acts"><button class="link" data-read="${m.is_read ? 0 : 1}">${m.is_read ? 'Marquer non lu' : 'Marquer lu'}</button><button class="link bad" data-rm>Supprimer</button></div></div>`).join('') || '<p style="padding:1rem 0">Aucun message.</p>'}</div>`;
      el.onclick = async (e) => { const r = e.target.closest('.row'); if (!r) return; if (e.target.dataset.read !== undefined) { await act(() => api('PATCH', '/messages/' + r.dataset.id, { is_read: e.target.dataset.read })); route(); } else if (e.target.dataset.rm !== undefined && confirm('Supprimer ce message ?')) { await act(() => api('DELETE', '/messages/' + r.dataset.id), 'Supprimé.'); route(); } };
    },

    async reglages(el, part) {
      const s = await api('GET', '/settings');
      const zone = (z) => `<div class="setrow zone" data-id="${esc(z.id)}"><div class="g2">${f('Zone (français)', 'z_fr', z.fr)}${f('Zone (arabe)', 'z_ar', z.ar, { dir: 'rtl' })}</div><div class="g3">${f('Frais (MRU)', 'z_fee', z.fee ?? '', { type: 'number', attrs: 'min="0"', help: 'Vide : à confirmer. 0 : offerts.' })}${f('Délai (français)', 'z_dfr', z.delay_fr)}${f('Délai (arabe)', 'z_dar', z.delay_ar, { dir: 'rtl' })}</div><div><button class="link bad" type="button" data-rmrow>Retirer cette zone</button></div></div>`;
      const prov = (p) => `<div class="setrow prov"><div class="g2">${f('Application', 'p_name', p.name)}${f('Numéro à créditer', 'p_num', p.number, { attrs: 'inputmode="tel"' })}</div><div class="acts">${chk('Proposée aux clients', 'p_on', p.active)}<button class="link bad" type="button" data-rmrow>Retirer</button></div></div>`;
      el.innerHTML = `<h1>Réglages</h1><p style="margin-top:.4rem">Touchez une partie pour l’ouvrir.</p><form class="edit sec" id="set">
      ${fold('coordonnees', 'Coordonnées', `<div class="g2">${f('Numéro WhatsApp', 'whatsapp', s.whatsapp, { attrs: 'inputmode="tel"', help: '8 chiffres, ou avec l’indicatif du pays.' })}${f('Téléphone affiché', 'phone', s.phone, { attrs: 'inputmode="tel"' })}${f('E-mail', 'email', s.email, { type: 'email' })}${f('Page TikTok', 'tiktok_page', s.tiktok_page, { type: 'url' })}${f('Adresse (français)', 'address_fr', s.address_fr)}${f('Adresse (arabe)', 'address_ar', s.address_ar, { dir: 'rtl' })}${f('Horaires (français)', 'hours_fr', s.hours_fr)}${f('Horaires (arabe)', 'hours_ar', s.hours_ar, { dir: 'rtl' })}</div>`, part === 'coordonnees')}
      ${fold('ventes', 'Ventes', `${chk('Toutes les ventes se font par WhatsApp', 'sales_wa', s.sales_mode === 'whatsapp')}<p>Coché : le panier s’envoie sur WhatsApp, même pour un produit sans prix, et le stock n’est pas suivi. Pour retirer un produit épuisé, masquez-le dans sa fiche. Décoché : la commande et le paiement se font sur le site.</p>`, part === 'ventes')}
      ${fold('bandeau', 'Bandeau d’annonce', `<div class="g2">${f('Français', 'announcement_fr', s.announcement_fr, { help: 'Affiché en haut du site. Vide : pas de bandeau.' })}${f('Arabe', 'announcement_ar', s.announcement_ar, { dir: 'rtl' })}</div>`, part === 'bandeau')}
      ${fold('livraison', 'Livraison et retours', `<div id="zones">${s.zones.map(zone).join('')}</div><div><button class="btn line" type="button" data-addzone>Ajouter une zone</button></div><div class="g2">${f('Livraison offerte dès (MRU)', 'free_shipping_from', s.free_shipping_from || '', { type: 'number', attrs: 'min="0"', help: 'Vide : jamais.' })}${f('Délai de retour (jours)', 'returns_days', s.returns_days, { type: 'number', attrs: 'min="0"' })}</div>`, part === 'livraison')}
      ${fold('paiement', 'Paiement mobile', `<p>Le numéro s’affiche au client après sa commande. Il vous envoie ensuite la référence, que vous vérifiez dans Commandes.</p><div id="provs">${s.providers.map(prov).join('')}</div><div><button class="btn line" type="button" data-addprov>Ajouter une application</button></div>`, part === 'paiement')}
      ${fold('histoire', 'Notre histoire', `<div class="g2">${area('Français', 'story_fr', s.story_fr)}${area('Arabe', 'story_ar', s.story_ar, { dir: 'rtl' })}</div>`, part === 'histoire')}
      ${fold('mentions', 'Mentions légales', `<div class="g2">${f('Nom ou raison sociale', 'legal_name', s.legal_name)}${f('Registre du commerce', 'legal_id', s.legal_id)}${f('Responsable de la publication', 'legal_manager', s.legal_manager)}${f('Hébergeur', 'legal_host', s.legal_host)}</div>`, part === 'mentions')}
      <p class="msg" role="alert"></p><div class="save"><button class="btn">Enregistrer</button></div></form>
      <form class="edit sec" id="pass">${fold('motdepasse', 'Mot de passe', `<div class="g2">${f('Mot de passe actuel', 'current', '', { type: 'password', attrs: 'autocomplete="current-password" required' })}${f('Nouveau mot de passe', 'next', '', { type: 'password', attrs: 'autocomplete="new-password" minlength="10" required', help: '10 caractères au moins.' })}</div><p class="msg" role="alert"></p><div><button class="btn line">Changer le mot de passe</button></div>`, part === 'motdepasse')}</form>`;
      el.addEventListener('click', (e) => { if (e.target.dataset.rmrow !== undefined) { e.target.closest('.setrow').remove(); dirty.add($('#set', el)); } if (e.target.dataset.addzone !== undefined) $('#zones', el).insertAdjacentHTML('beforeend', zone({ id: '', fr: '', ar: '', fee: null, delay_fr: '', delay_ar: '' })); if (e.target.dataset.addprov !== undefined) $('#provs', el).insertAdjacentHTML('beforeend', prov({ name: '', number: '', active: true })); });
      const g = (r, n) => $(`[name=${n}]`, r).value;
      onSave($('#set', el), async (v) => { v.sales_mode = $('[name=sales_wa]', el).checked ? 'whatsapp' : 'site'; delete v.sales_wa; for (const k of Object.keys(v)) if (/^[zp]_/.test(k)) delete v[k]; v.zones = [...el.querySelectorAll('.zone')].map((r) => ({ id: r.dataset.id, fr: g(r, 'z_fr'), ar: g(r, 'z_ar'), fee: g(r, 'z_fee'), delay_fr: g(r, 'z_dfr'), delay_ar: g(r, 'z_dar') })); v.providers = [...el.querySelectorAll('.prov')].map((r) => ({ name: g(r, 'p_name'), number: g(r, 'p_num'), active: $('[name=p_on]', r).checked })); const r = await api('PUT', '/settings', v); me.salesMode = r.sales_mode; });
      onSave($('#pass', el), async (v) => { await api('POST', '/password', v); $('#pass', el).reset(); });
    },
  };

  // ---------- Fiche produit ----------
  // Recadrage 4:5 et deux tailles, directement dans le navigateur.
  async function shrink(file) {
    const im = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Photo illisible. Essayez un fichier JPG ou PNG.'); });
    const make = (w) => { const h = w * 1.25; const c = document.createElement('canvas'); c.width = w; c.height = h; const k = Math.max(w / im.width, h / im.height); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); const webp = c.toDataURL('image/webp', 0.8); return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.82); };
    return { small: make(480), large: make(1000) };
  }
  async function editProduct(el, id) {
    const list = await api('GET', '/products');
    const p = list.find((x) => String(x.id) === id) || { category: 'visage', images: [], needs: [], active: 1, stock: 0, price: '', sort: list.length };
    let images = [...p.images]; const two = (l, k, type, o = {}) => type(`${l} (français)`, k + '_fr', p[k + '_fr'] || '', o) + type(`${l} (arabe)`, k + '_ar', p[k + '_ar'] || '', { ...o, help: '', dir: 'rtl' });
    el.innerHTML = `<div class="head"><h1>${p.id ? esc(p.name_fr) : 'Nouveau produit'}</h1>${p.id && p.active ? `<a href="/produit/${esc(p.slug)}" target="_blank" rel="noopener">Voir la fiche</a>` : ''}</div><form class="edit">
    ${fold('photos', 'Photos', `<ul class="photos"></ul><small>La première est la photo principale, la deuxième apparaît au survol. Recadrage automatique en 4:5.</small>`, true)}
    ${fold('essentiel', 'L’essentiel', `<div class="g2">${two('Nom', 'name', f)}${two('Phrase d’accroche', 'short', f)}</div>
    <div class="g3">${f('Prix (MRU)', 'price', p.price || '', { type: 'number', attrs: 'min="0" inputmode="numeric"', help: wa() ? 'Vide : le site affiche « Prix sur WhatsApp ».' : 'Vide : le site affiche « Prix à confirmer ».' })}${f('Prix barré (MRU)', 'compare_price', p.compare_price || '', { type: 'number', attrs: 'min="0" inputmode="numeric"', help: 'Ancien prix, en cas de promotion.' })}${wa() ? `<input type="hidden" name="stock" value="${p.stock}">` : f('Stock', 'stock', p.stock, { type: 'number', attrs: 'min="0" inputmode="numeric"' })}${f('Contenance', 'size', p.size || '', { attrs: 'placeholder="200 ml"' })}${sel('Rayon', 'category', p.category, me.categories.map((c) => [c.slug, c.fr]))}</div>
    <div class="checks">${chk('En vente', 'active', p.active)}${chk('Mis en avant sur l’accueil', 'featured', p.featured)}</div>`, true)}
    ${fold('description', 'Bienfaits et utilisation', `<div class="g2">${two('Bienfaits', 'benefits', area, { help: 'Un par ligne. Restez sur le confort et la beauté, sans promesse médicale.' })}${two('Conseils d’utilisation', 'usage', area, { help: 'Une étape par ligne.' })}</div>
    <fieldset><legend>Convient à</legend><div class="checks">${me.needs.map((n) => `<label class="c"><input type="checkbox" data-multi="1" name="needs" value="${n.slug}"${p.needs.includes(n.slug) ? ' checked' : ''}> ${esc(n.fr)}</label>`).join('')}</div></fieldset>`)}
    ${fold('ingredients', 'Ingrédients et précautions', `${area('Liste complète des ingrédients (INCI)', 'ingredients', p.ingredients || '', { help: 'Recopiez l’étiquette. Ajoutez * après chaque ingrédient bio.' })}<div class="g2">${two('Précautions', 'caution', area, { help: 'Une par ligne.' })}</div>`, /\[/.test(p.ingredients || ''))}
    ${fold('options', 'Autres options', `<div class="g2">${f('Ordre d’affichage', 'sort', p.sort, { type: 'number', attrs: 'min="0"', help: 'Le plus petit nombre s’affiche en premier.' })}${f('Vidéo TikTok (facultatif)', 'tiktok_url', p.tiktok_url || '', { type: 'url' })}${two('Certification', 'cert', f, { help: 'Seulement si vous avez le justificatif.' })}</div>
    ${chk('Produit d’exemple', 'is_example', p.is_example)}<small>Décochez quand la fiche est réelle : le badge disparaît et les moteurs de recherche peuvent la trouver.</small>`)}
    ${saveBar('produits', p.id)}</form>`;
    const form = $('form', el); const ul = $('.photos', el);
    const draw = () => { ul.innerHTML = images.map((s, i) => `<li><img src="${esc(s)}-480.webp" alt="Photo ${i + 1}">${i ? `<button class="link" type="button" data-first="${i}">En premier</button><br>` : ''}<button class="link bad" type="button" data-out="${i}">Retirer</button></li>`).join('') + (images.length < 8 ? '<li><label class="add">Ajouter une photo<input type="file" accept="image/*" multiple></label></li>' : ''); };
    draw();
    ul.onclick = (e) => { const d = e.target.dataset; if (d.out) images.splice(+d.out, 1); else if (d.first) images.unshift(images.splice(+d.first, 1)[0]); else return; dirty.add(form); draw(); };
    ul.onchange = async (e) => { const files = [...e.target.files]; const lab = $('.add', ul); lab.firstChild.textContent = 'Envoi…'; for (const file of files.slice(0, 8 - images.length)) await act(async () => { images.push((await api('POST', '/media', await shrink(file))).base); }); draw(); };
    onSave(form, (v) => { v.needs = new FormData(form).getAll('needs'); v.images = images; if (p.id) v.slug = p.slug; return api(p.id ? 'PUT' : 'POST', '/products' + (p.id ? '/' + p.id : ''), v); }, 'produits');
    onDelete(form, '/products/' + p.id, 'ce produit', 'produits');
  }

  async function start() { me = await api('GET', '/me'); frame(); api('GET', '/overview').then((o) => { badge('commandes', o.newOrders); badge('messages', o.unread); }).catch(() => {}); await route(); }
  addEventListener('hashchange', route);
  fetch('/api/admin/me').then((r) => (r.ok ? start() : login()), login);
})();
