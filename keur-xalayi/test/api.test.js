'use strict';

// Tests de bout en bout de l'API (nécessitent une base PostgreSQL accessible
// via DATABASE_URL, initialisée avec `npm run db:demo`).
//   npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert');
process.env.CRON_INTERNE = 'false';
const app = require('../src/app');
const { migrer, pool } = require('../src/db');
const { amorcer } = require('../src/services/amorcage');
const config = require('../src/config');

let serveur; let base;
const sessions = {};

async function appel(qui, chemin, { methode = 'GET', corps } = {}) {
  const r = await fetch(base + chemin, {
    method: methode,
    headers: { ...(corps ? { 'Content-Type': 'application/json' } : {}), ...(sessions[qui] ? { Cookie: sessions[qui] } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const type = r.headers.get('content-type') || '';
  const donnees = type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer());
  return { statut: r.status, donnees, type };
}

async function connecter(qui, identifiant, mdp) {
  const r = await fetch(base + '/api/auth/connexion', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifiant, mot_de_passe: mdp }),
  });
  assert.strictEqual(r.status, 200, `connexion ${identifiant}`);
  sessions[qui] = r.headers.get('set-cookie').split(';')[0];
}

before(async () => {
  await migrer();
  await amorcer();
  serveur = app.listen(0);
  base = `http://127.0.0.1:${serveur.address().port}`;
  await connecter('dir', config.admin.identifiant, config.admin.motDePasse);
});

after(async () => { serveur.close(); await pool.end(); });

test('on reste connecté jusqu\'à la déconnexion (cookie d\'un an, prolongé à l\'usage)', async () => {
  const r = await fetch(base + '/api/auth/connexion', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifiant: config.admin.identifiant, mot_de_passe: config.admin.motDePasse }),
  });
  const cookie = r.headers.get('set-cookie');
  assert.match(cookie, /Max-Age=31536000/);
  // Un jeton vieux de deux jours est accepté et renouvelé
  const jwt = require('jsonwebtoken');
  const vieux = jwt.sign({ uid: 1, role: 'directeur', iat: Math.floor(Date.now() / 1000) - 2 * 86400 }, config.jwtSecret, { expiresIn: '365d' });
  const m = await fetch(base + '/api/auth/moi', { headers: { cookie: `kx_session=${vieux}` } });
  assert.strictEqual(m.status, 200);
  assert.match(m.headers.get('set-cookie') || '', /kx_session=.*Max-Age=31536000/);
  // Déconnexion : le cookie est effacé
  const d = await fetch(base + '/api/auth/deconnexion', { method: 'POST', headers: { cookie: cookie.split(';')[0] } });
  assert.match(d.headers.get('set-cookie') || '', /kx_session=;/);
});

test('refuse l\'accès sans connexion et avec un mauvais mot de passe', async () => {
  assert.strictEqual((await appel(null, '/api/eleves')).statut, 401);
  const r = await appel(null, '/api/auth/connexion', { methode: 'POST', corps: { identifiant: 'directeur', mot_de_passe: 'faux' } });
  assert.strictEqual(r.statut, 401);
});

test('toutes les pages de consultation répondent', async () => {
  const chemins = ['/api/auth/moi', '/api/tableau-de-bord', '/api/parametres', '/api/parametres/niveaux', '/api/classes', '/api/eleves',
    '/api/paiements', '/api/paiements/statut', '/api/paiements/impayes', '/api/paiements/mois', '/api/whatsapp/rappels/calendrier',
    '/api/whatsapp/historique', '/api/presences/jour', '/api/presences/stats', '/api/personnel', '/api/personnel/salaires',
    '/api/finances/depenses', '/api/finances/bilan', '/api/calendrier', '/api/annees', '/api/utilisateurs', '/api/parametres/sauvegardes'];
  for (const c of chemins) {
    const r = await appel('dir', c);
    assert.strictEqual(r.statut, 200, `${c} -> ${r.statut} ${JSON.stringify(r.donnees).slice(0, 200)}`);
  }
});

let eleveId; let inscriptionId; let classe;

test('inscription d\'un élève avec matricule automatique et contrôle du WhatsApp', async () => {
  classe = (await appel('dir', '/api/classes')).donnees.find((c) => c.niveau_code === 'CE2');
  const mauvais = await appel('dir', '/api/eleves', { methode: 'POST', corps: { nom: 'Test', prenom: 'Élève', sexe: 'F', whatsapp: '12', classe_id: classe.id } });
  assert.strictEqual(mauvais.statut, 400);
  const r = await appel('dir', '/api/eleves', {
    methode: 'POST',
    // Inscrit au début de l'année scolaire : tous les mois le concernent, quel que soit le jour où les tests tournent
    corps: { nom: 'Test', prenom: 'Élève', sexe: 'F', whatsapp: '77 123 45 67', classe_id: classe.id, reduction: 500, reduction_motif: 'Fratrie',
      date_inscription: (await appel('dir', '/api/paiements/mois')).donnees.mois[0] },
  });
  assert.strictEqual(r.statut, 201, JSON.stringify(r.donnees));
  assert.match(r.donnees.matricule, /^KX\d{2}-\d{4}$/);
  eleveId = r.donnees.id; inscriptionId = r.donnees.inscription_id;
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.strictEqual(fiche.eleve.whatsapp, '+221771234567');
  assert.strictEqual(fiche.eleve.nom, 'TEST');
  assert.strictEqual(fiche.inscription.mensualite, classe.mensualite_effective);
  const recherche = (await appel('dir', '/api/eleves?q=test')).donnees;
  assert.ok(recherche.some((e) => e.id === eleveId));
});

