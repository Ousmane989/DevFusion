'use strict';

// Calculs financiers partagés : situation des paiements par mois, impayés,
// soldes. Une mensualité est due pour chaque mois de l'année scolaire à
// partir du mois d'inscription. Dû = mensualité − réduction.
const { query, one } = require('../db');
const { moisEntre, debutMois, aujourdhui, HttpError, FRAIS_ANNEXES, deMois, montant } = require('../utils');

async function anneeActive() {
  return one('SELECT * FROM annees_scolaires WHERE active');
}

/** Année active, ou erreur 400 claire s'il n'y en a pas (au lieu d'une erreur 500). */
async function anneeActiveRequise() {
  const a = await anneeActive();
  if (!a) throw new HttpError(400, 'Aucune année scolaire active : activez-en une dans « Année scolaire ».');
  return a;
}

/** Mois de l'année scolaire (AAAA-MM-01). */
function moisAnnee(annee) {
  return moisEntre(annee.date_debut, annee.date_fin);
}

/** Mois exigibles à ce jour (de début d'année jusqu'au mois courant inclus). */
/**
 * Mois passés (avant le mois en cours) : ce sont eux qui sont dus. Le mois en cours se paie
 * avant le 05 du mois suivant, il n'est donc pas encore en retard ; les mois à venir non plus.
 */
function moisPasses(annee, jour = aujourdhui()) {
  const cur = debutMois(jour);
  return moisAnnee(annee).filter((m) => m < cur);
}

function moisEchus(annee, jour = aujourdhui()) {
  const cur = debutMois(jour);
  return moisAnnee(annee).filter((m) => m <= cur);
}

/** Rang d'un mois dans l'année scolaire : septembre = 0, octobre = 1… août = 11. */
const rangMois = (n) => (Number(n) + 3) % 12;

/**
 * Montant dû pour un mois (réduction déduite), selon la formule de l'inscription :
 * normale (la mensualité jusqu'au dernier mois payé, juin) ou étalement (la mensualité,
 * puis la mensualité étalée du début à la fin de l'étalement, rien après).
 * Même règle que la fonction SQL du_mois().
 * @param {{formule, mensualite, mensualite_etalement, reduction}} insc
 * @param {string} mois AAAA-MM-01
 * @param {{etalement_debut, etalement_fin, dernier_mois_paye}} p paramètres de l'école
 */
function duMois(insc, mois, p) {
  const r = rangMois(String(mois).slice(5, 7));
  let base;
  if (insc.formule === 'etalement') {
    if (r < rangMois(p.etalement_debut)) base = insc.mensualite;
    else if (r <= rangMois(p.etalement_fin)) base = insc.mensualite_etalement ?? insc.mensualite;
    else base = 0;
  } else base = r <= rangMois(p.dernier_mois_paye) ? insc.mensualite : 0;
  return Math.max(0, base - (insc.reduction || 0));
}

function statutDe(du, verse) {
  if (du <= 0 || verse >= du) return 'paye';
  if (verse > 0) return 'partiel';
  return 'impaye';
}

/**
 * Situation de chaque élève actif pour un mois donné.
 * @param {string} mois  AAAA-MM-01
 * @param {object} opts  { classeId, classes (liste autorisée), anneeId }
 */
