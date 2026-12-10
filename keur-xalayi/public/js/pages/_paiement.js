// Fenêtre d'encaissement d'un paiement (partagée par la fiche élève,
// la page Paiements et la page Impayés), puis reçu PDF / WhatsApp.
import { get, post, e, champ, options, formulaire, modale, argent, nomMois, aujourdhui, MODES, modesDuPays, toast, erreur, ouvrir, imprimer, resultatEnvoi, texteFormule, moisCourant } from '../ui.js';

/**
 * @param {number} eleveId
 * @param {Function} apres  rappelé après l'enregistrement
 * @param {string[]} moisPreselection
 */
export async function encaisser(eleveId, apres, moisPreselection = []) {
  const fiche = await get(`/eleves/${eleveId}`);
  if (!fiche.inscription) { erreur(new Error('Cet élève n\'est pas inscrit cette année.')); return; }
  const { solde } = fiche;
  const moisDispo = solde.mois.filter((m) => m.exigible);
  const premierDu = moisDispo.find((m) => m.reste > 0);
  const presel = moisPreselection.length ? moisPreselection : (premierDu ? [premierDu.mois] : []);

  const contenu = `
    <div class="alerte info"><div><b>${e(fiche.eleve.prenom)} ${e(fiche.eleve.nom)}</b> — ${e(fiche.inscription.classe)}<br>
      Mensualité : ${e(texteFormule(fiche.inscription))}${fiche.inscription.reduction > 0 ? ` (réduction ${argent(fiche.inscription.reduction)} : ${e(fiche.inscription.reduction_motif)})` : ''}
      · Reste dû à ce jour : <b>${argent(solde.totalReste)}</b></div></div>
    ${champ('Type de paiement', `<select name="type" id="type">${options([
    ['mensualite', 'Mensualité'],
    // Frais d'inscription : seulement s'il en reste à payer (pas s'ils sont réglés, même hors application)
    ...(solde.inscriptionFrais.reste > 0 ? [['inscription', `Frais d'inscription (reste ${argent(solde.inscriptionFrais.reste)})`]] : []),
    // Reliquat : toujours proposé (montant donné et reste saisis à la main)
    ['reliquat', solde.annexes && solde.annexes.reliquat && solde.annexes.reliquat.reste > 0 ? `Reliquat (reste ${argent(solde.annexes.reliquat.reste)})` : 'Reliquat'],
    // Fournitures, uniforme, blouson : proposés seulement s'il reste quelque chose à payer
    ...Object.entries(solde.annexes || {}).filter(([t, a]) => t !== 'reliquat' && a.reste > 0).map(([t, a]) => [t, `${a.libelle} (reste ${argent(a.reste)})`]),
    ['autre', 'Autre (cantine, sortie…)'],
  ], 'mensualite')}</select>`)}
    <div id="zone-mois">${champ('Mois payé(s)', `<div class="grille g3" style="gap:.2rem .8rem">${moisDispo.map((m) => `
      <label class="case petit"><input type="checkbox" name="mois" data-multiple value="${m.mois}" data-reste="${m.reste}" data-nom="${e(nomMois(m.mois))}" ${presel.includes(m.mois) ? 'checked' : ''} ${m.reste <= 0 ? 'disabled' : ''}>
      ${e(nomMois(m.mois))} ${m.reste <= 0 ? '✔' : m.verse > 0 ? `<span class="muted">(reste ${argent(m.reste)})</span>` : ''}</label>`).join('')}</div>`, { aide: 'Cochez des mois, <b>ou tapez directement le montant donné</b> : il est réparti sur les mois en retard d\'abord, puis sur les mois à venir (avance).' })}
      <div id="repartition" class="petit" style="margin:-.3rem 0 .6rem"></div></div>
    <div id="zone-objet" class="cache">${champ('Objet', '<input name="remarque" placeholder="Ex. tenue scolaire">')}</div>
    <div id="zone-reliquat" class="cache alerte info" style="display:block">
      <b>Reliquat</b> : tapez dans « Montant » ce que le parent donne aujourd'hui, et ici ce qu'il lui restera à payer.
      Les deux figureront sur le reçu.
      ${champ('Reste à payer après ce paiement', '<input type="number" name="reliquat_reste" id="reliquat-reste" min="0" step="any" inputmode="decimal" placeholder="0 si tout est payé">')}
    </div>
    <div class="grille g2">
      ${champ('Montant', '<input type="number" name="montant" id="montant" min="1" step="any" required inputmode="decimal">', { requis: true })}
      ${champ('Date', `<input type="date" name="date_paiement" value="${aujourdhui()}" max="${aujourdhui()}">`)}
      ${champ('Mode de paiement', `<select name="mode" id="mode">${options(modesDuPays(), 'especes')}</select>`, { requis: true })}
      ${champ('Référence de transaction', '<input name="reference" id="ref" placeholder="N° de l\'opération (paiement mobile)">')}
    </div>`;

  const m = formulaire('Encaisser un paiement', contenu, async (d) => {
    const corps = { ...d, inscription_id: fiche.inscription.id };
    if (d.type !== 'mensualite') delete corps.mois;
    const r = await post('/paiements', corps);
    toast(`Paiement enregistré — reçu ${r.numero_recu}`, 'succes');
    apresPaiement(r.numero_recu, { montant: Number(d.montant), eleveId: d.type === 'inscription' ? eleveId : null });
    if (apres) apres();
  }, { ok: '💾 Enregistrer le paiement', large: true });

  const f = m.el.querySelector('form');
  const calc = () => {
    const type = f.querySelector('#type').value;
    m.el.querySelector('#zone-mois').classList.toggle('cache', type !== 'mensualite');
    m.el.querySelector('#zone-objet').classList.toggle('cache', type !== 'autre');
    m.el.querySelector('#zone-reliquat').classList.toggle('cache', type !== 'reliquat');
    f.querySelector('#reliquat-reste').disabled = type !== 'reliquat'; // pas envoyé pour un autre type
    if (type === 'mensualite') {
      const total = [...f.querySelectorAll('input[name=mois]:checked')].reduce((s, c) => s + Number(c.dataset.reste), 0);
      f.querySelector('#montant').value = total || '';
      apercu();
    } else if (type === 'inscription') f.querySelector('#montant').value = solde.inscriptionFrais.reste || '';
    else if (type === 'reliquat') { f.querySelector('#montant').value = ''; resteReliquat(); }
    else if (solde.annexes && solde.annexes[type]) f.querySelector('#montant').value = solde.annexes[type].reste || '';
    else f.querySelector('#montant').value = '';
  };
  // Montant libre (arriérés, avance) : les mois sont cochés dans l'ordre jusqu'à couvrir le montant,
  // le dernier pouvant être payé en partie — même répartition que celle faite à l'enregistrement.
  const casesMois = () => [...f.querySelectorAll('input[name=mois]')];
  function repartir() {
    if (f.querySelector('#type').value !== 'mensualite') return;
    let r = Number(f.querySelector('#montant').value || 0);
    for (const c of casesMois()) {
      c.checked = false;
      if (r > 0 && !c.disabled && Number(c.dataset.reste) > 0) { c.checked = true; r -= Number(c.dataset.reste); }
    }
    apercu();
  }
  // Ce que le montant paie, mois par mois (soldé, en partie, ou en avance)
  function apercu() {
    const zone = m.el.querySelector('#repartition');
    const coches = casesMois().filter((c) => c.checked);
    let r = Number(f.querySelector('#montant').value || 0);
    if (!coches.length || !(r > 0)) { zone.innerHTML = ''; return; }
    const lignes = coches.map((c, i) => {
      const reste = Number(c.dataset.reste);
      const part = i === coches.length - 1 ? r : Math.min(r, reste);
      r -= part;
      const etat = part > reste ? `<b style="color:var(--danger)">trop : il ne reste que ${argent(reste)}</b>`
        : part < reste ? `en partie, il restera ${argent(reste - part)}` : 'soldé ✔';
      return `<li>${e(c.dataset.nom)} : <b>${argent(part)}</b> — ${etat}${c.value > moisCourant() ? ' <span class="badge info">avance</span>' : c.value < moisCourant() ? ' <span class="badge attention">arriéré</span>' : ''}</li>`;
    });
    const totalAnnee = casesMois().reduce((t, c) => t + (c.disabled ? 0 : Number(c.dataset.reste)), 0);
    const trop = Number(f.querySelector('#montant').value) > totalAnnee;
    zone.innerHTML = `<div class="alerte ${trop ? 'danger' : 'info'}" style="display:block;margin:0"><b>Répartition :</b>
      <ul style="margin:.2rem 0 0;padding-left:1.1rem">${lignes.join('')}</ul>
      ${trop ? `Le montant dépasse tout ce qui reste à payer sur l'année (${argent(totalAnnee)}).` : ''}</div>`;
  }
  f.querySelector('#montant').addEventListener('input', repartir);

  // Reste du reliquat proposé (reste actuel − montant donné), modifiable à la main
  let resteTouche = false;
  function resteReliquat() {
    if (resteTouche || f.querySelector('#type').value !== 'reliquat') return;
    const actuel = solde.annexes && solde.annexes.reliquat ? solde.annexes.reliquat.reste : 0;
    const donne = Number(f.querySelector('#montant').value || 0);
    f.querySelector('#reliquat-reste').value = actuel ? Math.max(0, actuel - donne) : '';
  }
  f.querySelector('#montant').addEventListener('input', resteReliquat);
  f.querySelector('#reliquat-reste').addEventListener('input', () => { resteTouche = true; });
  f.querySelector('#type').onchange = calc;
  f.querySelectorAll('input[name=mois]').forEach((c) => { c.onchange = calc; });
  calc();
}