test('facture d\'inscription PDF, puis tamponnée une fois les frais réglés', async () => {
  const f = await appel('dir', `/api/eleves/${eleveId}/facture-inscription.pdf`);
  assert.strictEqual(f.statut, 200);
  assert.strictEqual(f.donnees.subarray(0, 4).toString(), '%PDF');
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  const r = await appel('dir', '/api/paiements', {
    methode: 'POST', corps: { inscription_id: inscriptionId, type: 'inscription', montant: fiche.solde.inscriptionFrais.reste, mode: 'especes' },
  });
  assert.strictEqual(r.statut, 201, JSON.stringify(r.donnees));
  const tdb = (await appel('dir', '/api/tableau-de-bord')).donnees.finances.inscriptions;
  assert.ok(tdb.attendu >= tdb.encaisse && tdb.encaisse >= fiche.solde.inscriptionFrais.reste, JSON.stringify(tdb));
  assert.strictEqual(tdb.reste, tdb.attendu - tdb.encaisse);
  const ref = await appel('dir', `/api/eleves/${eleveId}/facture-inscription.pdf?inscription_id=${inscriptionId}`);
  assert.strictEqual(ref.statut, 200);
  assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}/facture-inscription.pdf?inscription_id=999999`)).statut, 404);
  assert.strictEqual((await appel(null, `/api/eleves/${eleveId}/facture-inscription.pdf`)).statut, 401);
});

test('paiement sur plusieurs mois, statuts payé / partiel et reçu PDF', async () => {
  const mois = (await appel('dir', '/api/paiements/mois')).donnees.mois;
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  const du = fiche.inscription.mensualite - fiche.inscription.reduction;
  const r = await appel('dir', '/api/paiements', {
    methode: 'POST', corps: { inscription_id: inscriptionId, type: 'mensualite', mois: [mois[0], mois[1]], montant: du + du / 2, mode: 'wave', reference: 'TX1' },
  });
  assert.strictEqual(r.statut, 201, JSON.stringify(r.donnees));
  const solde = (await appel('dir', `/api/eleves/${eleveId}`)).donnees.solde;
  assert.strictEqual(solde.mois[0].statut, 'paye');
  assert.strictEqual(solde.mois[1].statut, 'partiel');
  const trop = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: inscriptionId, mois: [mois[0]], montant: 10, mode: 'especes' } });
  assert.strictEqual(trop.statut, 400, 'pas de paiement au-delà du dû');
  const pdf = await appel('dir', `/api/paiements/recu/${r.donnees.numero_recu}.pdf`);
  assert.strictEqual(pdf.statut, 200);
  assert.strictEqual(pdf.donnees.subarray(0, 4).toString(), '%PDF');
  // Lien public signé
  const lien = new URL(r.donnees.lien_recu);
  assert.strictEqual((await fetch(base + lien.pathname + lien.search)).status, 200);
  assert.strictEqual((await fetch(base + lien.pathname + '?s=faux')).status, 403);
  const wa = await appel('dir', `/api/paiements/recu/${r.donnees.numero_recu}/whatsapp`, { methode: 'POST', corps: {} });
  assert.strictEqual(wa.statut, 200);
  assert.match(wa.donnees.lien, /^https:\/\/wa\.me\/221771234567\?text=/);
});

test('reçus : paiement d\'un mois passé daté d\'avant, liste par mois payé, plusieurs reçus en un PDF', async () => {
  const { mois } = (await appel('dir', '/api/paiements/mois')).donnees;
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  const passe = fiche.solde.mois.find((m) => m.exigible && m.reste > 0 && m.mois < mois[mois.length - 1]);
  const p = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: fiche.inscription.id, type: 'mensualite', mois: [passe.mois], montant: 100, mode: 'especes', date_paiement: passe.mois } });
  assert.strictEqual(p.statut, 201, JSON.stringify(p.donnees));
  const l = (await appel('dir', `/api/paiements/recus?mois=${passe.mois}`)).donnees.recus;
  const r = l.find((x) => x.numero_recu === p.donnees.numero_recu);
  assert.ok(r, 'reçu trouvé par le mois payé');
  assert.strictEqual(r.date_paiement, passe.mois);
  const autre = l.find((x) => x.numero_recu !== p.donnees.numero_recu) || r;
  const pdf = await appel('dir', `/api/paiements/recus.pdf?numeros=${p.donnees.numero_recu},${autre.numero_recu}`);
  assert.strictEqual(pdf.statut, 200);
  assert.strictEqual(pdf.donnees.subarray(0, 4).toString(), '%PDF');
  assert.strictEqual((await appel('dir', '/api/paiements/recus.pdf?numeros=')).statut, 400);
  assert.ok((await appel('dir', '/api/paiements/recus?q=' + encodeURIComponent(p.donnees.numero_recu))).donnees.recus.length === 1);
});

test('contacts des parents : export Excel et PDF, réservé à la directrice', async () => {
  for (const f of ['contacts.xlsx', 'contacts.pdf', 'contacts.pdf?sans_numero=1', `contacts.pdf?classe_id=${classe.id}`]) {
    assert.strictEqual((await appel('dir', `/api/exports/${f}`)).statut, 200, f);
  }
  assert.ok([401, 403].includes((await appel('ens', '/api/exports/contacts.pdf')).statut));
});

test('formules de paiement : étalement (déc. → mai) ou sans étalement (jusqu\'en juin), rien en juillet', async () => {
  const fiche0 = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  const { mensualite: mens, reduction: red } = fiche0.inscription;
  const duDe = (f, mm) => f.solde.mois.find((m) => m.mois.slice(5, 7) === mm);
  // Sans étalement : la mensualité d'octobre à juin, rien en juillet
  let r = await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { formule: 'normale' } });
  assert.strictEqual(r.statut, 200, JSON.stringify(r.donnees));
  let f = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  const exige = (mm) => duDe(f, mm) && duDe(f, mm).exigible;
  if (exige('06')) assert.strictEqual(duDe(f, '06').du, mens - red);
  if (exige('07')) assert.strictEqual(duDe(f, '07').du, 0, 'rien en juillet');
  // Étalement : la mensualité jusqu'en novembre, puis la mensualité étalée de décembre à mai, rien en juin
  r = await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { formule: 'etalement', mensualite_etalement: mens + 2000, motif_modification: 'Étalement' } });
  assert.strictEqual(r.statut, 200, JSON.stringify(r.donnees));
  f = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.strictEqual(f.inscription.formule, 'etalement');
  if (exige('11')) assert.strictEqual(duDe(f, '11').du, mens - red);
  for (const mm of ['12', '01', '05']) if (exige(mm)) assert.strictEqual(duDe(f, mm).du, mens + 2000 - red, mm);
  if (exige('06')) assert.strictEqual(duDe(f, '06').du, 0, 'rien en juin avec l\'étalement');
  // Même calcul côté base de données (situation du mois)
  const dec = f.solde.mois.find((m) => m.mois.slice(5, 7) === '12');
  if (dec && dec.exigible) {
    const s = (await appel('dir', `/api/paiements/statut?mois=${dec.mois}`)).donnees.liste.find((x) => x.eleve_id === eleveId);
    assert.strictEqual(s.du, mens + 2000 - red);
  }
  const h = (await appel('dir', `/api/eleves/${eleveId}/modifications`)).donnees;
  assert.ok(h[0].changements.some((c) => c.champ === 'Formule de paiement' && c.apres === 'Étalement'), JSON.stringify(h[0]));
  // Retour à la formule normale pour la suite des tests
  await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { formule: 'normale' } });
});

test('inscription réglée hors application, puis reliquat saisi à la main (donné + reste) et figurant sur le reçu', async () => {
  // Frais d'inscription marqués « réglés » : plus dus, sans paiement ajouté
  const avantPaie = (await appel('dir', '/api/paiements')).donnees.paiements.length;
  let r = await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { inscription_reglee: true } });
  assert.strictEqual(r.statut, 200, JSON.stringify(r.donnees));
  let f = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.strictEqual(f.solde.inscriptionFrais.reste, 0);
  assert.strictEqual(f.solde.inscriptionFrais.reglee, true);
  assert.strictEqual((await appel('dir', '/api/paiements')).donnees.paiements.length, avantPaie, 'aucun paiement ajouté');
  const restes = (await appel('dir', '/api/paiements/restes')).donnees.liste.find((x) => x.eleve_id === eleveId);
  assert.ok(!restes || !restes.autres.some((a) => a.type === 'inscription'));
  // Reliquat : le parent donne 3 000, il restera 4 000 => reliquat = déjà versé + 3 000 + 4 000
  const deja = f.solde.annexes.reliquat.verse;
  const reliquat0 = f.solde.annexes.reliquat.du;
  const p = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: f.inscription.id, type: 'reliquat', montant: 3000, reliquat_reste: 4000, mode: 'especes' } });
  assert.strictEqual(p.statut, 201, JSON.stringify(p.donnees));
  f = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.deepStrictEqual([f.solde.annexes.reliquat.du, f.solde.annexes.reliquat.verse, f.solde.annexes.reliquat.reste], [deja + 7000, deja + 3000, 4000]);
  const h = (await appel('dir', `/api/eleves/${eleveId}/modifications`)).donnees;
  assert.ok(h[0].changements.some((c) => c.champ === 'Reliquat'), JSON.stringify(h[0]));
  // Le reçu indique le reliquat restant
  const buf = (await appel('dir', `/api/paiements/recu/${p.donnees.numero_recu}.pdf`)).donnees;
  assert.strictEqual(buf.subarray(0, 4).toString(), '%PDF');
  // Nettoyage : paiement annulé, reliquat et inscription remis comme avant
  const paie = (await appel('dir', `/api/paiements?q=${p.donnees.numero_recu}`)).donnees.paiements[0];
  await appel('dir', `/api/paiements/${paie.id}/annuler`, { methode: 'POST', corps: { motif: 'test' } });
  await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { inscription_reglee: false, reliquat: reliquat0 } });
});

test('reliquats : avances (mois payés en partie), reliquat et autres frais, total par élève', async () => {
  const d = (await appel('dir', '/api/paiements/restes')).donnees;
  assert.ok(d.liste.length > 0);
  for (const x of d.liste) {
    assert.ok(x.total > 0);
    assert.strictEqual(x.total, x.mois.reduce((t, m) => t + m.reste, 0) + x.autres.reduce((t, a) => t + a.reste, 0));
  }
  // L'élève de test a un reliquat et des mois payés en partie : il est dans la liste avec le détail
  const moi = d.liste.find((x) => x.eleve_id === eleveId);
  assert.ok(moi, 'élève de test présent');
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.strictEqual(moi.reliquat, fiche.solde.annexes.reliquat.reste);
  const echusImpayes = fiche.solde.mois.filter((m) => m.echu && m.reste > 0).reduce((t, m) => t + m.reste, 0);
  assert.strictEqual(moi.total_mois, echusImpayes);
  assert.ok((await appel('dir', '/api/paiements/restes?q=' + encodeURIComponent(moi.nom))).donnees.liste.some((x) => x.eleve_id === eleveId));
  for (const f of ['restes.xlsx', 'restes.pdf']) assert.strictEqual((await appel('dir', `/api/exports/${f}`)).statut, 200, f);
  // Seuls les mois passés sont dus : ni le mois en cours, ni les mois à venir
  const ceMois = new Date().toISOString().slice(0, 7) + '-01';
  assert.ok(d.liste.every((x) => x.mois.every((m) => m.mois < ceMois)), 'reliquats : mois passés seulement');
  const imp = (await appel('dir', '/api/paiements/impayes')).donnees;
  assert.ok((imp.liste || imp).every((x) => x.mois < ceMois), 'impayés : mois passés seulement');
});

test('journal des paiements : recherche par prénom puis nom, sans accents', async () => {
  const tous = (await appel('dir', '/api/paiements')).donnees.paiements;
  assert.ok(tous.length > 0);
  const x = tous[0];
  const sansAcc = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const q of [`${x.prenom} ${x.nom}`, `${x.nom} ${x.prenom}`, sansAcc(`${x.prenom} ${x.nom}`).toUpperCase(), x.matricule, x.numero_recu]) {
    const r = (await appel('dir', '/api/paiements?q=' + encodeURIComponent(q))).donnees.paiements;
    assert.ok(r.some((p) => p.id === x.id), `recherche « ${q} »`);
  }
});

test('factures de mensualité du mois : aperçu, arriérés et PDF', async () => {
  const { mois, echus } = (await appel('dir', '/api/paiements/mois')).donnees;
  const m = echus[echus.length - 1] || mois[0];
  const ap = await appel('dir', `/api/paiements/factures?mois=${m}&classe_id=${classe.id}`);
  assert.strictEqual(ap.statut, 200, JSON.stringify(ap.donnees));
  assert.ok(ap.donnees.nb > 0);
  for (const x of ap.donnees.liste) assert.strictEqual(x.total, Math.max(0, x.du - x.verse) + x.total_arrieres + x.total_autres);
  const imp = (await appel('dir', `/api/paiements/factures?mois=${m}&classe_id=${classe.id}&impayes=1`)).donnees;
  assert.ok(imp.liste.every((x) => x.total > 0) && imp.nb <= ap.donnees.nb);
  const f = await appel('dir', `/api/paiements/factures.pdf?mois=${m}&classe_id=${classe.id}`);
  assert.strictEqual(f.statut, 200);
  assert.strictEqual(f.donnees.subarray(0, 4).toString(), '%PDF');
  assert.strictEqual((await appel('dir', '/api/paiements/factures?mois=2031-01-01')).statut, 400);
  // Mois en retard cochés : aucun, un seul, ou tous (par défaut)
  const dernier = mois[mois.length - 1];
  const tous = (await appel('dir', `/api/paiements/factures?mois=${dernier}&classe_id=${classe.id}`)).donnees.liste;
  const aucun = (await appel('dir', `/api/paiements/factures?mois=${dernier}&classe_id=${classe.id}&retard=aucun`)).donnees.liste;
  const un = (await appel('dir', `/api/paiements/factures?mois=${dernier}&classe_id=${classe.id}&retard=${mois[mois.length - 2]}`)).donnees.liste;
  assert.ok(tous.some((x) => x.total_arrieres > 0), 'il y a des arriérés');
  assert.ok(aucun.every((x) => x.total_arrieres === 0));
  for (const x of un) assert.ok(x.total_arrieres <= tous.find((t) => t.eleve_id === x.eleve_id).total_arrieres);
  assert.ok(un.some((x) => x.total_arrieres > 0));
  assert.strictEqual((await appel('dir', `/api/paiements/factures.pdf?mois=${dernier}&classe_id=${classe.id}&retard=${mois[0]},${mois[1]}`)).statut, 200);
  // Élèves cochés seulement
  const deux = ap.donnees.liste.slice(0, 2).map((x) => x.eleve_id);
  const sel = (await appel('dir', `/api/paiements/factures?mois=${m}&eleve_ids=${deux.join(',')}`)).donnees;
  assert.deepStrictEqual(sel.liste.map((x) => x.eleve_id).sort(), [...deux].sort());
  assert.strictEqual((await appel('dir', `/api/paiements/factures.pdf?mois=${m}&eleve_ids=${deux.join(',')}`)).statut, 200);
  assert.strictEqual((await appel('dir', `/api/paiements/factures?mois=${m}&eleve_ids=abc`)).statut, 400);
});

test('reliquat, fournitures et uniforme : dus, encaissés, sur la facture du mois', async () => {
  const put = await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { reliquat: 12000, fournitures: 15000, uniforme: 8000 } });
  assert.strictEqual(put.statut, 200, JSON.stringify(put.donnees));
  let fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.deepStrictEqual([fiche.solde.annexes.reliquat.reste, fiche.solde.annexes.fournitures.reste, fiche.solde.annexes.uniforme.reste], [12000, 15000, 8000]);
  const trop = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: fiche.inscription.id, type: 'uniforme', montant: 9000, mode: 'especes' } });
  assert.strictEqual(trop.statut, 400, 'pas plus que le reste dû');
  const p = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: fiche.inscription.id, type: 'fournitures', montant: 5000, mode: 'wave' } });
  assert.strictEqual(p.statut, 201, JSON.stringify(p.donnees));
  fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.strictEqual(fiche.solde.annexes.fournitures.reste, 10000);
  const recu = await appel('dir', `/api/paiements/recu/${p.donnees.numero_recu}.pdf`);
  assert.strictEqual(recu.statut, 200);
  const { mois } = (await appel('dir', '/api/paiements/mois')).donnees;
  const f = (await appel('dir', `/api/paiements/factures?mois=${mois[0]}&eleve_id=${eleveId}`)).donnees;
  assert.strictEqual(f.liste[0].total_autres, 12000 + 10000 + 8000);
});

test('modifier la facture du mois d\'un seul élève, puis la rétablir', async () => {
  const { mois } = (await appel('dir', '/api/paiements/mois')).donnees;
  const ed = (await appel('dir', `/api/paiements/factures/edition?mois=${mois[0]}&eleve_id=${eleveId}`)).donnees;
  assert.ok(ed.auto.length >= 1 && ed.modifiee === null, JSON.stringify(ed));
  const fourn = ed.auto.find((l) => l.cle === 'annexe:fournitures');
  assert.strictEqual(fourn.verse, 5000);
  // Fournitures ramenées à 9 000 (avance 5 000 reprise des paiements), ligne « Transport » ajoutée, une ligne retirée
  const lignes = ed.auto.filter((l) => l.cle !== 'annexe:uniforme').map((l) => (l.cle === 'annexe:fournitures' ? { ...l, montant: 9000, verse: 0 } : l));
  lignes.push({ cle: null, libelle: 'Transport', montant: 3000, verse: 1000 });
  const r = await appel('dir', '/api/paiements/factures/edition', { methode: 'PUT', corps: { mois: ed.mois, inscription_id: ed.inscription_id, lignes, note: 'Payer en deux fois', motif: 'Arrangement', date_limite: '2026-11-10' } });
  assert.strictEqual(r.statut, 200, JSON.stringify(r.donnees));
  const ed2 = (await appel('dir', `/api/paiements/factures/edition?mois=${mois[0]}&eleve_id=${eleveId}`)).donnees;
  assert.strictEqual(ed2.modifiee.lignes.find((l) => l.cle === 'annexe:fournitures').verse, 5000);
  assert.ok(!ed2.modifiee.lignes.some((l) => l.cle === 'annexe:uniforme'));
  const attendu = ed2.modifiee.lignes.reduce((t, l) => t + Math.max(0, l.montant - l.verse), 0);
  assert.strictEqual(ed2.total, attendu);
  const liste = (await appel('dir', `/api/paiements/factures?mois=${mois[0]}&eleve_id=${eleveId}`)).donnees;
  assert.ok(liste.liste[0].modifiee && liste.liste[0].total === attendu);
  assert.strictEqual((await appel('dir', `/api/paiements/factures.pdf?mois=${mois[0]}&eleve_id=${eleveId}`)).statut, 200);
  // Refus : avance plus grande que le montant
  const mauvais = await appel('dir', '/api/paiements/factures/edition', { methode: 'PUT', corps: { mois: ed.mois, inscription_id: ed.inscription_id, lignes: [{ libelle: 'X', montant: 10, verse: 50 }] } });
  assert.strictEqual(mauvais.statut, 400);
  // Rétablir
  await appel('dir', `/api/paiements/factures/edition?mois=${ed.mois}&inscription_id=${ed.inscription_id}`, { methode: 'DELETE' });
  assert.strictEqual((await appel('dir', `/api/paiements/factures/edition?mois=${mois[0]}&eleve_id=${eleveId}`)).donnees.modifiee, null);
  // Les enseignants n'y ont pas accès
  assert.ok([401, 403].includes((await appel('ens', `/api/paiements/factures/edition?mois=${mois[0]}&eleve_id=${eleveId}`)).statut));
});

test('envoyer la facture du mois et la facture d\'inscription au parent par WhatsApp', async () => {
  const { mois } = (await appel('dir', '/api/paiements/mois')).donnees;
  const r = await appel('dir', '/api/paiements/factures/whatsapp', { methode: 'POST', corps: { mois: mois[0], eleve_ids: [eleveId] } });
  assert.strictEqual(r.statut, 200, JSON.stringify(r.donnees));
  const m = r.donnees.messages[0];
  assert.strictEqual(m.type, 'facture');
  assert.match(m.contenu, /facture de/);
  // Le message contient un lien signé vers la facture PDF, consultable sans compte
  const lien = new URL(m.contenu.match(/https?:\/\/\S+/)[0]);
  const f = await fetch(base + lien.pathname + lien.search);
  assert.strictEqual(f.status, 200);
  assert.strictEqual(Buffer.from(await f.arrayBuffer()).subarray(0, 4).toString(), '%PDF');
  assert.strictEqual((await fetch(base + lien.pathname + '?s=faux')).status, 403);
  assert.strictEqual((await fetch(base + lien.pathname.replace(/\/\d+$/, '/999999') + lien.search)).status, 403, 'pas la facture d\'un autre élève');
  assert.strictEqual((await appel('dir', '/api/paiements/factures/whatsapp', { methode: 'POST', corps: { mois: mois[0], eleve_ids: [] } })).statut, 400);
  // Facture d'inscription
  const ins = await appel('dir', `/api/eleves/${eleveId}/facture-inscription/whatsapp`, { methode: 'POST', corps: {} });
  assert.strictEqual(ins.statut, 200, JSON.stringify(ins.donnees));
  const lien2 = new URL(ins.donnees.contenu.match(/https?:\/\/\S+/)[0]);
  assert.strictEqual((await fetch(base + lien2.pathname + lien2.search)).status, 200);
});

test('rappels WhatsApp : aperçu, envoi manuel et historique', async () => {
  const mois = (await appel('dir', '/api/paiements/mois')).donnees.mois[0];
  const ap = await appel('dir', '/api/whatsapp/rappels/apercu', { methode: 'POST', corps: { mois, impayes_seulement: true } });
  assert.strictEqual(ap.statut, 200);
  const nomEcole = (await appel('dir', '/api/parametres')).donnees.nom_ecole;
  assert.ok(ap.donnees.every((m) => m.texte.includes(nomEcole) && !/\{\w+\}/.test(m.texte)), 'nom de l\'école inséré, aucune variable restante');
  assert.ok(!ap.donnees.some((m) => m.eleve_id === eleveId), 'un élève à jour ne reçoit pas de rappel');
  const env = await appel('dir', '/api/whatsapp/rappels/envoyer', { methode: 'POST', corps: { mois, classe_id: classe.id, manuel: true } });
  assert.strictEqual(env.statut, 200);
  assert.ok(env.donnees.every((m) => m.statut === 'a_envoyer' && m.lien.startsWith('https://wa.me/')));
  const ann = await appel('dir', '/api/whatsapp/annonce', { methode: 'POST', corps: { cible: 'classe', classe_id: classe.id, texte: 'Bonjour {nom_parent}, réunion pour {nom_eleve}.', apercu: true } });
  assert.strictEqual(ann.statut, 200);
  assert.ok(ann.donnees.length >= 1);
});

test('rappel automatique : exécuté une seule fois par mois', async () => {
  const rappels = require('../src/services/rappels');
  const { query } = require('../src/db');
  const mois = (await appel('dir', '/api/paiements/mois')).donnees.mois[0];
  await query('DELETE FROM rappels_executions WHERE mois = $1', [mois]);
  const p = (await appel('dir', '/api/parametres')).donnees;
  const jour = rappels.dateRappel(mois, p);
  const a = await rappels.tacheQuotidienne(jour);
  const b = await rappels.tacheQuotidienne(jour);
  assert.strictEqual(a.length, 1);
  assert.strictEqual(b.length, 0);
  assert.ok(rappels.dateLimite(mois, p) > jour);
  // Facture d'un mois passé (élève en retard) : prochaine date limite à venir
  const q = { date_limite_jour: 5 };
  // La facture d'un mois se paie avant le 05 du mois suivant
  assert.deepStrictEqual(rappels.limiteFacture('2026-10-01', q, '2026-10-03'), { limite: '2026-11-05', enRetard: false });
  assert.deepStrictEqual(rappels.limiteFacture('2026-11-01', q, '2026-11-03'), { limite: '2026-12-05', enRetard: false });
  assert.deepStrictEqual(rappels.limiteFacture('2026-10-01', q, '2026-11-05'), { limite: '2026-11-05', enRetard: false });
  assert.deepStrictEqual(rappels.limiteFacture('2026-10-01', q, '2026-11-20'), { limite: '2026-12-05', enRetard: true });
  assert.deepStrictEqual(rappels.limiteFacture('2026-12-01', q, '2027-01-02'), { limite: '2027-01-05', enRetard: false });
  // Nettoyage : laisse le vrai rappel du mois se déclencher normalement.
  await query('DELETE FROM rappels_executions WHERE mois = $1', [mois]);
  await query("DELETE FROM messages WHERE mois = $1 AND envoye_par IS NULL", [mois]);
});

test('appel, notes, bulletins, exports et cartes', async () => {
  const appelJour = (await appel('dir', `/api/presences/appel?classe_id=${classe.id}`)).donnees;
  // On remet tout le monde présent, puis on marque un absent : il doit être notifié une fois.
  const tousPresents = appelJour.eleves.map((x) => ({ inscription_id: x.inscription_id, statut: 'present' }));
  await appel('dir', '/api/presences/appel', { methode: 'POST', corps: { classe_id: classe.id, presences: tousPresents } });
  const presences = appelJour.eleves.map((x, i) => ({ inscription_id: x.inscription_id, statut: i === 0 ? 'absent' : 'present' }));
  const r = await appel('dir', '/api/presences/appel', { methode: 'POST', corps: { classe_id: classe.id, presences, notifier: true } });
  assert.strictEqual(r.statut, 200);
  assert.strictEqual(r.donnees.messages.length, 1);
  const r2 = await appel('dir', '/api/presences/appel', { methode: 'POST', corps: { classe_id: classe.id, presences, notifier: true } });
  assert.strictEqual(r2.donnees.messages.length, 0, 'pas de seconde notification pour la même absence');

  const saisie = (await appel('dir', `/api/notes/saisie?classe_id=${classe.id}&periode=2`)).donnees;
  const notes = saisie.eleves.flatMap((x, i) => saisie.matieres.map((m) => ({ inscription_id: x.inscription_id, matiere_id: m.id, note: (i % 10) })));
  assert.strictEqual((await appel('dir', '/api/notes/saisie', { methode: 'POST', corps: { classe_id: classe.id, periode: 2, notes } })).statut, 200);
  const res = (await appel('dir', `/api/notes/resultats?classe_id=${classe.id}&periode=2`)).donnees;
  assert.ok(res.lignes.every((l) => l.rang >= 1));
  const hors = await appel('dir', '/api/notes/saisie', { methode: 'POST', corps: { classe_id: classe.id, periode: 2, notes: [{ ...notes[0], note: 99 }] } });
  assert.strictEqual(hors.statut, 400);

  for (const c of [`/api/notes/bulletins.pdf?classe_id=${classe.id}&periode=2`, `/api/notes/bulletins.pdf?classe_id=${classe.id}&periode=0`,
    '/api/exports/eleves.xlsx', '/api/exports/eleves.pdf', '/api/exports/impayes.pdf', '/api/exports/impayes.xlsx', '/api/exports/paiements.xlsx',
    '/api/exports/depenses.pdf', '/api/exports/personnel.xlsx', '/api/exports/presences.pdf', '/api/exports/statut.pdf',
    `/api/exports/classe.pdf?classe_id=${classe.id}`, `/api/exports/cartes.pdf?classe_id=${classe.id}`]) {
    const x = await appel('dir', c);
    assert.strictEqual(x.statut, 200, `${c} -> ${x.statut} ${x.type.includes('json') ? JSON.stringify(x.donnees) : ''}`);
  }
  const mat = (await appel('dir', '/api/classes')).donnees.find((c) => c.cycle === 'maternelle');
  assert.strictEqual((await appel('dir', `/api/notes/bulletins.pdf?classe_id=${mat.id}&periode=1`)).statut, 200);
});

test('deux espaces : l\'enseignant ne voit que sa classe et n\'accède pas à la gestion', async () => {
  await connecter('ens', 'enseignant', 'demo1234');
  const classesEns = (await appel('ens', '/api/classes')).donnees;
  assert.strictEqual(classesEns.length, 1);
  for (const c of ['/api/paiements', '/api/personnel/salaires', '/api/finances/bilan', '/api/finances/depenses', '/api/utilisateurs', '/api/whatsapp/historique']) {
    assert.strictEqual((await appel('ens', c)).statut, 403, c);
  }
  assert.strictEqual((await appel('ens', `/api/classes/${classe.id}`)).statut, 403);
  const eleves = (await appel('ens', '/api/eleves')).donnees;
  assert.ok(eleves.every((e) => e.classe_id === classesEns[0].id));
  assert.strictEqual((await appel('ens', `/api/presences/appel?classe_id=${classesEns[0].id}`)).statut, 200);
  // Le rôle secrétaire n'existe plus.
  const sec = await appel('dir', '/api/utilisateurs', { methode: 'POST', corps: { identifiant: 'x.sec', mot_de_passe: 'secret123', nom_complet: 'X', role: 'secretaire' } });
  assert.strictEqual(sec.statut, 400);
});

test('connexion : chaque compte entre par son espace', async () => {
  const essai = (identifiant, mdp, espace) => fetch(base + '/api/auth/connexion', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiant, mot_de_passe: mdp, espace }),
  }).then((r) => r.status);
  assert.strictEqual(await essai('enseignant', 'demo1234', 'direction'), 403);
  assert.strictEqual(await essai('enseignant', 'demo1234', 'enseignants'), 200);
  assert.strictEqual(await essai(config.admin.identifiant, config.admin.motDePasse, 'enseignants'), 403);
  assert.strictEqual(await essai(config.admin.identifiant, config.admin.motDePasse, 'direction'), 200);
});

test('inscription d\'un enseignant par lui-même, puis validation par la directrice', async () => {
  const publiques = await fetch(base + '/api/auth/classes').then((r) => r.json());
  const cible = publiques.find((c) => c.nom === 'CM1');
  assert.ok(cible && !('effectif' in cible), 'liste publique des classes sans données d\'élèves');
  const id = `test.prof${Date.now() % 100000}`;
  const inscrire = (corps) => fetch(base + '/api/auth/inscription-enseignant', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
  });
  const { query, one } = require('../src/db');
  const ancienTitulaire = (await one('SELECT enseignant_id FROM classes WHERE id = $1', [cible.id])).enseignant_id;
  const corps = { prenom: 'Awa', nom: 'Test', telephone: '77 111 22 33', identifiant: id, mot_de_passe: 'secret123', classe_id: cible.id };
  assert.strictEqual((await inscrire({ ...corps, telephone: '12' })).status, 400);
  assert.strictEqual((await inscrire(corps)).status, 201);
  assert.strictEqual((await inscrire(corps)).status, 409, 'identifiant déjà pris');
  const connexion = () => fetch(base + '/api/auth/connexion', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiant: id, mot_de_passe: 'secret123', espace: 'enseignants' }),
  });
  const avant = await connexion();
  assert.strictEqual(avant.status, 403);
  assert.match((await avant.json()).erreur, /attente/);
  const demande = (await appel('dir', '/api/utilisateurs')).donnees.find((u) => u.identifiant === id);
  assert.ok(demande.en_attente && demande.classe_demandee === cible.id);
  assert.strictEqual((await appel('ens', `/api/utilisateurs/${demande.id}/valider`, { methode: 'POST', corps: {} })).statut, 403);
  assert.strictEqual((await appel('dir', `/api/utilisateurs/${demande.id}/valider`, { methode: 'POST', corps: {} })).statut, 200);
  const apres = await connexion();
  assert.strictEqual(apres.status, 200);
  sessions.prof = apres.headers.get('set-cookie').split(';')[0];
  const sesClasses = (await appel('prof', '/api/classes')).donnees;
  assert.deepStrictEqual(sesClasses.map((c) => c.id), [cible.id], 'l\'enseignant voit uniquement sa classe');
  // Une demande refusée disparaît.
  const id2 = id + 'b';
  assert.strictEqual((await inscrire({ ...corps, identifiant: id2 })).status, 201);
  const d2 = (await appel('dir', '/api/utilisateurs')).donnees.find((u) => u.identifiant === id2);
  assert.strictEqual((await appel('dir', `/api/utilisateurs/${d2.id}/refuser`, { methode: 'POST', corps: {} })).statut, 200);
  assert.ok(!(await appel('dir', '/api/utilisateurs')).donnees.some((u) => u.identifiant === id2));
  // Nettoyage : la classe retrouve son titulaire, le compte et la fiche de test sont supprimés.
  const u = (await appel('dir', '/api/utilisateurs')).donnees.find((x) => x.identifiant === id);
  await query('UPDATE classes SET enseignant_id = $1 WHERE id = $2', [ancienTitulaire, cible.id]);
  await appel('dir', `/api/utilisateurs/${u.id}`, { methode: 'DELETE' });
  await query('DELETE FROM personnel WHERE id = $1', [u.personnel_id]);
});

test('certificats de scolarité : données préremplies et PDF 2 par page', async () => {
  const d = (await appel('dir', `/api/certificats/donnees?classe_id=${classe.id}`)).donnees;
  assert.ok(d.length > 0 && d[0].eleve && d[0].annee && d[0].date);
  assert.match(d[0].classe, /classe de|la /);
  const pdfUn = await appel('dir', '/api/certificats/pdf', { methode: 'POST', corps: { certificats: [d[0]] } });
  assert.strictEqual(pdfUn.statut, 200);
  assert.strictEqual(pdfUn.donnees.subarray(0, 4).toString(), '%PDF');
  const vierge = await appel('dir', '/api/certificats/pdf', { methode: 'POST', corps: { certificats: [] } });
  assert.strictEqual(vierge.statut, 200);
  assert.strictEqual((await appel('ens', `/api/certificats/donnees?classe_id=${classe.id}`)).statut, 403, 'réservé à la directrice');
});

test('suppression d\'un compte utilisateur', async () => {
  const cree = await appel('dir', '/api/utilisateurs', { methode: 'POST', corps: { identifiant: 'test.suppr', mot_de_passe: 'secret123', nom_complet: 'Test', role: 'enseignant', personnel_id: classe.enseignant_id } });
  assert.strictEqual(cree.statut, 201, JSON.stringify(cree.donnees));
  assert.strictEqual((await appel('dir', `/api/utilisateurs/${cree.donnees.id}`, { methode: 'DELETE' })).statut, 200);
  const liste = (await appel('dir', '/api/utilisateurs')).donnees;
  assert.ok(!liste.some((u) => u.identifiant === 'test.suppr'));
  const moi = (await appel('dir', '/api/auth/moi')).donnees.utilisateur;
  assert.strictEqual((await appel('dir', `/api/utilisateurs/${moi.id}`, { methode: 'DELETE' })).statut, 400, 'pas de suppression de son propre compte');
  assert.strictEqual((await appel('ens', `/api/utilisateurs/${moi.id}`, { methode: 'DELETE' })).statut, 403, 'réservé à la directrice');
});

test('corrections de la revue : décisions, mois de paiement, données cachées aux enseignants, essais de connexion', async () => {
  // Décisions de fin d'année (la route était masquée par /:id)
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  const dec = await appel('dir', '/api/annees/decisions', { methode: 'PUT', corps: { decisions: [{ inscription_id: fiche.inscription.id, decision: 'en_cours' }] } });
  assert.strictEqual(dec.statut, 200, JSON.stringify(dec.donnees));
  // Mois de paiement : un jour quelconque du mois compte pour ce mois ; hors année refusé
  const s = fiche.solde.mois.find((m) => m.exigible && m.reste > 0);
  const jourDuMois = s.mois.slice(0, 8) + '17';
  const p = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: fiche.inscription.id, mois: [jourDuMois], montant: s.reste, mode: 'especes' } });
  assert.strictEqual(p.statut, 201, JSON.stringify(p.donnees));
  const apres = (await appel('dir', `/api/eleves/${eleveId}`)).donnees.solde.mois.find((m) => m.mois === s.mois);
  assert.strictEqual(apres.statut, 'paye');
  const hors = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: fiche.inscription.id, mois: ['2031-03-01'], montant: 10, mode: 'especes' } });
  assert.strictEqual(hors.statut, 400);
  // Les enseignants ne voient pas les tarifs ni les réductions
  const liste = (await appel('ens', '/api/eleves')).donnees;
  assert.ok(liste.length > 0 && liste.every((x) => !('mensualite' in x) && !('reduction' in x)));
  // Numéros de tous les pays (France, Côte d'Ivoire), puis retour au numéro sénégalais
  for (const [saisi, attendu] of [['+33 6 12 34 56 78', '+33612345678'], ['00225 07 07 12 34 56', '+2250707123456'], ['77 123 45 67', '+221771234567']]) {
    const r = await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { whatsapp: saisi } });
    assert.strictEqual(r.statut, 200, `${saisi} : ${JSON.stringify(r.donnees)}`);
    assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}`)).donnees.eleve.whatsapp, attendu);
  }
  assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { whatsapp: '+33 6 12' } })).statut, 400);
  // Numéro d'ordre dans la classe : dernier + 1, et la liste de classe suit cet ordre
  const cl = (await appel('dir', `/api/classes/${classe.id}`)).donnees;
  const numeros = cl.eleves.map((x) => x.numero);
  assert.ok(numeros.every((n, k) => k === 0 || n > numeros[k - 1]), 'liste triée par numéro d\'ordre');
  assert.strictEqual(cl.eleves.find((x) => x.id === eleveId).numero, Math.max(...numeros.filter((n) => n <= cl.eleves.find((x) => x.id === eleveId).numero)));
  // Élève sans numéro WhatsApp (registre papier) : accepté, mais exclu des envois
  const sansNum = await appel('dir', '/api/eleves', { methode: 'POST', corps: { nom: 'Sansnumero', prenom: 'Test', sexe: 'F', classe_id: classe.id } });
  assert.strictEqual(sansNum.statut, 201, JSON.stringify(sansNum.donnees));
  const moisR = (await appel('dir', '/api/paiements/mois')).donnees.mois[0];
  const apercu = (await appel('dir', '/api/whatsapp/rappels/apercu', { methode: 'POST', corps: { mois: moisR, impayes_seulement: false } })).donnees;
  assert.ok(!apercu.some((m) => m.eleve_id === sansNum.donnees.id), 'pas de rappel sans numéro');
  const { query: q2 } = require('../src/db');
  await q2('DELETE FROM eleves WHERE id = $1', [sansNum.donnees.id]);
  // Champ obligatoire vidé : 400 et non 500
  assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { prenom: '  ' } })).statut, 400);
  // 10 échecs de connexion : blocage (compté en base)
  const essai = () => fetch(base + '/api/auth/connexion', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifiant: `inconnu-${process.pid}`, mot_de_passe: 'x' }) });
  const statuts = [];
  for (let k = 0; k < 11; k++) statuts.push((await essai()).status);
  assert.strictEqual(statuts[0], 401);
  assert.strictEqual(statuts[10], 429);
  const { one } = require('../src/db');
  const n = await one('SELECT COUNT(*) AS n FROM echecs_connexion WHERE identifiant = $1', [`inconnu-${process.pid}`]);
  assert.ok(n.n >= 1, 'échecs comptés en base');
});