async function situationMois(mois, opts = {}) {
  const annee = opts.anneeId ? await one('SELECT * FROM annees_scolaires WHERE id = $1', [opts.anneeId]) : await anneeActive();
  if (!annee) return [];
  const params = [mois, annee.id];
  let filtre = '';
  if (opts.classeId) { params.push(opts.classeId); filtre += ` AND c.id = $${params.length}`; }
  if (opts.classes) { params.push(opts.classes); filtre += ` AND c.id = ANY($${params.length})`; }
  const rows = await query(
    `SELECT i.id AS inscription_id, e.id AS eleve_id, e.matricule, e.nom, e.prenom, e.sexe, e.whatsapp,
            COALESCE(NULLIF(e.tuteur_nom,''), NULLIF(e.pere_nom,''), NULLIF(e.mere_nom,''), 'Parent') AS parent,
            NULLIF(concat_ws(' / ', NULLIF(trim(e.pere_nom),''), NULLIF(trim(e.mere_nom),''), NULLIF(trim(e.tuteur_nom),'')), '') AS parents,
            c.id AS classe_id, c.nom AS classe, n.ordre,
            du_mois(i.formule, i.mensualite, i.mensualite_etalement, i.reduction, $1::date) AS du, i.reduction, i.reduction_motif,
            i.formule, i.mensualite, i.mensualite_etalement,
            COALESCE(SUM(p.montant), 0) AS verse
       FROM inscriptions i
       JOIN eleves e ON e.id = i.eleve_id
       JOIN classes c ON c.id = i.classe_id
       JOIN niveaux n ON n.id = c.niveau_id
       LEFT JOIN paiements p ON p.inscription_id = i.id AND p.type = 'mensualite' AND p.mois = $1 AND NOT p.annule
      WHERE i.annee_id = $2 AND e.statut = 'actif' AND i.decision <> 'parti' AND NOT e.cas_social -- cas sociaux : hors des listes de paiement
        AND date_trunc('month', i.date_inscription)::date <= $1 ${filtre}
      GROUP BY i.id, e.id, c.id, n.ordre
      ORDER BY n.ordre, c.nom, i.numero, e.nom, e.prenom`,
    params,
  );
  return rows.map((r) => {
    const reste = Math.max(0, r.du - r.verse);
    return { ...r, mois, reste, statut: statutDe(r.du, r.verse) };
  });
}

/**
 * Reliquat, fournitures et uniforme : dû, versé et reste par inscription.
 * @returns {Promise<Map<number, Object<string, {libelle, du, verse, reste}>>>}
 */
async function fraisAnnexes(inscriptionIds) {
  const res = new Map();
  if (!inscriptionIds.length) return res;
  const types = Object.keys(FRAIS_ANNEXES);
  const rows = await query(
    `SELECT i.id, ${types.map((t) => `i.${t}`).join(', ')},
            ${types.map((t) => `COALESCE(SUM(p.montant) FILTER (WHERE p.type = '${t}'), 0) AS verse_${t}`).join(', ')}
       FROM inscriptions i LEFT JOIN paiements p ON p.inscription_id = i.id AND NOT p.annule
      WHERE i.id = ANY($1) GROUP BY i.id`, [inscriptionIds]);
  for (const r of rows) {
    const o = {};
    for (const t of types) o[t] = { libelle: FRAIS_ANNEXES[t], du: r[t], verse: r[`verse_${t}`], reste: Math.max(0, r[t] - r[`verse_${t}`]) };
    res.set(r.id, o);
  }
  return res;
}

/**
 * Données des factures de mensualité d'un mois : pour chaque élève, le dû du mois,
 * ce qui est déjà versé, et les mois précédents de l'année restés impayés (arriérés).
 * @param {string} mois AAAA-MM-01
 * @param {{classeId?, eleveId?, eleveIds?, impayesSeulement?}} opts
 */
/**
 * `moisRetard` (facultatif) : mois précédents à reprendre sur la facture (cochés par la
 * directrice). Absent : tous les mois précédents encore impayés.
 */
