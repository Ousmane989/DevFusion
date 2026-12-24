/* Espace agence : centre d'appel, dispatch, commandes, comptes, stock, caisse, reversements, tarifs. */
(async function () {
  'use strict';
  const { api, esc, money, badge, date, toast, modal, closeModal, phoneFmt } = LV;
  const SECTIONS = [
    { id: 'dashboard', label: 'Tableau de bord', icon: 'chart' },
    { id: 'appel', label: 'Centre d\'appel', icon: 'headset' },
    { id: 'dispatch', label: 'Dispatch', icon: 'route' },
    { id: 'commandes', label: 'Commandes', icon: 'list' },
    { id: 'livreurs', label: 'Livreurs', icon: 'bike' },
    { id: 'carte', label: 'Carte des livreurs', icon: 'pin' },
    { id: 'partenaires', label: 'Partenaires', icon: 'store' },
    { id: 'boutiques', label: 'Boutiques Karat', icon: 'store' },
    { id: 'stock', label: 'Stock', icon: 'warehouse' },
    { id: 'caisse', label: 'Caisse', icon: 'cash' },
    { id: 'reversements', label: 'Reversements', icon: 'shield' },
    { id: 'bilan', label: 'Bilan du jour', icon: 'chart' },
    { id: 'tarifs', label: 'Zones & délais', icon: 'tag' },
    { id: 'messages', label: 'Messages', icon: 'chat' },
    { id: 'equipe', label: 'Équipe', icon: 'users' },
  ];
  const shell = await LV.appShell('agence', 'Espace agence', SECTIONS, (id) => VIEWS[id]());
  if (!shell) return;
  // Bandeau du centre de contrôle : salutation et horloge en direct.
  (function opsHero() {
    const h = new Date().getHours();
    const first = String(shell.user.name || '').split(' ')[0];
    document.getElementById('a-hello').textContent = (h < 18 ? 'Bonjour' : 'Bonsoir') + (first ? ', ' + first : '');
    const clock = document.getElementById('a-clock');
    const day = document.getElementById('a-date');
    const tick = () => {
      const now = new Date();
      clock.textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      day.textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    };
    tick(); setInterval(tick, 20000);
  })();
  const info = await LV.info();
  const perItem = Number(info.fee_per_item) || 0;
  let couriers = [];
  let partners = [];
  let callTab = 'nouvelle';

  async function loadPeople() {
    const [c, p] = await Promise.all([api('/agency/users?role=coursier'), api('/agency/users?role=partenaire')]);
    couriers = c.data.users || [];
    partners = p.data.users || [];
  }
  await loadPeople();

  const kpi = (label, value, sub, accent, go) =>
    '<div class="kpi' + (accent ? ' accent' : '') + '"' + (go ? ' data-goto="' + go + '" style="cursor:pointer"' : '') + '><span>' + label + '</span><strong>' + value + '</strong><small>' + (sub || '') + '</small></div>';
  const courierOptions = (sel) => '<option value="">— Choisir un livreur —</option>' +
    couriers.filter((c) => c.status === 'active').map((c) => '<option value="' + c.id + '"' + (String(sel) === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + (c.vehicle ? ' (' + esc(c.vehicle) + ')' : '') + '</option>').join('');
  const partnerOptions = (sel, empty) => '<option value="">' + (empty || '— Client direct (sans partenaire) —') + '</option>' +
    partners.filter((p) => p.status === 'active').map((p) => '<option value="' + p.id + '"' + (String(sel) === String(p.id) ? ' selected' : '') + '>' + esc(p.business_name || p.name) + '</option>').join('');
  const statusOptions = (sel) => Object.entries(info.statuses).map(([k, l]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(l) + '</option>').join('');

  function miniOrders(rows) {
    if (!rows.length) return '<div class="empty">Rien en attente 👍</div>';
    return '<table><tbody>' + rows.slice(0, 8).map((o) => '<tr class="clickable" data-order="' + o.id + '"><td class="code">' + esc(o.code) + '</td><td>' + esc(o.recipient_name) +
      '<span class="cell-sub">' + esc(o.zone_name) + '</span></td><td class="num">' + money(o.collected) + '</td></tr>').join('') + '</tbody></table>';
  }

  function ordersTable(rows) {
    if (!rows.length) return '<div class="empty">Aucune commande.</div>';
    return '<table><thead><tr><th>Code</th><th>Expéditeur</th><th>Destinataire</th><th>Zone</th><th>Livreur</th><th>Statut</th><th class="num">Encaisser</th><th class="num">Frais</th><th>Date</th></tr></thead><tbody>' +
      rows.map((o) => '<tr class="clickable" data-order="' + o.id + '"><td class="code">' + esc(o.code) + '</td><td>' + esc(o.partner_name || o.sender_name || '—') +
        '<span class="cell-sub">' + (o.source === 'public' ? 'Client web' : o.source === 'agence' ? 'Saisie agence' : 'Partenaire') + '</span></td><td>' + esc(o.recipient_name) +
        '<span class="cell-sub">' + esc(phoneFmt(o.recipient_phone)) + '</span></td><td>' + esc(o.zone_name) + '</td><td>' + esc(o.courier_name || '—') + '</td><td>' + badge(o.status, o.status_label) +
        '</td><td class="num">' + money(o.collected) + '</td><td class="num">' + money(o.fee) + '</td><td class="muted">' + date(o.created_at, true) + '</td></tr>').join('') + '</tbody></table>';
  }

  // --------- Fiche commande (détail + édition) ---------
  async function openOrder(id) {
    const r = await api('/agency/orders/' + id);
    if (!r.ok) return toast(r.data.error, true);
    const o = r.data.order;
    const body = modal('Commande ' + o.code,
      '<p style="margin-bottom:14px">' + badge(o.status, o.status_label) + ' <span class="muted" style="margin-left:8px">' + date(o.created_at, true) + '</span></p>' +
      '<form id="a-edit"><div class="form-msg"></div>' +
      '<div class="row"><div class="field"><label>Livreur</label><select name="courier_id">' + courierOptions(o.courier_id) + '</select></div>' +
      '<div class="field"><label>Statut</label><select name="status">' + statusOptions(o.status) + '</select></div></div>' +
      '<div class="field"><label>Commentaire (ajouté à l\'historique)</label><input name="status_note" placeholder="Ex. client confirmé pour 15 h" /></div>' +
      '<div class="fieldset-title">Destinataire</div>' +
      '<div class="row"><div class="field"><label>Nom</label><input name="recipient_name" value="' + esc(o.recipient_name) + '" /></div>' +
      '<div class="field"><label>Téléphone</label><input name="recipient_phone" value="' + esc(o.recipient_phone) + '" /></div></div>' +
      '<div class="row"><div class="field"><label>Zone</label><select name="zone_id">' + LV.zoneOptions(info.zones, o.zone_id) + '</select></div>' +
      '<div class="field"><label>Date prévue</label><input type="date" name="scheduled_for" value="' + esc(o.scheduled_for) + '" /></div></div>' +
      '<div class="field"><label>Adresse</label><input name="address" value="' + esc(o.address) + '" /></div>' +
      '<div class="fieldset-title">Montants</div>' +
      '<div class="row"><div class="field"><label>Nombre de produits</label><input type="number" min="1" name="items_count" value="' + o.items_count + '" /><small>' + money(perItem) + ' par produit</small></div>' +
      '<div class="field"><label>Prix articles</label><input type="number" min="0" name="cod_amount" value="' + o.cod_amount + '" /></div></div>' +
      '<div class="row"><div class="field"><label>Frais livraison</label><input type="number" min="0" name="fee" value="' + o.fee + '" /></div>' +
      '<div class="field"><label>Frais payés par</label><select name="fee_payer"><option value="destinataire"' + (o.fee_payer === 'destinataire' ? ' selected' : '') + '>Destinataire</option><option value="partenaire"' + (o.fee_payer === 'partenaire' ? ' selected' : '') + '>Expéditeur</option></select></div></div>' +
      '<div class="field"><label>Note interne</label><input name="note" value="' + esc(o.note) + '" /></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" type="submit">Enregistrer</button>' +
      '<a class="btn btn-ghost" href="tel:+' + esc(o.recipient_phone) + '">Appeler</a><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/' + esc(o.recipient_phone) + '">WhatsApp</a>' +
      '<a class="btn btn-ghost" target="_blank" href="/livreur/suivi?code=' + encodeURIComponent(o.code) + '">Page de suivi</a></div></form>' +
      '<dl class="kv" style="margin-top:22px"><dt>Expéditeur</dt><dd>' + esc(o.partner_name || o.sender_name || '—') + (o.sender_phone ? ' · ' + esc(phoneFmt(o.sender_phone)) : '') + '</dd>' +
      '<dt>Enlèvement</dt><dd>' + esc(o.pickup_address || '—') + (o.pickup_lat != null ? ' · <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + o.pickup_lat + ',' + o.pickup_lng + '">carte</a>' : '') + '</dd>' +
      (o.distance_km ? '<dt>Course en ville</dt><dd>' + String(o.distance_km).replace('.', ',') + ' km' + (o.drop_lat != null ? ' · <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + o.drop_lat + ',' + o.drop_lng + '">arrivée sur la carte</a>' : '') + '</dd>' : '') + '<dt>Colis</dt><dd>' + esc(o.description || '—') + (o.stock_id ? ' (stock × ' + o.stock_qty + ')' : '') + '</dd>' +
      '<dt>Le livreur encaisse</dt><dd><b>' + money(o.collected) + '</b></dd><dt>Net partenaire</dt><dd>' + money(o.net) + '</dd>' +
      (o.received_by ? '<dt>Reçu par</dt><dd>' + esc(o.received_by) + '</dd>' : '') +
      '<dt>Caisse</dt><dd>' + (o.cash_remit_id ? 'Remise à l\'agence ✓' : (o.status === 'livree' ? 'Chez le livreur' : '—')) + '</dd>' +
      '<dt>Reversement</dt><dd>' + (o.payout_id ? 'Reversé ✓' : '—') + '</dd></dl>' +
      '<h3 style="margin:22px 0 4px;font-size:16px">Historique</h3><ul class="timeline">' +
      r.data.events.slice().reverse().map((e, i) => '<li class="' + (i ? '' : 'last') + '"><strong>' + esc(e.label) + '</strong><span>' + date(e.created_at, true) + ' · ' + esc(e.actor) + (e.note ? ' — ' + esc(e.note) : '') + '</span></li>').join('') + '</ul>',
      { wide: true });
    const f = body.querySelector('form');
    f.items_count.addEventListener('input', () => { f.fee.value = perItem * Math.max(1, Math.round(Number(f.items_count.value) || 1)); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = LV.formData(f);
      if (d.status === o.status) delete d.status;
      if (d.status === 'livree' && !o.received_by) d.received_by = prompt('Nom de la personne qui a reçu le colis :') || '';
      const x = await api('/agency/orders/' + o.id, d, 'PUT');
      if (!x.ok) return LV.msg(f.querySelector('.form-msg'), 'error', x.data.error);
      closeModal(); toast('Commande mise à jour'); refresh();
    });
  }

  // --------- Nouvelle commande (saisie agence) ---------
  function newOrder() {
    const body = modal('Nouvelle commande',
      '<form><div class="form-msg"></div>' +
      '<div class="field"><label>Partenaire</label><select name="partner_id">' + partnerOptions() + '</select></div>' +
      '<div class="row" data-direct><div class="field"><label>Nom expéditeur</label><input name="sender_name" /></div><div class="field"><label>Téléphone expéditeur</label><input name="sender_phone" /></div></div>' +
      '<div class="field"><label>Adresse d\'enlèvement</label><input name="pickup_address" /></div>' +
      '<div class="row"><div class="field"><label>Destinataire</label><input name="recipient_name" required /></div><div class="field"><label>Téléphone</label><input name="recipient_phone" required /></div></div>' +
      '<div class="row"><div class="field"><label>Zone</label><select name="zone_id" required>' + LV.zoneOptions(info.zones) + '</select></div>' +
      '<div class="field"><label>Nombre de produits</label><input type="number" min="1" name="items_count" value="1" required /></div></div>' +
      '<div class="field"><label>Adresse de livraison</label><input name="address" required /></div>' +
      '<div class="field"><label>Description du colis</label><input name="description" /></div>' +
      '<div class="row-3"><div class="field"><label>Prix articles</label><input type="number" min="0" name="cod_amount" value="0" /></div>' +
      '<div class="field"><label>Frais (vide = ' + money(perItem) + ' × produits)</label><input type="number" min="0" name="fee" /></div>' +
      '<div class="field"><label>Frais payés par</label><select name="fee_payer"><option value="destinataire">Destinataire</option><option value="partenaire">Expéditeur</option></select></div></div>' +
      '<div class="field"><label>Note</label><input name="note" /></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Créer la commande</button></form>', { wide: true });
    const f = body.querySelector('form');
    f.partner_id.addEventListener('change', () => body.querySelector('[data-direct]').classList.toggle('hidden', !!f.partner_id.value));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await LV.submit(f, '/agency/orders');
      if (!r.ok) return;
      closeModal(); toast('Commande ' + r.data.order.code + ' créée'); refresh();
    });
  }

  // Statistiques de livraisons par livreur (vue Livreurs) + export CSV.
  let cstats = [];
  function exportCstats() {
    const head = ['Livreur', 'Téléphone', 'Aujourd\'hui', '7 derniers jours', 'Ce mois', 'Total livrées', 'Échecs', 'En cours', 'Gains du livreur (mois)', 'Gains du livreur (total)', 'Part agence aujourd\'hui', 'Part agence (mois)', 'Part agence (total)', 'Dernière livraison'];
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [head.map(q).join(';')].concat(cstats.map((c) => [c.name, c.phone, c.today, c.week, c.month, c.total, c.failed, c.active, c.gains_month, c.gains_total, c.agency_today, c.agency_month, c.agency_total, c.last].map(q).join(';')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'livraisons-par-livreur.csv';
    a.click();
  }

  // --------- Comptes ---------
  // Pièce d'identité et contrat du livreur (envoyés à l'inscription).
  const idCache = {};
  function idBtn(u) {
    idCache[u.id] = u;
    const has = (u.docs || []).length;
    return '<button class="btn ' + (has ? 'btn-dark' : 'btn-ghost') + ' btn-sm" data-idcard="' + u.id + '">' + (has ? 'Carte d\'identité' : 'Pas de carte') + '</button>';
  }
  function showId(id) {
    const u = idCache[id];
    if (!u) return;
    const docs = u.docs || [];
    const img = (k, l) => docs.indexOf(k) >= 0 ? '<div><p class="muted" style="margin:0 0 6px">' + l + '</p><a target="_blank" rel="noopener" href="/api/livreur/agency/users/' + u.id + '/doc/' + k + '"><img src="/api/livreur/agency/users/' + u.id + '/doc/' + k + '" alt="' + l + '" /></a></div>' : '';
    modal(u.name, '<div class="id-view">' +
      '<p style="margin:0">' + esc(phoneFmt(u.phone)) + (u.note ? ' · ' + esc(u.note) : '') + (u.vehicle ? ' · ' + esc(u.vehicle) : '') + '</p>' +
      (docs.length ? img('id_front', 'Recto') + img('id_back', 'Verso') : '<div class="empty">Aucune photo de carte d\'identité (compte créé avant cette étape ou par l\'agence).</div>') +
      '<p class="muted" style="margin:0">' + (u.contract_accepted_at ? 'Contrat accepté le ' + date(u.contract_accepted_at, true) + ' (version ' + esc(u.contract_version) + ') · <a target="_blank" rel="noopener" href="/livreur/contrat-livreur">Voir le contrat</a>' : 'Contrat non accepté en ligne.') + '</p></div>');
  }
  function usersTable(rows, role) {
    if (!rows.length) return '<div class="empty">Aucun compte.</div>';
    const extra = role === 'coursier' ? '<th>Véhicule</th><th>Quartier</th>' : role === 'partenaire' ? '<th>Activité</th><th>Reversement</th>' : '';
    return '<table><thead><tr><th>Nom</th><th>Téléphone</th>' + extra + '<th>Statut</th><th>Inscrit le</th><th></th></tr></thead><tbody>' +
      rows.map((u) => '<tr><td>' + esc(role === 'partenaire' ? (u.business_name || u.name) : u.name) + (role === 'partenaire' ? '<span class="cell-sub">' + esc(u.name) + '</span>' : '') + '</td>' +
        '<td><a href="tel:+' + esc(u.phone) + '">' + esc(phoneFmt(u.phone)) + '</a></td>' +
        (role === 'coursier' ? '<td>' + esc(u.vehicle || '—') + '</td><td class="muted">' + esc(u.address || '—') + '</td>' : '') +
        (role === 'partenaire' ? '<td class="muted">' + esc(u.activity || '—') + '</td><td class="muted">' + esc((u.payout_method || '—') + ' ' + (u.payout_number || '')) + '</td>' : '') +
        '<td>' + badge(u.status, LV.USER_STATUS[u.status]) + '</td><td class="muted">' + date(u.created_at) + '</td><td class="num"><div class="row-acts">' +
        (u.status !== 'active' ? '<button class="btn btn-success btn-sm" data-user="' + u.id + '" data-set="active">' + (u.status === 'pending' ? 'Valider' : 'Réactiver') + '</button> ' : '<button class="btn btn-ghost btn-sm" data-user="' + u.id + '" data-set="suspended">Suspendre</button> ') +
        (role === 'coursier' ? idBtn(u) + ' ' : '') +
        '<button class="btn btn-ghost btn-sm" data-user="' + u.id + '" data-pw>Mot de passe</button>' +
        (role === 'partenaire' ? ' <button class="btn btn-ghost btn-sm" data-orders-of="' + u.id + '">Commandes</button>' +
          ' <button class="btn btn-danger btn-sm" data-del-partner="' + u.id + '" data-name="' + esc(u.business_name || u.name) + '">Supprimer</button>' : '') +
        '</div></td></tr>').join('') + '</tbody></table>';
  }

  function newUser(role) {
    const titles = { coursier: 'Ajouter un livreur', partenaire: 'Ajouter un partenaire', agence: 'Ajouter un agent' };
    const body = modal(titles[role],
      '<form><div class="form-msg"></div>' +
      (role === 'partenaire' ? '<div class="field"><label>Nom de l\'activité</label><input name="business_name" required /></div>' : '') +
      '<div class="row"><div class="field"><label>Nom complet</label><input name="name" required /></div><div class="field"><label>Téléphone (identifiant)</label><input name="phone" required /></div></div>' +
      (role === 'coursier' ? '<div class="row"><div class="field"><label>Véhicule</label><select name="vehicle"><option>Moto</option><option>Voiture</option><option>Tricycle</option><option>Camionnette</option></select></div><div class="field"><label>Quartier</label><input name="address" /></div></div>' : '') +
      (role === 'partenaire' ? '<div class="field"><label>Adresse d\'enlèvement</label><input name="address" /></div>' : '') +
      '<div class="field"><label>Mot de passe provisoire</label><input name="password" minlength="6" required /><small>À communiquer à la personne.</small></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Créer le compte</button></form>');
    const f = body.querySelector('form');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await LV.submit(f, '/agency/users', { role });
      if (!r.ok) return;
      closeModal(); toast('Compte créé'); await loadPeople(); refresh();
    });
  }

  // --------- Boutiques Karat ---------
  // Accepter une boutique = la lier à un compte partenaire : ses commandes
  // arrivent alors dans l'espace agence ET dans l'espace de ce partenaire.
  const digits = (v) => { const d = String(v || '').replace(/[^0-9]/g, ''); return d.length === 8 ? '222' + d : d; };
  async function acceptCollab(id) {
    const [c] = await Promise.all([api('/agency/collabs'), loadPeople()]);
    const x = ((c.data && c.data.collabs) || []).find((r) => String(r.id) === String(id));
    if (!x) return toast('Demande introuvable.', true);
    const match = x.partner_id || (partners.find((p) => digits(p.phone) === digits(x.phone)) || {}).id || '';
    const opts = '<option value="">— Choisir —</option>' +
      partners.filter((p) => p.status !== 'suspended').map((p) => '<option value="' + p.id + '"' + (String(match) === String(p.id) ? ' selected' : '') + '>' +
        esc(p.business_name || p.name) + ' · ' + esc(phoneFmt(p.phone)) + (p.status === 'pending' ? ' (en attente)' : '') + '</option>').join('') +
      '<option value="new"' + (match ? '' : ' selected') + '>+ Créer un compte partenaire pour cette boutique</option>';
    const body = modal('Lier « ' + (x.shop_name || 'Boutique') + ' »',
      '<form><div class="form-msg"></div>' +
      '<p class="dim" style="margin-bottom:14px">Les commandes reçues sur cette boutique Karat arriveront dans votre espace agence <b>et</b> dans l\'espace du partenaire choisi.</p>' +
      '<div class="field"><label>Compte partenaire</label><select name="partner_id">' + opts + '</select></div>' +
      '<div data-new-partner>' +
      '<div class="row"><div class="field"><label>Nom de la boutique</label><input name="business_name" value="' + esc(x.shop_name || '') + '" /></div>' +
      '<div class="field"><label>Téléphone (identifiant)</label><input name="phone" type="tel" value="' + esc(x.phone || '') + '" /></div></div>' +
      '<p class="dim" style="font-size:13.5px">Le commerçant choisira lui-même son mot de passe depuis son tableau de bord Karat (rubrique « Agence de livraison ») : l\'agence ne le connaît pas.</p>' +
      '</div>' +
      '<button class="btn btn-primary btn-block" type="submit">' + (x.status === 'accepted' ? 'Enregistrer' : 'Accepter et lier') + '</button></form>');
    const f = body.querySelector('form');
    const toggle = () => body.querySelector('[data-new-partner]').classList.toggle('hidden', f.partner_id.value !== 'new');
    f.partner_id.addEventListener('change', toggle); toggle();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await LV.submit(f, '/agency/collabs/' + x.id + '/accept');
      if (!r.ok) return;
      closeModal(); afterAccept(r.data);
    });
  }

  // Acceptation en un clic : la boutique est reliée au compte partenaire de même
  // numéro, ou un espace est créé dont le commerçant choisit le mot de passe.
  async function quickAccept(id) {
    const r = await api('/agency/collabs/' + id + '/accept', {});
    if (!r.ok) return acceptCollab(id);
    afterAccept(r.data);
  }
  async function afterAccept(d) {
    await loadPeople(); refresh();
    if (!d || !d.created) return toast('Boutique acceptée — ses commandes arrivent chez vous et chez le partenaire.');
    const c = d.created;
    const text = 'Bonjour ' + c.name + ', votre collaboration avec Karat Logistique est acceptée !\n' +
      'Ouvrez votre tableau de bord Karat, rubrique « Agence de livraison », et créez le mot de passe de votre espace partenaire.\n' +
      'Vous vous connecterez ensuite sur ' + location.origin + '/livreur/connexion avec votre téléphone (' + phoneFmt(c.phone) + ') pour suivre vos commandes et votre stock en temps réel.';
    modal('Boutique acceptée ✓',
      '<p class="dim" style="margin-bottom:14px">Un espace partenaire a été créé pour <b>' + esc(c.name) + '</b> (identifiant : ' + esc(phoneFmt(c.phone)) + '). ' +
      'Le commerçant choisit lui-même son mot de passe depuis son tableau de bord Karat : vous n\'avez rien à lui transmettre.</p>' +
      '<a class="btn btn-primary btn-block" target="_blank" rel="noopener" href="https://wa.me/' + esc(c.phone) + '?text=' + encodeURIComponent(text) + '">Le prévenir sur WhatsApp</a>');
  }



  // --------- Carte des livreurs (position en temps réel) ---------
  let fleetMap = null;
  const fleetMarkers = {};
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = '/livreur/vendor/leaflet/leaflet.js';
      sc.onload = resolve; sc.onerror = reject;
      document.head.appendChild(sc);
    });
  }
  function agoText(sec) {
    if (sec == null) return 'jamais localisé';
    if (sec < 60) return 'à l\'instant';
    if (sec < 3600) return 'il y a ' + Math.round(sec / 60) + ' min';
    if (sec < 86400) return 'il y a ' + Math.round(sec / 3600) + ' h';
    return 'il y a ' + Math.round(sec / 86400) + ' j';
  }
  async function loadFleet(fit) {
    await loadLeaflet();
    if (!fleetMap) {
      fleetMap = L.map('a-fleet-map', { zoomControl: true }).setView([info.contact.lat || 18.0865, info.contact.lng || -15.9785], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(fleetMap);
      L.marker([info.contact.lat || 18.0865, info.contact.lng || -15.9785], {
        icon: L.divIcon({ className: '', html: '<div class="fleet-pin on" style="background:var(--brand)"><span>A</span></div>', iconSize: [38, 38], iconAnchor: [19, 38] }),
      }).addTo(fleetMap).bindPopup('<b>Agence Karat Logistique</b>');
      fit = true;
    }
    setTimeout(() => fleetMap.invalidateSize(), 50);
    const r = await api('/agency/couriers/positions');
    const list = (r.data && r.data.couriers) || [];
    const pts = [];
    list.forEach((c) => {
      if (c.lat == null) return;
      const ll = [c.lat, c.lng];
      pts.push(ll);
      const html = '<div class="fleet-pin' + (c.lost ? ' lost' : (c.online ? ' on' : '')) + '"><span>' + (c.lost ? '!' : esc((c.name || '?').trim().charAt(0).toUpperCase())) + '</span></div>';
      const pop = '<b>' + esc(c.name) + '</b><br>' + (c.lost ? '<b style="color:var(--danger)">Position perdue pendant une course</b><br>' : '') + esc(c.vehicle || '') + ' · dernière position ' + agoText(c.ago) + '<br>' + c.active + ' course(s) en cours<br><a href="tel:+' + esc(c.phone) + '">Appeler</a> · <a target="_blank" rel="noopener" href="https://wa.me/' + esc(c.phone) + '">WhatsApp</a>';
      if (fleetMarkers[c.id]) { fleetMarkers[c.id].setLatLng(ll).setIcon(L.divIcon({ className: '', html, iconSize: [38, 38], iconAnchor: [19, 38] })).setPopupContent(pop); }
      else fleetMarkers[c.id] = L.marker(ll, { icon: L.divIcon({ className: '', html, iconSize: [38, 38], iconAnchor: [19, 38] }) }).addTo(fleetMap).bindPopup(pop);
    });
    if (fit && pts.length) fleetMap.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
    const online = list.filter((c) => c.online).length;
    document.getElementById('a-fleet-list').innerHTML = (list.length
      ? '<p class="dim" style="margin:0 0 4px">' + online + ' en service sur ' + list.length + ' livreur(s)</p>' + list.map((c) =>
        '<div class="fleet-item' + (c.lost ? ' lost' : (c.online ? ' on' : '')) + '" data-fleet="' + c.id + '"><span class="st"></span><div><b>' + esc(c.name) + '</b>' +
        '<small>' + (c.status === 'pending' ? 'Inscription à valider · ' : '') + (c.lost ? 'Position perdue en course' : (c.online ? 'En service' : 'Hors ligne')) + ' · ' + agoText(c.ago) + ' · ' + c.active + ' course(s)</small></div>' +
        (c.lost ? '<a class="btn btn-danger btn-sm" style="margin-left:auto" href="tel:+' + esc(c.phone) + '">Appeler</a>' : '') + '</div>').join('')
      : '<div class="empty">Aucun livreur pour le moment.</div>');
  }
  document.getElementById('a-fleet-list').addEventListener('click', (e) => {
    const it = e.target.closest('[data-fleet]');
    const m = it && fleetMarkers[it.dataset.fleet];
    if (m) { fleetMap.setView(m.getLatLng(), 15); m.openPopup(); }
  });

  // Alerte dès qu'un livreur en course ne partage plus sa position (> 3 min).
  let lostKnown = null;
  async function watchLost() {
    const r = await api('/agency/couriers/positions');
    if (!r.ok) return;
    const lost = r.data.couriers.filter((c) => c.lost);
    LV.setCount('carte', lost.length || r.data.couriers.filter((c) => c.online).length);
    if (lostKnown) lost.filter((c) => !lostKnown.includes(c.id)).forEach((c) => LV.notify('Position perdue : ' + c.name + ' (en course)'));
    lostKnown = lost.map((c) => c.id);
  }
  watchLost();

  // --------- Statistiques (visites du site, commandes, livraisons) ---------
  let statDays = 14;
  const PAGE_NAMES = { '/livreur': 'Accueil', '/livreur/suivi': 'Suivi colis', '/livreur/commander': 'Commander', '/livreur/inscription': 'Devenir partenaire',
    '/livreur/inscription-livreur': 'Devenir livreur', '/livreur/connexion': 'Connexion partenaire', '/livreur/agence/connexion': 'Connexion agence / livreur', autre: 'Autres pages' };
  const SOURCE_NAMES = { direct: 'Accès direct / lien partagé', whatsapp: 'WhatsApp', google: 'Google' };
  function barChart(days, series) {
    const W = 600, H = 170, P = 22, n = days.length;
    const max = Math.max(1, ...days.map((d) => Math.max(...series.map((s) => d[s.key]))));
    const slot = (W - P) / n, bw = Math.max(2, (slot * 0.72) / series.length);
    let bars = '';
    days.forEach((d, i) => series.forEach((s, j) => {
      const h = Math.round((d[s.key] / max) * (H - 26));
      const x = P + i * slot + slot * 0.14 + j * bw;
      bars += '<rect class="' + s.cls + '" x="' + x.toFixed(1) + '" y="' + (H - 16 - h) + '" width="' + (bw - 1).toFixed(1) + '" height="' + h + '" rx="2"><title>' +
        d.day.slice(8, 10) + '/' + d.day.slice(5, 7) + ' : ' + d[s.key] + ' ' + s.label + '</title></rect>';
    }));
    const step = Math.ceil(n / 7);
    let labels = '';
    days.forEach((d, i) => { if (i % step === 0 || (i === n - 1 && i % step >= step / 2)) labels += '<text x="' + (P + i * slot + slot / 2).toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle">' + d.day.slice(8, 10) + '/' + d.day.slice(5, 7) + '</text>'; });
    return '<svg class="bar-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img"><line x1="' + P + '" x2="' + W + '" y1="' + (H - 16) + '" y2="' + (H - 16) + '" />' +
      '<text x="0" y="12">' + max + '</text>' + bars + labels + '</svg>';
  }
  function topList(rows, names) {
    if (!rows.length) return '<div class="empty" style="padding:14px">Pas encore de visites enregistrées.</div>';
    const max = rows[0].n || 1;
    return rows.map((r) => '<div class="top-row"><span>' + esc(names[r.key] || r.key) + '</span><b>' + r.n + '</b><i style="width:' + Math.round((r.n / max) * 100) + '%"></i></div>').join('');
  }
  async function loadStats() {
    const r = await api('/agency/stats?days=' + statDays);
    if (!r.ok) return;
    const d = r.data;
    document.getElementById('a-st-visits').textContent = d.visits_total + ' visites · ' + d.visits_today + ' aujourd\'hui';
    document.getElementById('a-ch-visits').innerHTML = barChart(d.days, [{ key: 'visits', cls: 'b-a', label: 'visites' }]);
    document.getElementById('a-ch-orders').innerHTML = barChart(d.days, [{ key: 'orders', cls: 'b-a', label: 'reçues' }, { key: 'delivered', cls: 'b-b', label: 'livrées' }]);
    document.getElementById('a-st-pages').innerHTML = topList(d.pages, PAGE_NAMES);
    document.getElementById('a-st-sources').innerHTML = topList(d.sources, SOURCE_NAMES);
  }
  document.getElementById('a-stats-range').addEventListener('click', (e) => {
    const b = e.target.closest('[data-days]');
    if (!b) return;
    statDays = Number(b.dataset.days);
    document.querySelectorAll('#a-stats-range .tab').forEach((t) => t.classList.toggle('active', t === b));
    loadStats();
  });

  // --------- Bilan (clôture) de la journée ou de la période ---------
  const blFrom = document.getElementById('a-bl-from');
  const blTo = document.getElementById('a-bl-to');
  const isoDay = (d) => d.toISOString().slice(0, 10);
  blFrom.value = blTo.value = isoDay(new Date());
  async function loadBilan() {
    const q = '?from=' + blFrom.value + '&to=' + blTo.value + (document.getElementById('a-bl-partner').value ? '&partner_id=' + document.getElementById('a-bl-partner').value : '');
    const r = await api('/agency/bilan' + q);
    document.getElementById('a-bilan').innerHTML = r.ok ? LV.bilanDoc(r.data, true) : '<div class="empty">' + esc(r.data.error || 'Bilan indisponible.') + '</div>';
  }
  [blFrom, blTo, document.getElementById('a-bl-partner')].forEach((el) => el.addEventListener('change', loadBilan));
  document.querySelector('[data-view="bilan"] .bl-tools').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bl]');
    if (!b) return;
    const d = new Date();
    if (b.dataset.bl === 'print') return window.print();
    if (b.dataset.bl === 'today') { blFrom.value = blTo.value = isoDay(d); }
    if (b.dataset.bl === 'yesterday') { d.setDate(d.getDate() - 1); blFrom.value = blTo.value = isoDay(d); }
    if (b.dataset.bl === 'month') { blTo.value = isoDay(d); d.setDate(1); blFrom.value = isoDay(d); }
    loadBilan();
  });

  // --------- Stock ---------
  function newStock() {
    const body = modal('Enregistrer un dépôt de stock',
      '<form><div class="form-msg"></div><div class="field"><label>Partenaire</label><select name="partner_id" required>' + partnerOptions('', '— Choisir —') + '</select></div>' +
      '<div class="row"><div class="field"><label>Article</label><input name="name" required /></div><div class="field"><label>Référence</label><input name="sku" /></div></div>' +
      '<div class="row-3"><div class="field"><label>Quantité déposée</label><input type="number" name="qty" value="1" required /></div><div class="field"><label>Prix unitaire (MRU)</label><input type="number" name="price" min="0" /></div><div class="field"><label>Emplacement</label><input name="location" placeholder="Ex. Étagère A3" /></div></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Enregistrer</button></form>');
    const f = body.querySelector('form');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await LV.submit(f, '/agency/stock');
      if (!r.ok) return;
      closeModal(); toast('Stock enregistré'); VIEWS.stock();
    });
  }

  // --------- Vues ---------
  const VIEWS = {
    async dashboard() {
      loadStats();
      const [s, n, c] = await Promise.all([api('/agency/summary'), api('/agency/orders?status=nouvelle'), api('/agency/orders?status=confirmee')]);
      const d = s.data;
      const inProgress = (d.by.assignee || 0) + (d.by.recuperee || 0) + (d.by.en_cours || 0);
      const pend = (d.pending_users.partenaire || 0) + (d.pending_users.coursier || 0);
      document.getElementById('a-kpis').innerHTML =
        kpi('À confirmer', d.to_confirm, 'Centre d\'appel', d.to_confirm > 0, 'appel') +
        kpi('À assigner', d.unassigned, 'Commandes confirmées', d.unassigned > 0, 'dispatch') +
        kpi('En livraison', inProgress, (d.by.reportee || 0) + ' reportée(s)', false, 'commandes') +
        kpi('Livrées aujourd\'hui', d.today_delivered, d.today_new + ' nouvelles aujourd\'hui') +
        kpi('Caisse chez les livreurs', money(d.cash_out), 'À récupérer', d.cash_out > 0, 'caisse') +
        kpi('À reverser', money(d.payout_due), 'Aux partenaires', false, 'reversements') +
        kpi('Frais de livraison (mois)', money(d.fees_month), 'Chiffre d\'affaires agence', true) +
        kpi('Inscriptions à valider', pend, d.couriers + ' livreurs · ' + d.partners + ' partenaires', pend > 0, (d.pending_users.coursier ? 'livreurs' : 'partenaires'));
      await renderRequests();
      document.getElementById('a-dash-confirm').innerHTML = miniOrders(n.data.orders || []);
      document.getElementById('a-dash-dispatch').innerHTML = miniOrders((c.data.orders || []).filter((o) => !o.courier_id));
      LV.setCount('appel', d.to_confirm);
      LV.setCount('dispatch', d.unassigned);
      LV.setCount('messages', d.messages);
      LV.setCount('livreurs', d.pending_users.coursier || 0);
      LV.setCount('partenaires', d.pending_users.partenaire || 0);
    },

    async appel() {
      const tabs = [['nouvelle', 'À confirmer'], ['reportee', 'Reportées'], ['echec', 'Échecs']];
      document.getElementById('a-call-tabs').innerHTML = tabs.map(([k, l]) => '<button class="tab' + (k === callTab ? ' active' : '') + '" data-calltab="' + k + '">' + l + '</button>').join('');
      const r = await api('/agency/orders?status=' + callTab);
      const rows = r.data.orders || [];
      if (callTab === 'nouvelle') LV.setCount('appel', rows.length);
      document.getElementById('a-call').innerHTML = rows.length ? rows.map((o) =>
        '<div class="order-card"><div class="top"><span class="code">' + esc(o.code) + '</span>' + badge(o.status, o.status_label) + '</div>' +
        '<div class="meta"><span><b>' + esc(o.recipient_name) + '</b> · <a href="tel:+' + esc(o.recipient_phone) + '" class="gold">' + esc(phoneFmt(o.recipient_phone)) + '</a></span>' +
        '<span>' + esc(o.zone_name) + ' — ' + esc(o.address) + '</span><span class="muted">De : ' + esc(o.partner_name || o.sender_name || '—') + (o.description ? ' · ' + esc(o.description) : '') + '</span>' +
        (o.scheduled_for ? '<span class="muted">Souhaitée le ' + esc(o.scheduled_for) + '</span>' : '') + (o.attempts ? '<span class="muted">' + o.attempts + ' tentative(s)</span>' : '') + '</div>' +
        '<div class="amount">À encaisser : <span class="gold">' + money(o.collected) + '</span></div>' +
        '<div class="btns"><a class="btn btn-dark btn-sm" href="tel:+' + esc(o.recipient_phone) + '">Appeler</a><a class="btn btn-dark btn-sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(o.recipient_phone) + '">WhatsApp</a><button class="btn btn-dark btn-sm" data-order="' + o.id + '">Détails</button></div>' +
        '<div class="btns"><button class="btn btn-success btn-sm" data-call="confirmee" data-id="' + o.id + '">Confirmée</button>' +
        '<button class="btn btn-ghost btn-sm" data-call="reportee" data-id="' + o.id + '">Reporter</button>' +
        (o.status === 'echec' ? '<button class="btn btn-ghost btn-sm" data-call="retournee" data-id="' + o.id + '">Retour expéditeur</button>' : '') +
        '<button class="btn btn-danger btn-sm" data-call="annulee" data-id="' + o.id + '">Annuler</button></div></div>').join('')
        : '<div class="empty">Aucune commande dans cette liste.</div>';
    },

    async dispatch() {
      const r = await api('/agency/orders?status=confirmee');
      const rows = (r.data.orders || []).filter((o) => !o.courier_id);
      LV.setCount('dispatch', rows.length);
      const groups = {};
      rows.forEach((o) => { (groups[o.zone_name] = groups[o.zone_name] || []).push(o); });
      const el = document.getElementById('a-dispatch');
      el.innerHTML = rows.length ? Object.keys(groups).sort().map((z) =>
        '<div class="panel flush"><div class="panel-head"><h2>' + esc(z) + ' <span class="muted" style="font-size:14px">(' + groups[z].length + ')</span></h2>' +
        '<div class="actions"><select data-bulk-sel style="width:auto;padding:7px 34px 7px 12px;font-size:13.5px">' + courierOptions() + '</select><button class="btn btn-primary btn-sm" data-bulk="' + esc(z) + '">Tout assigner</button></div></div>' +
        '<div class="table-wrap"><table><tbody>' + groups[z].map((o) =>
          '<tr><td class="code clickable" data-order="' + o.id + '">' + esc(o.code) + '</td><td>' + esc(o.recipient_name) + '<span class="cell-sub">' + esc(o.address) + '</span></td><td class="muted">' + esc(o.partner_name || o.sender_name || '') + '</td>' +
          '<td class="num">' + money(o.collected) + '</td><td class="num" style="min-width:250px"><select data-assign-sel="' + o.id + '" style="width:auto;display:inline-block;padding:7px 34px 7px 12px;font-size:13.5px">' + courierOptions() + '</select> <button class="btn btn-ghost btn-sm" data-assign="' + o.id + '">OK</button></td></tr>').join('') +
        '</tbody></table></div></div>').join('') : '<div class="empty">Toutes les commandes confirmées ont un livreur. 👍</div>';
      el.dataset.groups = JSON.stringify(Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.map((o) => o.id)])));
    },

    async commandes() {
      const st = document.getElementById('a-f-status');
      if (!st.options.length) {
        st.innerHTML = '<option value="actives">Commandes actives</option><option value="">Tous les statuts</option>' + statusOptions('');
        st.value = 'actives';
      }
      const fp = document.getElementById('a-f-partner');
      const pv = fp.value;
      fp.innerHTML = partnerOptions(pv, 'Tous les partenaires');
      const fc = document.getElementById('a-f-courier');
      const cv = fc.value;
      fc.innerHTML = '<option value="">Tous les livreurs</option>' + couriers.map((c) => '<option value="' + c.id + '"' + (String(cv) === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
      const q = new URLSearchParams({ status: st.value, partner: fp.value, courier: fc.value, q: document.getElementById('a-q').value.trim() });
      const r = await api('/agency/orders?' + q);
      document.getElementById('a-orders').innerHTML = ordersTable(r.data.orders || []);
    },

    async livreurs() {
      await loadPeople();
      document.getElementById('a-couriers').innerHTML = usersTable(couriers, 'coursier');
      const r = await api('/agency/courier-stats');
      const list = (r.data && r.data.couriers) || [];
      cstats = list;
      const tot = list.reduce((a, c) => ({ today: a.today + c.today, week: a.week + c.week, month: a.month + c.month, total: a.total + c.total, failed: a.failed + c.failed, gm: a.gm + c.gains_month, at: a.at + c.agency_today, am: a.am + c.agency_month, atot: a.atot + c.agency_total }), { today: 0, week: 0, month: 0, total: 0, failed: 0, gm: 0, at: 0, am: 0, atot: 0 });
      document.getElementById('a-cs-kpis').innerHTML =
        kpi('Part de l\'agence aujourd\'hui', money(tot.at), tot.today + ' livraison(s) aujourd\'hui', true) +
        kpi('Part de l\'agence ce mois', money(tot.am), tot.month + ' livraison(s) ce mois') +
        kpi('Part de l\'agence au total', money(tot.atot), tot.total + ' livraison(s) au total') +
        kpi('Gains des livreurs ce mois', money(tot.gm), 'déjà gardés par les livreurs');
      document.getElementById('a-cstats').innerHTML = !list.length ? '<div class="empty">Aucun livreur.</div>' :
        '<table><thead><tr><th>Livreur</th><th class="num">Aujourd\'hui</th><th class="num">7 jours</th><th class="num">Ce mois</th><th class="num">Total</th><th class="num">Échecs</th><th class="num">Gain livreur (mois)</th><th class="num">Part agence (mois)</th><th class="num">Part agence (total)</th></tr></thead><tbody>' +
        list.map((c) => '<tr><td><b>' + esc(c.name) + '</b><span class="cell-sub">' + (c.last ? 'Dernière : ' + date(c.last, true) : esc(phoneFmt(c.phone))) + (c.status !== 'active' ? ' · ' + esc(LV.USER_STATUS[c.status] || c.status) : '') + (c.active ? ' · ' + c.active + ' en cours' : '') + '</span></td>' +
          '<td class="num">' + c.today + '</td><td class="num">' + c.week + '</td><td class="num"><b>' + c.month + '</b></td><td class="num"><b class="cs-total">' + c.total + '</b></td>' +
          '<td class="num' + (c.failed ? ' cs-fail' : '') + '">' + c.failed + '</td><td class="num">' + money(c.gains_month) + '</td>' +
          '<td class="num cs-ag"><b>' + money(c.agency_month) + '</b></td><td class="num cs-ag"><b>' + money(c.agency_total) + '</b></td></tr>').join('') +
        '<tr class="cs-sum"><td><b>Total</b></td><td class="num"><b>' + tot.today + '</b></td><td class="num"><b>' + tot.week + '</b></td><td class="num"><b>' + tot.month + '</b></td><td class="num"><b>' + tot.total + '</b></td><td class="num"><b>' + tot.failed + '</b></td>' +
        '<td class="num"><b>' + money(tot.gm) + '</b></td><td class="num cs-ag"><b>' + money(tot.am) + '</b></td><td class="num cs-ag"><b>' + money(tot.atot) + '</b></td></tr>' +
        '</tbody></table>';
    },
    async partenaires() {
      await loadPeople();
      document.getElementById('a-partners').innerHTML = usersTable(partners, 'partenaire');
    },
    async equipe() {
      const r = await api('/agency/users?role=agence');
      document.getElementById('a-team').innerHTML = usersTable(r.data.users || [], 'agence');
    },

    carte() { return loadFleet(); },
    async bilan() {
      await loadPeople();
      const sel = document.getElementById('a-bl-partner');
      const cur = sel.value;
      sel.innerHTML = '<option value="">Tous les partenaires</option>' + partners.map((p) => '<option value="' + p.id + '">' + esc(p.business_name || p.name) + '</option>').join('');
      sel.value = cur;
      return loadBilan();
    },
    async stock() {
      const r = await api('/agency/stock');
      const rows = r.data.stock || [];
      document.getElementById('a-stock').innerHTML = rows.length
        ? '<table><thead><tr><th>Partenaire</th><th>Article</th><th>Réf.</th><th>Emplacement</th><th class="num">En stock</th><th class="num">Réservé</th><th class="num">Livré</th><th class="num">Disponible</th><th>Mis à jour</th><th></th></tr></thead><tbody>' +
          rows.map((s) => '<tr><td>' + esc(s.partner_name || '—') + '</td><td>' + esc(s.name) + '</td><td class="muted">' + esc(s.sku || '') + '</td><td class="muted">' + esc(s.location || '') + '</td>' +
            '<td class="num">' + s.qty + '</td><td class="num">' + (s.reserved || 0) + '</td><td class="num">' + (s.delivered || 0) + '</td>' +
            '<td class="num"><b style="color:' + (s.available <= 2 ? 'var(--danger)' : 'inherit') + '">' + s.available + '</b></td><td class="muted">' + date(s.updated_at, true) + '</td>' +
            '<td class="num"><button class="btn btn-ghost btn-sm" data-stock-add="' + s.id + '">+ / −</button> <button class="btn btn-danger btn-sm" data-stock-del="' + s.id + '">Suppr.</button></td></tr>').join('') + '</tbody></table>'
        : '<div class="empty">Aucun stock enregistré.</div>';
    },

    async caisse() {
      const r = await api('/agency/cash');
      const list = r.data.couriers || [];
      const total = list.reduce((s, c) => s + c.amount, 0);
      const today = (r.data.remits || []).filter((x) => String(x.created_at).startsWith(new Date().toISOString().slice(0, 10))).reduce((s, x) => s + x.amount, 0);
      document.getElementById('a-cash-kpis').innerHTML = kpi('Chez les livreurs', money(total), list.filter((c) => c.amount).length + ' livreur(s)', true) + kpi('Reçu aujourd\'hui', money(today), 'Remises validées');
      document.getElementById('a-cash').innerHTML = list.length
        ? '<table><thead><tr><th>Livreur</th><th>Téléphone</th><th class="num">Livraisons</th><th class="num">À remettre (gain du livreur déduit)</th><th></th></tr></thead><tbody>' +
          list.map((c) => '<tr><td>' + esc(c.name) + '</td><td class="muted">' + esc(phoneFmt(c.phone)) + '</td><td class="num">' + c.count + '</td><td class="num"><b>' + money(c.amount) + '</b></td>' +
            '<td class="num">' + (c.amount || c.count ? '<button class="btn btn-primary btn-sm" data-remit="' + c.id + '" data-amount="' + c.amount + '" data-name="' + esc(c.name) + '">Recevoir la caisse</button>' : '') + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="empty">Aucun livreur.</div>';
      const rem = r.data.remits || [];
      document.getElementById('a-remits').innerHTML = rem.length
        ? '<table><thead><tr><th>Date</th><th>Livreur</th><th class="num">Livraisons</th><th class="num">Montant</th><th>Reçu par</th></tr></thead><tbody>' +
          rem.map((x) => '<tr><td>' + date(x.created_at, true) + '</td><td>' + esc(x.courier_name || '') + '</td><td class="num">' + x.orders_count + '</td><td class="num">' + money(x.amount) + '</td><td class="muted">' + esc(x.received_by) + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="empty">Aucune remise.</div>';
    },

    async reversements() {
      const r = await api('/agency/payouts');
      const list = r.data.partners || [];
      const due = list.reduce((s, p) => s + p.amount, 0);
      document.getElementById('a-pay-kpis').innerHTML = kpi('Total à reverser', money(due), list.filter((p) => p.count).length + ' partenaire(s)', true) +
        kpi('Frais retenus (en attente)', money(list.reduce((s, p) => s + p.fees, 0)), 'Payés par les partenaires');
      document.getElementById('a-payouts').innerHTML = list.length
        ? '<table><thead><tr><th>Partenaire</th><th>Moyen</th><th class="num">Commandes</th><th class="num">Encaissé</th><th class="num">Frais</th><th class="num">À reverser</th><th></th></tr></thead><tbody>' +
          list.map((p) => '<tr><td>' + esc(p.business_name || p.name) + '<span class="cell-sub">' + esc(phoneFmt(p.phone)) + '</span></td><td class="muted">' + esc((p.payout_method || '—') + ' ' + (p.payout_number || '')) + '</td>' +
            '<td class="num">' + p.count + '</td><td class="num">' + money(p.collected) + '</td><td class="num">' + money(p.fees) + '</td><td class="num"><b>' + money(p.amount) + '</b></td>' +
            '<td class="num">' + (p.count ? '<button class="btn btn-primary btn-sm" data-pay="' + p.id + '" data-amount="' + p.amount + '" data-name="' + esc(p.business_name || p.name) + '" data-method="' + esc(p.payout_method || '') + '">Reverser</button>' : '') + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="empty">Aucun partenaire.</div>';
      const h = r.data.history || [];
      document.getElementById('a-payhist').innerHTML = h.length
        ? '<table><thead><tr><th>Date</th><th>Partenaire</th><th class="num">Commandes</th><th class="num">Montant</th><th>Moyen</th><th>Référence</th></tr></thead><tbody>' +
          h.map((x) => '<tr><td>' + date(x.created_at, true) + '</td><td>' + esc(x.partner_name || '') + '</td><td class="num">' + x.orders_count + '</td><td class="num">' + money(x.amount) + '</td><td>' + esc(x.method) + '</td><td class="muted">' + esc(x.reference) + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="empty">Aucun reversement.</div>';
    },

    async tarifs() {
      const r = await api('/agency/zones');
      const rows = r.data.zones || [];
      document.getElementById('a-zones').innerHTML = '<div class="share-box"><h3>Part du livreur et part de l\'agence</h3><table><thead><tr><th>Type de livraison</th><th class="num">Prix</th><th class="num">Livreur</th><th class="num">Agence</th></tr></thead><tbody>' +
        '<tr><td>Boutique / autre ville (par produit)</td><td class="num">' + money(perItem) + '</td><td class="num">' + money(100) + '</td><td class="num"><b>' + money(perItem - 100) + '</b></td></tr>' +
        [100, 150, 200, 300].map((f) => { const cut = Math.min(f, Math.max(20, Math.round(f * 0.2 / 10) * 10)); return '<tr><td>Course en ville à ' + money(f) + '</td><td class="num">' + money(f) + '</td><td class="num">' + money(f - cut) + '</td><td class="num"><b>' + money(cut) + '</b></td></tr>'; }).join('') +
        '</tbody></table><p class="muted" style="font-size:13px;margin:10px 0 0">Courses en ville : l\'agence prend 20 % du prix (au moins 20 MRU). Le livreur garde son gain et remet le reste de l\'argent à l\'agence.</p></div>' +
        '<table><thead><tr><th>Zone</th><th>Région</th><th>Délai</th><th>Active</th><th></th></tr></thead><tbody>' +
        rows.map((z) => '<tr data-zone="' + z.id + '"><td><input name="name" value="' + esc(z.name) + '" style="min-width:140px" /></td><td><input name="region" value="' + esc(z.region) + '" style="min-width:140px" /></td>' +
          '<td><input name="delay" value="' + esc(z.delay) + '" style="min-width:110px" /></td>' +
          '<td><input name="active" type="checkbox"' + (z.active ? ' checked' : '') + ' style="width:auto" /></td><td><button class="btn btn-ghost btn-sm" data-save-zone="' + z.id + '">Enregistrer</button></td></tr>').join('') + '</tbody></table>' +
        '<p class="muted" style="padding:14px 22px;font-size:13.5px">Tarif unique : ' + money(perItem) + ' par produit, quelle que soit la zone (variable LIVREUR_FEE_PER_ITEM).</p>';
    },

    async messages() {
      const r = await api('/agency/messages');
      const rows = r.data.messages || [];
      LV.setCount('messages', rows.filter((m) => !m.handled).length);
      document.getElementById('a-messages').innerHTML = rows.length ? rows.map((m) =>
        '<div class="order-card" style="' + (m.handled ? 'opacity:.55' : '') + '"><div class="top"><b>' + esc(m.name) + ' · <a class="gold" href="tel:+' + esc(m.phone) + '">' + esc(phoneFmt(m.phone)) + '</a></b><span class="muted">' + date(m.created_at, true) + '</span></div>' +
        '<div class="meta"><span class="muted">' + esc(m.subject) + '</span><span>' + esc(m.message) + '</span></div>' +
        '<div class="btns"><a class="btn btn-dark btn-sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(m.phone) + '">WhatsApp</a><button class="btn btn-ghost btn-sm" data-msg="' + m.id + '" data-handled="' + (m.handled ? 0 : 1) + '">' + (m.handled ? 'Marquer non traité' : 'Marquer traité') + '</button></div></div>').join('')
        : '<div class="empty">Aucun message.</div>';
    },
    async boutiques() {
      const r = await api('/agency/collabs');
      const rows = (r.data && r.data.collabs) || [];
      LV.setCount('boutiques', rows.filter((c) => c.status === 'pending').length);
      const stat = {
        pending: '<b class="dim">En attente</b>',
        accepted: '<b style="color:#1a9e5b">Acceptée ✓</b>',
        rejected: '<span class="muted">Refusée</span>',
      };
      const act = (c) => c.status === 'pending'
        ? '<button class="btn btn-primary btn-sm" data-collab-quick="' + c.id + '">Accepter</button> <button class="btn btn-ghost btn-sm" data-collab-accept="' + c.id + '">Choisir le compte</button> <button class="btn btn-ghost btn-sm" data-collab-reject="' + c.id + '">Refuser</button>'
        : (c.status === 'accepted'
          ? '<button class="btn btn-ghost btn-sm" data-collab-accept="' + c.id + '">' + (c.partner_id ? 'Changer le compte' : 'Lier un compte') + '</button> <button class="btn btn-ghost btn-sm" data-collab-reject="' + c.id + '">Suspendre</button>'
          : '<button class="btn btn-primary btn-sm" data-collab-accept="' + c.id + '">Accepter</button>');
      const linked = (c) => c.partner_id
        ? '<b>' + esc(c.partner_name || '—') + '</b><br><span class="muted">' + esc(phoneFmt(c.partner_phone)) + '</span>'
        : (c.status === 'accepted' ? '<b style="color:var(--danger)">Non lié</b><br><span class="muted">Commandes visibles par l\'agence seulement</span>' : '<span class="muted">—</span>');
      document.getElementById('a-collabs').innerHTML = rows.length
        ? '<table><thead><tr><th>Boutique</th><th>Téléphone</th><th>Compte partenaire</th><th>Demandée le</th><th>Statut</th><th></th></tr></thead><tbody>' +
          rows.map((c) => '<tr><td><b>' + esc(c.shop_name || '—') + '</b></td><td><a class="gold" href="tel:+' + esc(c.phone) + '">' + esc(phoneFmt(c.phone)) + '</a></td>' +
            '<td>' + linked(c) + '</td><td class="muted">' + date(c.created_at, true) + '</td><td>' + (stat[c.status] || esc(c.status)) + '</td>' +
            '<td class="num">' + act(c) + '</td></tr>').join('') + '</tbody></table>'
        : '<div class="empty">Aucune demande de collaboration des boutiques Karat.</div>';
    },
  };

  // Demandes de partenariat en attente (inscriptions sur le site + boutiques Karat).
  async function renderRequests() {
    const [u, c, cr] = await Promise.all([api('/agency/users?role=partenaire&status=pending'), api('/agency/collabs'), api('/agency/users?role=coursier&status=pending')]);
    const partnersReq = (u.data && u.data.users) || [];
    const couriersReq = (cr.data && cr.data.users) || [];
    const shopsReq = ((c.data && c.data.collabs) || []).filter((x) => x.status === 'pending');
    const rows = partnersReq.map((p) =>
      '<div class="req-item"><span class="badge st-pending">Nouveau partenaire</span><div class="who"><b>' + esc(p.business_name || p.name) + '</b><span>' + esc(p.name) + ' · ' +
      esc(phoneFmt(p.phone)) + (p.activity ? ' · ' + esc(p.activity) : '') + ' · ' + date(p.created_at, true) + '</span></div>' +
      '<div class="actions"><a class="btn btn-dark btn-sm" href="tel:+' + esc(p.phone) + '">Appeler</a><button class="btn btn-success btn-sm" data-user="' + p.id + '" data-set="active">Accepter</button>' +
      '<button class="btn btn-danger btn-sm" data-user="' + p.id + '" data-set="suspended">Refuser</button></div></div>').concat(shopsReq.map((x) =>
      '<div class="req-item"><span class="badge st-confirmee">Boutique Karat</span><div class="who"><b>' + esc(x.shop_name || '—') + '</b><span>' + esc(phoneFmt(x.phone)) + ' · ' + date(x.created_at, true) + '</span></div>' +
      '<div class="actions"><button class="btn btn-success btn-sm" data-collab-quick="' + x.id + '">Accepter</button><button class="btn btn-danger btn-sm" data-collab-reject="' + x.id + '">Refuser</button></div></div>')).concat(couriersReq.map((p) =>
      '<div class="req-item"><span class="badge st-assignee">Nouveau livreur</span><div class="who"><b>' + esc(p.name) + '</b><span>' + esc(phoneFmt(p.phone)) + (p.vehicle ? ' · ' + esc(p.vehicle) : '') +
      (p.address ? ' · ' + esc(p.address) : '') + (p.note ? ' · ' + esc(p.note) : '') +
      (p.geo_consent ? ' · position autorisée ✓' : '') + ' · ' + date(p.created_at, true) + '</span></div>' +
      '<div class="actions">' + idBtn(p) + '<a class="btn btn-dark btn-sm" href="tel:+' + esc(p.phone) + '">Appeler</a><button class="btn btn-success btn-sm" data-user="' + p.id + '" data-set="active">Accepter</button>' +
      '<button class="btn btn-danger btn-sm" data-user="' + p.id + '" data-set="suspended">Refuser</button></div></div>'));
    document.getElementById('a-requests-panel').classList.toggle('hidden', !rows.length);
    document.getElementById('a-requests').innerHTML = rows.join('');
  }

  function refresh() {
    const id = location.hash.slice(1) || 'dashboard';
    (VIEWS[id] || VIEWS.dashboard)();
  }

  // --------- Actions (délégation) ---------
  document.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest && t.closest('[data-export-cstats]')) { exportCstats(); return; }
    const idc = t.closest && t.closest('[data-idcard]');
    if (idc) { showId(idc.dataset.idcard); return; }
    let b;
    if (t.closest('[data-new-order]')) return newOrder();
    if ((b = t.closest('[data-new-user]'))) return newUser(b.dataset.newUser);
    if (t.closest('#a-new-stock')) return newStock();
    if ((b = t.closest('[data-order]')) && !t.closest('a')) return openOrder(b.dataset.order);
    if ((b = t.closest('[data-calltab]'))) { callTab = b.dataset.calltab; return VIEWS.appel(); }

    if ((b = t.closest('[data-call]'))) {
      const status = b.dataset.call;
      const d = { status };
      if (status === 'reportee') {
        const when = prompt('Reporter à quelle date ? (AAAA-MM-JJ)', new Date(Date.now() + 864e5).toISOString().slice(0, 10));
        if (when === null) return;
        d.scheduled_for = when; d.status_note = 'Reportée au ' + when;
      } else if (status === 'annulee') {
        const why = prompt('Motif de l\'annulation :');
        if (why === null) return;
        d.status_note = why;
      } else if (status === 'confirmee') {
        d.status_note = 'Confirmée par téléphone';
      }
      const r = await api('/agency/orders/' + b.dataset.id, d, 'PUT');
      if (!r.ok) return toast(r.data.error, true);
      toast('Enregistré'); return VIEWS.appel();
    }

    if ((b = t.closest('[data-assign]'))) {
      const sel = document.querySelector('[data-assign-sel="' + b.dataset.assign + '"]');
      if (!sel.value) return toast('Choisissez un livreur', true);
      const r = await api('/agency/orders/' + b.dataset.assign, { courier_id: sel.value }, 'PUT');
      if (!r.ok) return toast(r.data.error, true);
      toast('Livreur assigné'); return VIEWS.dispatch();
    }
    if ((b = t.closest('[data-bulk]'))) {
      const sel = b.parentElement.querySelector('[data-bulk-sel]');
      if (!sel.value) return toast('Choisissez un livreur', true);
      const ids = JSON.parse(document.getElementById('a-dispatch').dataset.groups || '{}')[b.dataset.bulk] || [];
      for (const id of ids) await api('/agency/orders/' + id, { courier_id: sel.value }, 'PUT');
      toast(ids.length + ' commande(s) assignée(s)'); return VIEWS.dispatch();
    }

    if ((b = t.closest('[data-del-partner]'))) {
      if (!confirm('Supprimer définitivement le partenaire « ' + b.dataset.name + ' » ?\n\nSon compte, son stock et ses commandes annulées seront supprimés. Ses livraisons passées restent dans votre historique.')) return;
      const r = await api('/agency/users/' + b.dataset.delPartner, null, 'DELETE');
      if (!r.ok) return toast(r.data.error, true);
      toast('Partenaire supprimé'); await loadPeople(); return refresh();
    }
    if ((b = t.closest('[data-set]'))) {
      const r = await api('/agency/users/' + b.dataset.user, { status: b.dataset.set }, 'PUT');
      if (!r.ok) return toast(r.data.error, true);
      toast(b.dataset.set === 'active' ? 'Compte activé' : 'Compte suspendu'); await loadPeople(); return refresh();
    }
    if ((b = t.closest('[data-pw]'))) {
      const pw = prompt('Nouveau mot de passe (6 caractères minimum) :');
      if (!pw) return;
      const r = await api('/agency/users/' + b.dataset.user, { password: pw }, 'PUT');
      return r.ok ? toast('Mot de passe modifié') : toast(r.data.error, true);
    }
    if ((b = t.closest('[data-orders-of]'))) {
      document.getElementById('a-f-status').value = '';
      await VIEWS.commandes();
      document.getElementById('a-f-partner').value = b.dataset.ordersOf;
      shell.show('commandes');
      return;
    }

    if ((b = t.closest('[data-stock-add]'))) {
      const n = prompt('Quantité à ajouter (nombre négatif pour retirer) :', '1');
      if (n === null || !Number(n)) return;
      const r = await api('/agency/stock/' + b.dataset.stockAdd, { add: Number(n) }, 'PUT');
      if (!r.ok) return toast(r.data.error, true);
      toast('Stock mis à jour'); return VIEWS.stock();
    }
    if ((b = t.closest('[data-stock-del]'))) {
      if (!confirm('Supprimer cet article du stock ?')) return;
      await api('/agency/stock/' + b.dataset.stockDel, null, 'DELETE');
      toast('Article supprimé'); return VIEWS.stock();
    }

    if ((b = t.closest('[data-remit]'))) {
      if (!confirm('Confirmer la réception de ' + money(b.dataset.amount) + ' de ' + b.dataset.name + ' ?')) return;
      const r = await api('/agency/cash/' + b.dataset.remit, {});
      if (!r.ok) return toast(r.data.error, true);
      toast('Caisse reçue : ' + money(r.data.amount)); return VIEWS.caisse();
    }
    if ((b = t.closest('[data-pay]'))) {
      const body = modal('Reverser à ' + b.dataset.name,
        '<form><div class="form-msg"></div><p style="margin-bottom:16px">Montant : <b class="gold" style="font-size:22px">' + money(b.dataset.amount) + '</b></p>' +
        '<div class="row"><div class="field"><label>Moyen</label><select name="method"><option>Bankily</option><option>Masrvi</option><option>Sedad</option><option>Espèces</option><option>Virement bancaire</option></select></div>' +
        '<div class="field"><label>Référence de transaction</label><input name="reference" /></div></div>' +
        '<button class="btn btn-primary btn-block" type="submit">Confirmer le reversement</button></form>');
      const f = body.querySelector('form');
      if (b.dataset.method) f.method.value = b.dataset.method;
      const pid = b.dataset.pay;
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const r = await LV.submit(f, '/agency/payouts/' + pid);
        if (!r.ok) return;
        closeModal(); toast('Reversement enregistré : ' + money(r.data.amount)); VIEWS.reversements();
      });
      return;
    }

    if ((b = t.closest('[data-save-zone]'))) {
      const tr = b.closest('tr');
      const v = (n) => tr.querySelector('[name="' + n + '"]');
      const r = await api('/agency/zones/' + b.dataset.saveZone, { name: v('name').value, region: v('region').value, delay: v('delay').value, active: v('active').checked }, 'PUT');
      return r.ok ? toast('Zone enregistrée') : toast(r.data.error, true);
    }
    if (t.closest('#a-new-zone')) {
      const body = modal('Ajouter une zone',
        '<form><div class="form-msg"></div><div class="row"><div class="field"><label>Nom</label><input name="name" required /></div><div class="field"><label>Région / wilaya</label><input name="region" required /></div></div>' +
        '<div class="row"><div class="field"><label>Type</label><select name="kind"><option value="commune">Quartier Nouakchott</option><option value="ville">Ville intérieur</option></select></div>' +
        '<div class="field"><label>Délai</label><input name="delay" placeholder="Ex. 24 h" /></div></div>' +
        '<button class="btn btn-primary btn-block" type="submit">Ajouter</button></form>');
      const f = body.querySelector('form');
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const r = await LV.submit(f, '/agency/zones');
        if (!r.ok) return;
        closeModal(); toast('Zone ajoutée'); VIEWS.tarifs();
      });
      return;
    }

    if ((b = t.closest('[data-msg]'))) {
      await api('/agency/messages/' + b.dataset.msg, { handled: b.dataset.handled === '1' }, 'PUT');
      return VIEWS.messages();
    }

    if ((b = t.closest('[data-collab-quick]'))) return quickAccept(b.dataset.collabQuick);
    if ((b = t.closest('[data-collab-accept]'))) return acceptCollab(b.dataset.collabAccept);
    if ((b = t.closest('[data-collab-reject]'))) {
      const r = await api('/agency/collabs/' + b.dataset.collabReject + '/reject', {});
      if (!r.ok) return toast(r.data.error, true);
      toast('Mis à jour'); return refresh();
    }
  });

  let qTimer;
  document.getElementById('a-q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(VIEWS.commandes, 300); });
  ['a-f-status', 'a-f-partner', 'a-f-courier'].forEach((id) => document.getElementById(id).addEventListener('change', VIEWS.commandes));

  shell.start();
  // Compteurs de la barre latérale.
  function syncCounts() {
    return api('/agency/summary').then((s) => {
      if (!s.ok) return null;
      const d = s.data;
      LV.setCount('appel', d.to_confirm); LV.setCount('dispatch', d.unassigned); LV.setCount('messages', d.messages);
      LV.setCount('livreurs', d.pending_users.coursier || 0); LV.setCount('partenaires', d.pending_users.partenaire || 0);
      LV.setCount('boutiques', d.boutique_requests || 0);
      return d;
    });
  }
  // Temps réel : toutes les 15 s, compteurs + vue courante mis à jour, et
  // alerte (message + son) à chaque nouvelle commande ou demande de partenariat.
  let last = await syncCounts();
  const requestsOf = (d) => (d.pending_users.partenaire || 0) + (d.boutique_requests || 0);
  LV.live(async () => {
    const d = await syncCounts();
    if (!d) return;
    if (last) {
      const newOrders = d.total - last.total;
      if (newOrders > 0) LV.notify(newOrders === 1 ? 'Nouvelle commande reçue' : newOrders + ' nouvelles commandes reçues');
      if (requestsOf(d) > requestsOf(last)) LV.notify('Nouvelle demande de partenariat');
      if ((d.pending_users.coursier || 0) > (last.pending_users.coursier || 0)) LV.notify('Nouvelle inscription de livreur');
    }
    last = d;
    const id = location.hash.slice(1) || 'dashboard';
    if (!LV.modalOpen() && ['dashboard', 'commandes', 'boutiques', 'appel', 'dispatch', 'partenaires', 'stock'].includes(id)) refresh();
    if (id === 'carte') loadFleet();
    watchLost();
  }, 15000);
})();