test('modification d\'un élève avec motif : historique avant → après', async () => {
  const avant = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  const r = await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { lieu_naissance: 'Thiès', reliquat: 4000, motif_modification: 'Erreur de saisie — demande du père' } });
  assert.strictEqual(r.statut, 200, JSON.stringify(r.donnees));
  const h = (await appel('dir', `/api/eleves/${eleveId}/modifications`)).donnees;
  assert.strictEqual(h[0].motif, 'Erreur de saisie — demande du père');
  const champs = h[0].changements.map((c) => c.champ);
  assert.ok(champs.includes('Lieu de naissance') && champs.includes('Reliquat'), JSON.stringify(h[0]));
  assert.strictEqual(h[0].changements.find((c) => c.champ === 'Lieu de naissance').avant, avant.eleve.lieu_naissance);
  // Rien de changé : pas de nouvelle ligne d'historique
  await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { lieu_naissance: 'Thiès' } });
  assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}/modifications`)).donnees.length, h.length);
});

test('cas social : coché par la directrice, filtré, caché aux enseignants', async () => {
  const r = await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { cas_social: true, cas_social_note: 'Orphelin de père' } });
  assert.strictEqual(r.statut, 200, JSON.stringify(r.donnees));
  const liste = (await appel('dir', '/api/eleves?cas_social=1')).donnees;
  assert.ok(liste.length >= 1 && liste.every((l) => l.cas_social), JSON.stringify(liste));
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees.eleve;
  assert.strictEqual(fiche.cas_social_note, 'Orphelin de père');
  const h = (await appel('dir', `/api/eleves/${eleveId}/modifications`)).donnees;
  assert.deepStrictEqual(h[0].changements.find((c) => c.champ === 'Cas social'), { champ: 'Cas social', avant: 'Non', apres: 'Oui' });
  // Hors des listes de paiement tant qu'il est « cas social »
  const { mois: lesMois } = (await appel('dir', '/api/paiements/mois')).donnees;
  const statut = (await appel('dir', `/api/paiements/statut?mois=${lesMois[0]}`)).donnees;
  assert.ok(!statut.liste.some((x) => x.eleve_id === eleveId), 'cas social absent de la situation du mois');
  assert.strictEqual((await appel('dir', `/api/paiements/factures/edition?mois=${lesMois[0]}&eleve_id=${eleveId}`)).statut, 404);
  const prof = await appel('ens', `/api/eleves/${eleveId}`);
  if (prof.statut === 200) assert.ok(!('cas_social' in prof.donnees.eleve) && !('cas_social_note' in prof.donnees.eleve));
  for (const l of (await appel('ens', '/api/eleves')).donnees) assert.ok(!('cas_social' in l));
  // Décoché : la note est effacée
  await appel('dir', `/api/eleves/${eleveId}`, { methode: 'PUT', corps: { cas_social: false } });
  assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}`)).donnees.eleve.cas_social_note, null);
  assert.ok((await appel('dir', `/api/paiements/statut?mois=${lesMois[0]}`)).donnees.liste.some((x) => x.eleve_id === eleveId), 'de retour dans la liste');
});