async function facturesMois(mois, { classeId, eleveId, eleveIds, impayesSeulement, moisRetard } = {}) {
  const annee = await anneeActiveRequise();
  if (!moisAnnee(annee).includes(mois)) throw new HttpError(400, 'Ce mois ne fait pas partie de l\'année scolaire.');
  let liste = await situationMois(mois, { classeId });
  if (eleveId) liste = liste.filter((x) => x.eleve_id === Number(eleveId));
  if (eleveIds) liste = liste.filter((x) => eleveIds.includes(x.eleve_id)); // élèves cochés
  // Arriérés : mois précédents de l'année (depuis l'inscription) non soldés.
  const arrieres = new Map();
  for (const m of moisAnnee(annee).filter((x) => x < mois && (!moisRetard || moisRetard.includes(x)))) {
    for (const s of await situationMois(m, { classeId })) {
      if (s.reste <= 0) continue;
      const a = arrieres.get(s.inscription_id) || [];
      a.push({ mois: m, du: s.du, verse: s.verse, reste: s.reste });
      arrieres.set(s.inscription_id, a);
    }
  }
  const annexes = await fraisAnnexes(liste.map((x) => x.inscription_id));
  liste = liste.map((x) => {
    const arr = arrieres.get(x.inscription_id) || [];
    const totalArrieres = arr.reduce((t, a) => t + a.reste, 0);
    // Reliquat, fournitures, uniforme encore dus
    const autres = Object.entries(annexes.get(x.inscription_id) || {}).filter(([, a]) => a.reste > 0)
      .map(([type, a]) => ({ type, libelle: a.libelle, du: a.du, verse: a.verse, reste: a.reste }));
    const totalAutres = autres.reduce((t, a) => t + a.reste, 0);
    return { ...x, arrieres: arr, total_arrieres: totalArrieres, autres, total_autres: totalAutres, total: x.reste + totalArrieres + totalAutres };
  });
  // Factures modifiées à la main par la directrice
  const modifs = liste.length ? await query(
    `SELECT f.*, u.nom_complet AS par FROM factures_modifiees f LEFT JOIN utilisateurs u ON u.id = f.utilisateur_id
      WHERE f.mois = $1 AND f.inscription_id = ANY($2)`, [mois, liste.map((x) => x.inscription_id)]) : [];
  const parInsc = new Map(modifs.map((m) => [m.inscription_id, m]));
  liste = liste.map((x) => {
    const m = parInsc.get(x.inscription_id);
    if (!m) return x;
    const lignes = appliquerModif(lignesFacture(x, mois), m.lignes);
    return { ...x, modifiee: { lignes, note: m.note, date_limite: m.date_limite, motif: m.motif, par: m.par, le: m.updated_at },
      total: lignes.reduce((t, l) => t + Math.max(0, l.montant - l.verse), 0) };
  });
  return impayesSeulement ? liste.filter((x) => x.total > 0) : liste;
}

/**
 * Lignes d'une facture du mois, calculées : mensualité du mois, mois précédents restés
 * impayés, puis reliquat / fournitures / uniforme / blouson encore dus.
 * `fmt` met en forme un montant dans le libellé de la réduction.
 */
function lignesFacture(f, mois, fmt = montant) {
  return [
    { cle: 'mois', libelle: `Mensualité ${deMois(mois)}${f.reduction > 0 ? ` (réduction ${f.reduction_motif || ''} : -${fmt(f.reduction)})` : ''}`,
      montant: f.du, verse: Math.min(f.verse, f.du) },
    ...(f.arrieres || []).map((a) => ({ cle: `arr:${a.mois}`, libelle: `Mensualité ${deMois(a.mois)} (reste)`, montant: a.du, verse: Math.min(a.verse, a.du) })),
    ...(f.autres || []).map((a) => ({ cle: `annexe:${a.type}`, libelle: a.libelle, montant: a.du, verse: a.verse })),
  ];
}

/**
 * Lignes enregistrées par la directrice, avec les avances à jour : une ligne reliée à une
 * ligne calculée reprend les paiements réels (si elle a disparu, c'est qu'elle est soldée).
 */
function appliquerModif(auto, lignes) {
  const parCle = new Map(auto.map((l) => [l.cle, l]));
  return lignes.map((l) => {
    if (!l.cle) return { ...l, verse: Math.min(Number(l.verse) || 0, l.montant) };
    const a = parCle.get(l.cle);
    return { ...l, verse: a ? Math.min(a.verse, l.montant) : l.montant };
  });
}