/**
 * Fenêtre affichée après chaque paiement : le reçu s'imprime en un clic
 * (ou s'envoie par WhatsApp). Après les frais d'inscription, la facture
 * d'inscription acquittée est aussi proposée.
 */
export function apresPaiement(numero, { montant, eleveId } = {}) {
  const chemin = `/paiements/recu/${encodeURIComponent(numero)}.pdf`;
  const md = modale('✔ Paiement enregistré', `
    <p class="centre" style="font-size:1.05rem;margin-top:0">Reçu n° <b>${e(numero)}</b>${montant ? ` — <b>${argent(montant)}</b>` : ''}</p>
    <button class="btn bloc" data-imprimer style="font-size:1.1rem;padding:.9rem">🖨️ Imprimer le reçu</button>
    <div class="grille g2" style="margin-top:.6rem">
      <button class="btn clair" data-pdf>📄 Voir / télécharger le PDF</button>
      <button class="btn vert" data-wa>📲 Envoyer par WhatsApp</button>
    </div>
    ${eleveId ? '<button class="btn sec bloc" data-facture style="margin-top:.6rem">🧾 Imprimer la facture d\'inscription (acquittée)</button>' : ''}`,
  { actions: '<button class="btn clair" data-f>Fermer</button>' });
  md.el.querySelector('[data-f]').onclick = md.fermer;
  md.el.querySelector('[data-imprimer]').onclick = () => imprimer(chemin);
  md.el.querySelector('[data-pdf]').onclick = () => ouvrir(chemin);
  md.el.querySelector('[data-wa]').onclick = () => envoyerRecu(numero);
  if (eleveId) md.el.querySelector('[data-facture]').onclick = () => imprimer(`/eleves/${eleveId}/facture-inscription.pdf`);
  md.el.querySelector('[data-imprimer]').focus();
}

export async function envoyerRecu(numero) {
  try {
    const msg = await post(`/paiements/recu/${encodeURIComponent(numero)}/whatsapp`);
    resultatEnvoi([msg], 'Envoyer le reçu');
  } catch (err) { erreur(err); }
}