test('paiement avant inscription : élève en attente, payé, puis inscription finalisée', async () => {
  const { mois } = (await appel('dir', '/api/paiements/mois')).donnees;
  const r = await appel('dir', '/api/eleves', { methode: 'POST', corps: { nom: 'Attente', prenom: 'Moussa', sexe: 'M', classe_id: classe.id, en_attente: true, date_inscription: mois[0] } });
  assert.strictEqual(r.statut, 201, JSON.stringify(r.donnees));
  const id = r.donnees.id;
  // Hors des listes tant que l'inscription n'est pas finalisée
  assert.ok(!(await appel('dir', '/api/eleves')).donnees.some((x) => x.id === id));
  assert.ok((await appel('dir', '/api/eleves?statut=en_attente')).donnees.some((x) => x.id === id));
  // Paiement d'une mensualité avant l'inscription
  const p = await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: r.donnees.inscription_id, type: 'mensualite', mois: [mois[0]], montant: 1000, mode: 'especes' } });
  assert.strictEqual(p.statut, 201, JSON.stringify(p.donnees));
  let res = (await appel('dir', '/api/eleves/inscriptions/resume')).donnees;
  assert.strictEqual(res.attente.find((x) => x.id === id).verse, 1000);
  assert.ok(!(await appel('dir', `/api/paiements/statut?mois=${mois[0]}`)).donnees.liste.some((x) => x.eleve_id === id), 'pas dans la situation du mois');
  // Finalisation : il rejoint sa classe, le paiement est gardé
  const f = await appel('dir', `/api/eleves/${id}`, { methode: 'PUT', corps: { whatsapp: '77 555 44 33', finaliser: true, motif_modification: 'Inscription finalisée' } });
  assert.strictEqual(f.statut, 200, JSON.stringify(f.donnees));
  const fiche = (await appel('dir', `/api/eleves/${id}`)).donnees;
  assert.strictEqual(fiche.eleve.statut, 'actif');
  assert.strictEqual(fiche.solde.mois[0].verse, 1000);
  assert.ok((await appel('dir', `/api/paiements/statut?mois=${mois[0]}`)).donnees.liste.some((x) => x.eleve_id === id));
  const h = (await appel('dir', `/api/eleves/${id}/modifications`)).donnees;
  assert.ok(h[0].changements.some((c) => c.champ === 'Inscription' && c.apres === 'Finalisée'));
  res = (await appel('dir', '/api/eleves/inscriptions/resume?jours=366')).donnees;
  assert.ok(!res.attente.some((x) => x.id === id) && res.nouveaux.some((x) => x.id === id));
  await appel('dir', '/api/eleves/supprimer', { methode: 'POST', corps: { ids: [id], avec_paiements: true } });
});