/**
 * Restes à payer de chaque élève (page « Reliquats ») : mensualités échues non soldées
 * (avances comprises), reliquat des années précédentes, fournitures, uniforme, blouson
 * et frais d'inscription. Seuls les élèves qui doivent encore quelque chose sont renvoyés,
 * du plus gros reste au plus petit.
 */
async function restesAPayer({ classeId } = {}) {
  const annee = await anneeActive();
  if (!annee) return [];
  const tous = moisAnnee(annee);
  // Tous les élèves inscrits de l'année (la situation du dernier mois les contient tous)
  const base = await situationMois(tous[tous.length - 1], { classeId });
  if (!base.length) return [];
  const parInsc = new Map(base.map((x) => [x.inscription_id, {
    inscription_id: x.inscription_id, eleve_id: x.eleve_id, matricule: x.matricule, nom: x.nom, prenom: x.prenom,
    whatsapp: x.whatsapp, parent: x.parent, parents: x.parents, classe_id: x.classe_id, classe: x.classe, ordre: x.ordre,
    mois: [], autres: [],
  }]));
  // Mensualités échues : mois impayés ou payés en partie (avance)
  for (const m of moisPasses(annee)) {
    for (const s of await situationMois(m, { classeId })) {
      const r = parInsc.get(s.inscription_id);
      if (r && s.reste > 0) r.mois.push({ mois: m, du: s.du, verse: Math.min(s.verse, s.du), reste: s.reste });
    }
  }
  const ids = [...parInsc.keys()];
  const annexes = await fraisAnnexes(ids);
  const insc = await query(
    `SELECT i.id, i.frais_inscription AS du, i.inscription_reglee,
            COALESCE(SUM(p.montant) FILTER (WHERE p.type = 'inscription' AND NOT p.annule), 0) AS verse
       FROM inscriptions i LEFT JOIN paiements p ON p.inscription_id = i.id WHERE i.id = ANY($1) GROUP BY i.id`, [ids]);
  for (const x of insc) {
    const r = parInsc.get(x.id);
    if (!x.inscription_reglee && x.du - x.verse > 0) r.autres.push({ type: 'inscription', libelle: 'Frais d\'inscription', du: x.du, verse: x.verse, reste: x.du - x.verse });
  }
  for (const [id, a] of annexes) {
    for (const [type, v] of Object.entries(a)) if (v.reste > 0) parInsc.get(id).autres.push({ type, ...v });
  }
  return [...parInsc.values()].map((r) => {
    const totalMois = r.mois.reduce((t, x) => t + x.reste, 0);
    const totalAutres = r.autres.reduce((t, x) => t + x.reste, 0);
    // Chaque somme restante avec son motif, en clair
    const details = [
      ...r.mois.map((m) => ({ montant: m.reste, libelle: `Mensualité ${deMois(m.mois)}`, motif: motifReste(m, 'payée') })),
      ...r.autres.map((a) => ({
        montant: a.reste,
        libelle: a.type === 'reliquat' ? 'Reliquat' : a.libelle,
        motif: a.type === 'reliquat'
          ? `reste d'une année précédente${a.verse > 0 ? `, après ${montant(a.verse)} déjà versés` : ', pas encore payé'}`
          : motifReste(a, a.type === 'inscription' ? 'payés' : 'payé(e)s'),
      })),
    ];
    return { ...r, details, total_mois: totalMois, total_autres: totalAutres, total: totalMois + totalAutres,
      avances: r.mois.filter((x) => x.verse > 0).length, reliquat: (r.autres.find((x) => x.type === 'reliquat') || {}).reste || 0 };
  }).filter((r) => r.total > 0).sort((a, b) => b.total - a.total || a.ordre - b.ordre || a.nom.localeCompare(b.nom));
}

/** Motif d'un reste : « pas encore payée » ou « reste après une avance de X (sur Y) ». */
function motifReste(x, accord) {
  return x.verse > 0 ? `reste après une avance de ${montant(x.verse)} (sur ${montant(x.du)})` : `pas encore ${accord}`;
}

