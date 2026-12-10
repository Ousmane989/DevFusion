// Reliquats : tous les élèves qui ont encore un reste à payer — mois payés en partie
// (avances) ou pas payés, reliquat des années précédentes, fournitures, uniforme,
// blouson, frais d'inscription — avec le détail et le total de chacun.
import { get, e, qs, options, argent, nomMois, tableau, boutonsExport, activerExports, erreur, kpi, moisCourant } from '../ui.js';
import { encaisser } from './_paiement.js';
import { modifierFacture, envoyerFactures } from '../facture-edition.js';

let minuteur;

export async function afficher(el, params) {
  const [classes, moisInfo] = await Promise.all([get('/classes'), get('/paiements/mois')]);
  const moisFacture = moisInfo.mois.includes(moisCourant()) ? moisCourant() : moisInfo.echus.slice(-1)[0] || moisInfo.mois[0];
  el.innerHTML = `
    <div class="entete-page"><h1>Reliquats</h1></div>
    <p class="muted" style="margin-top:-.4rem">Tous les élèves qui doivent encore de l'argent : mois payés en partie (avance donnée, reste à payer)
      ou pas encore payés, reliquat des années précédentes, fournitures, uniforme, blouson, frais d'inscription. Seuls les mois passés comptent (le mois en cours se paie avant le 05 du mois suivant) ; un reste non payé reste affiché ici et sur les factures suivantes.</p>
    <div class="filtres">
      <input class="recherche" type="search" id="q" placeholder="🔍 Élève, parent, matricule ou téléphone" value="${e(params.q || '')}">
      <select id="classe">${options(classes.map((c) => [c.id, c.nom]), params.classe_id || '', { vide: 'Toutes les classes' })}</select>
      <select id="genre">${options([['', 'Tous les restes à payer'], ['avance', 'Avances : mois payés en partie'], ['reliquat', 'Reliquat des années précédentes'], ['autres', 'Fournitures, uniforme, blouson, inscription']], params.genre || '')}</select>
    </div>
    <div id="kpis"></div>
    <div class="ligne" style="margin-bottom:.6rem"><b id="compte"></b><span class="espace"></span><span id="exports"></span></div>
    <div id="liste"></div>`;

  const lire = () => ({ q: el.querySelector('#q').value, classe_id: el.querySelector('#classe').value });
  const exp = el.querySelector('#exports');
  exp.innerHTML = boutonsExport('restes');
  activerExports(exp, lire);

  const ligneMois = (m) => `<div>${e(nomMois(m.mois))} : <b>${argent(m.reste)}</b>
    ${m.verse > 0 ? `<span class="badge info" title="Avance déjà versée">avance ${argent(m.verse)}</span>` : ''}</div>`;
  const ligneAutre = (a) => `<div>${e(a.libelle)} : <b>${argent(a.reste)}</b>
    ${a.verse > 0 ? `<span class="petit muted">(déjà versé ${argent(a.verse)})</span>` : ''}</div>`;

  const charger = async () => {
    try {
      const d = await get('/paiements/restes' + qs(lire()));
      const genre = el.querySelector('#genre').value;
      const liste = d.liste.filter((x) => (genre === 'avance' ? x.avances > 0
        : genre === 'reliquat' ? x.reliquat > 0
          : genre === 'autres' ? x.autres.some((a) => a.type !== 'reliquat') : true));
      const total = liste.reduce((t, x) => t + x.total, 0);
      el.querySelector('#kpis').innerHTML = `<div class="kpis" style="margin-bottom:1rem">
        ${kpi('Élèves qui doivent', liste.length, '', 'var(--primaire)')}
        ${kpi('Total des restes à payer', argent(total), '', 'var(--danger)')}
        ${kpi('Avec une avance', liste.filter((x) => x.avances > 0).length, 'mois payés en partie', 'var(--alerte)')}
        ${kpi('Reliquats', argent(liste.reduce((t, x) => t + x.reliquat, 0)), `${liste.filter((x) => x.reliquat > 0).length} élève(s)`, 'var(--secondaire)')}</div>`;
      el.querySelector('#compte').textContent = `${liste.length} élève(s) — ${argent(total)} à encaisser`;
      const zone = el.querySelector('#liste');
      zone.innerHTML = tableau([
        { titre: 'Élève', rendu: (x) => `<div style="min-width:170px"><a href="#/eleves/${x.eleve_id}"><b>${e(x.prenom)} ${e(x.nom)}</b></a><div class="petit muted">${e(x.classe)} · ${e(x.parents || '—')}</div>
          <div class="petit muted">${x.whatsapp ? e(x.whatsapp) : 'N° à compléter'}</div></div>` },
        { titre: 'Ce qui reste à payer', rendu: (x) => x.mois.map(ligneMois).join('') + x.autres.map(ligneAutre).join('') },
        { titre: 'Reste à payer', classe: 'num', rendu: (x) => `<b style="color:var(--danger);white-space:nowrap">${argent(x.total)}</b>` },
        { titre: '', rendu: (x) => `<div style="display:flex;flex-direction:column;gap:.3rem;align-items:stretch">
            <button class="btn petit" data-payer="${x.eleve_id}" style="white-space:nowrap">💰 Encaisser</button>
            <div class="ligne" style="flex-wrap:nowrap;gap:.3rem"><button class="btn petit clair" data-facture="${x.eleve_id}" title="Voir / modifier sa facture" style="flex:1">🧾</button>
            <button class="btn petit vert" data-wa="${x.eleve_id}" title="Envoyer sa facture par WhatsApp" style="flex:1">📲</button></div></div>` },
      ], liste, { vide: 'Aucun reste à payer : tout le monde est à jour. 🎉' });
      zone.querySelectorAll('[data-payer]').forEach((b) => { b.onclick = () => encaisser(Number(b.dataset.payer), charger); });
      zone.querySelectorAll('[data-facture]').forEach((b) => { b.onclick = () => modifierFacture({ eleveId: b.dataset.facture, mois: moisFacture, moisListe: moisInfo.mois, apres: charger }); });
      zone.querySelectorAll('[data-wa]').forEach((b) => { b.onclick = () => envoyerFactures(moisFacture, [Number(b.dataset.wa)]); });
    } catch (err) { erreur(err); }
  };
  el.querySelector('#q').oninput = () => { clearTimeout(minuteur); minuteur = setTimeout(charger, 300); };
  el.querySelector('#classe').onchange = charger;
  el.querySelector('#genre').onchange = charger;
  await charger();
}