test('suppression d\'élèves sélectionnés (avec confirmation s\'ils ont des paiements)', async () => {
  const creer = async (nom) => (await appel('dir', '/api/eleves', { methode: 'POST', corps: { nom, prenom: 'Test', sexe: 'M', classe_id: classe.id } })).donnees;
  const a = await creer('Asupprimer'); const b = await creer('Bsupprimer');
  await appel('dir', '/api/paiements', { methode: 'POST', corps: { inscription_id: b.inscription_id, type: 'autre', montant: 500, mode: 'especes' } });
  const r1 = await appel('dir', '/api/eleves/supprimer', { methode: 'POST', corps: { ids: [a.id, b.id] } });
  assert.strictEqual(r1.statut, 409, 'demande de confirmation pour l\'élève qui a des paiements');
  assert.deepStrictEqual(r1.donnees.avec_paiements.map((x) => x.id), [b.id]);
  assert.strictEqual((await appel('dir', `/api/eleves/${a.id}`)).statut, 200, 'rien supprimé sans confirmation');
  const r2 = await appel('dir', '/api/eleves/supprimer', { methode: 'POST', corps: { ids: [a.id, b.id], avec_paiements: true } });
  assert.strictEqual(r2.statut, 200); assert.strictEqual(r2.donnees.supprimes, 2);
  assert.strictEqual((await appel('dir', `/api/eleves/${b.id}`)).statut, 404);
  assert.strictEqual((await appel('ens', '/api/eleves/supprimer', { methode: 'POST', corps: { ids: [eleveId] } })).statut, 403);
});