/** Impayés (reste > 0) pour un mois, ou pour tous les mois échus si mois est vide. */
async function impayes({ mois, classeId, classes } = {}) {
  const annee = await anneeActive();
  if (!annee) return [];
  const liste = mois ? [mois] : moisPasses(annee);
  const res = [];
  for (const m of liste) {
    const s = await situationMois(m, { classeId, classes });
    res.push(...s.filter((x) => x.reste > 0));
  }
  return res;
}

/** Détail mois par mois pour une inscription (fiche élève). */
async function soldeInscription(inscriptionId) {
  const insc = await one(
    `SELECT i.*, a.date_debut, a.date_fin, e.date_sortie FROM inscriptions i JOIN annees_scolaires a ON a.id = i.annee_id
       JOIN eleves e ON e.id = i.eleve_id WHERE i.id = $1`,
    [inscriptionId],
  );
  if (!insc) return null;
  const pay = await query(
    `SELECT mois, SUM(montant) AS verse FROM paiements
      WHERE inscription_id = $1 AND type = 'mensualite' AND NOT annule GROUP BY mois`, [inscriptionId]);
  const parMois = Object.fromEntries(pay.map((p) => [p.mois, p.verse]));
  const insFrais = await one(
    `SELECT COALESCE(SUM(montant),0) AS verse FROM paiements WHERE inscription_id = $1 AND type = 'inscription' AND NOT annule`,
    [inscriptionId]);
  const p = await one('SELECT etalement_debut, etalement_fin, dernier_mois_paye FROM parametres WHERE id = 1');
  const debut = debutMois(insc.date_inscription);
  // Élève parti : plus rien n'est dû après le mois de son départ.
  const fin = insc.date_sortie && insc.decision === 'parti' ? debutMois(insc.date_sortie) : null;
  const courant = debutMois(aujourdhui());
  const mois = moisEntre(insc.date_debut, insc.date_fin).map((m) => {
    const verse = parMois[m] || 0;
    const du = duMois(insc, m, p);
    const exigible = m >= debut && (!fin || m <= fin);
    return {
      mois: m, du: exigible ? du : 0, verse, exigible, echu: exigible && m < courant, // mois passés seulement
      reste: exigible ? Math.max(0, du - verse) : 0,
      statut: exigible ? statutDe(du, verse) : 'non_concerne',
    };
  });
  const totalReste = mois.filter((m) => m.echu).reduce((s, m) => s + m.reste, 0);
  const annexes = await fraisAnnexes([insc.id]);
  return {
    inscription: insc, mois, totalReste,
    inscriptionFrais: { du: insc.frais_inscription, verse: insFrais.verse, reglee: insc.inscription_reglee,
      reste: insc.inscription_reglee ? 0 : Math.max(0, insc.frais_inscription - insFrais.verse) },
    annexes: annexes.get(insc.id) || {}, // { reliquat: { du, verse, reste }, fournitures: …, uniforme: … }
  };
}

/** Résumé d'un mois : attendu, encaissé (pour ce mois), taux de recouvrement. */
async function resumeMois(mois, opts = {}) {
  const s = await situationMois(mois, opts);
  const attendu = s.reduce((t, x) => t + x.du, 0);
  const encaisse = s.reduce((t, x) => t + Math.min(x.verse, x.du), 0);
  return {
    mois, attendu, encaisse, reste: attendu - encaisse,
    taux: attendu > 0 ? Math.round((encaisse / attendu) * 1000) / 10 : null, // null : rien d'attendu ce mois
    nbPayes: s.filter((x) => x.statut === 'paye').length,
    nbPartiels: s.filter((x) => x.statut === 'partiel').length,
    nbImpayes: s.filter((x) => x.statut === 'impaye').length,
  };
}

module.exports = { duMois, anneeActive, anneeActiveRequise, restesAPayer, facturesMois, lignesFacture, fraisAnnexes, moisAnnee, moisEchus, moisPasses, statutDe, situationMois, impayes, soldeInscription, resumeMois };