test('archivage puis réinscription', async () => {
  assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}/archiver`, { methode: 'POST', corps: { motif: 'Déménagement' } })).statut, 200);
  const archives = (await appel('dir', '/api/eleves?statut=archive')).donnees;
  assert.ok(archives.some((e) => e.id === eleveId));
  assert.strictEqual((await appel('dir', `/api/eleves/${eleveId}/reinscrire`, { methode: 'POST', corps: { classe_id: classe.id } })).statut, 200);
  const fiche = (await appel('dir', `/api/eleves/${eleveId}`)).donnees;
  assert.strictEqual(fiche.eleve.statut, 'actif');
  // Nettoyage
  const { query } = require('../src/db');
  await query('DELETE FROM messages WHERE eleve_id = $1', [eleveId]);
  await query('DELETE FROM eleves WHERE id = $1', [eleveId]);
});

test('passage en classe supérieure (aperçu) : GS → CI → CP', async () => {
  const annees = (await appel('dir', '/api/annees')).donnees;
  const active = annees.find((a) => a.active);
  let suivante = annees.find((a) => a.date_debut > active.date_debut);
  if (!suivante) {
    const a = Number(active.libelle.slice(0, 4)) + 1;
    suivante = (await appel('dir', '/api/annees', { methode: 'POST', corps: { libelle: `${a}-${a + 1}`, date_debut: `${a}-10-01`, date_fin: `${a + 1}-07-31` } })).donnees;
  }
  const ap = (await appel('dir', `/api/annees/${suivante.id}/passage/apercu`, { methode: 'POST', corps: {} })).donnees;
  const cm2 = ap.plan.filter((p) => p.classe.startsWith('CM2') && p.decision === 'admis');
  assert.ok(cm2.every((p) => p.action === 'fin_cycle'));
  const ps = ap.plan.find((p) => p.classe.startsWith('Petite') && p.action === 'passe');
  if (ps) assert.strictEqual(ps.niveau_cible, 'Moyenne Section');
  const gs = ap.plan.find((p) => p.classe.startsWith('Grande') && p.action === 'passe');
  if (gs) assert.strictEqual(gs.niveau_cible, 'CI', 'la Grande Section passe au CI');
  const ci = ap.plan.find((p) => p.classe === 'CI' && p.action === 'passe');
  if (ci) assert.strictEqual(ci.niveau_cible, 'CP', 'le CI passe au CP');
});

test('Bonjour le matin, Bonsoir à partir de 14 h (heure de Dakar)', () => {
  const { remplir } = require('../src/utils');
  assert.strictEqual(remplir('Bonjour {nom_parent},', { nom_parent: 'Awa' }, new Date('2026-10-30T09:30:00Z')), 'Bonjour Awa,');
  assert.strictEqual(remplir('Bonjour {nom_parent},', { nom_parent: 'Awa' }, new Date('2026-10-30T14:05:00Z')), 'Bonsoir Awa,');
  assert.strictEqual(remplir('Bonsoir', {}, new Date('2026-10-30T07:00:00Z')), 'Bonjour');
  assert.strictEqual(remplir('{salutation} !', {}, new Date('2026-10-30T19:00:00Z')), 'Bonsoir !');
  assert.strictEqual(remplir('Merci, Bonjour', {}, new Date('2026-10-30T19:00:00Z')), 'Merci, Bonjour', 'seulement au début');
});

test('informations aux parents : création, PDF (1 et 2 par feuille), modification, suppression', async () => {
  const r = await appel('dir', '/api/communiques', { methode: 'POST', corps: { type: 'fete', titre: 'Fête de fin d\'année', texte: 'Chers parents,\n\nGrande fête à l\'école ! 🎉', date_evenement: '2027-06-26', heure: '15 h', lieu: 'Cour de l\'école', coupon: true } });
  assert.strictEqual(r.statut, 201, JSON.stringify(r.donnees));
  const id = r.donnees.id;
  for (const n of [1, 2]) {
    const f = await appel('dir', `/api/communiques/${id}/pdf?par_page=${n}`);
    assert.strictEqual(f.statut, 200);
    assert.strictEqual(f.donnees.subarray(0, 4).toString(), '%PDF');
  }
  assert.strictEqual((await appel('dir', `/api/communiques/${id}`, { methode: 'PUT', corps: { type: 'vacances', titre: 'Vacances', texte: 'Bonnes vacances', date_evenement: '2027-07-01', date_fin: '2027-06-01' } })).statut, 400, 'fin avant début');
  assert.strictEqual((await appel('dir', `/api/communiques/${id}`, { methode: 'PUT', corps: { type: 'vacances', titre: 'Vacances', texte: 'Bonnes vacances' } })).statut, 200);
  assert.strictEqual((await appel('dir', `/api/communiques/${id}`)).donnees.titre, 'Vacances');
  assert.strictEqual((await appel('dir', '/api/communiques', { methode: 'POST', corps: { titre: '', texte: 'x' } })).statut, 400);
  assert.strictEqual((await appel('dir', '/api/communiques/abc')).statut, 404);
  assert.ok([401, 403].includes((await appel('ens', '/api/communiques')).statut));
  await appel('dir', `/api/communiques/${id}`, { methode: 'DELETE' });
  assert.strictEqual((await appel('dir', `/api/communiques/${id}`)).statut, 404);
});

test('sauvegarde gardée dans la base puis téléchargée', async () => {
  const s = await appel('dir', '/api/parametres/sauvegardes', { methode: 'POST', corps: {} });
  assert.strictEqual(s.statut, 201, JSON.stringify(s.donnees));
  const liste = (await appel('dir', '/api/parametres/sauvegardes')).donnees;
  assert.ok(liste.length <= 10 && liste[0].id === s.donnees.id && !('donnees' in liste[0]));
  const f = await appel('dir', `/api/parametres/sauvegardes/${s.donnees.id}/telecharger`);
  assert.strictEqual(f.statut, 200);
  const json = JSON.parse(require('zlib').gunzipSync(f.donnees).toString());
  assert.ok(json.tables.eleves.length > 0 && json.tables.parametres.length === 1);
});
