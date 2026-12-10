// Formulaire d'inscription / modification d'un élève.
import { get, post, put, e, champ, options, champTel, activerTels, lireForm, toast, erreur, reduireImage, aujourdhui, argent, texteFormule } from '../ui.js';

export async function afficher(el, { id, attente, finaliser }) {
  const [classes, fiche] = await Promise.all([get('/classes'), id ? get(`/eleves/${id}`) : null]);
  const v = fiche ? fiche.eleve : {};
  const insc = fiche ? fiche.inscription : null;
  let photo = v.photo || null;

  el.innerHTML = `
    <div class="entete-page"><h1>${finaliser ? `Finaliser l'inscription : ${e(v.prenom)} ${e(v.nom)}` : id ? `Modifier : ${e(v.prenom)} ${e(v.nom)}` : attente ? 'Paiement avant inscription' : 'Nouvelle inscription'}</h1>
      ${id ? `<span class="badge info">${e(v.matricule)}</span>` : '<span class="muted petit">Le matricule sera généré automatiquement.</span>'}</div>
    ${attente && !id ? `<div class="alerte info">⏳ <div>L'élève a payé mais n'est pas encore inscrit ? Remplissez au moins le <b>nom, le prénom, le sexe et la classe</b> :
      il sera enregistré « <b>en attente d'inscription</b> », vous encaissez son paiement tout de suite, et vous finaliserez son inscription plus tard
      (page <b>Inscriptions</b>). Il n'apparaît dans sa classe et dans les listes qu'une fois l'inscription finalisée.</div></div>` : ''}
    ${finaliser ? `<div class="alerte info">✅ <div>Complétez ou vérifiez les informations, puis cliquez sur « Finaliser l'inscription ».
      Les paiements déjà faits sont gardés, et l'élève rejoint sa classe.</div></div>` : ''}
    <form id="f" novalidate>
      <fieldset><legend>👧 L'élève</legend>
        <div class="grille g3">
          <div style="grid-row: span 2">
            <label>Photo</label>
            <div class="ligne"><div id="apercu"></div>
              <div><label class="btn clair petit" style="margin:0">📷 Choisir / prendre une photo<input type="file" id="photo" accept="image/*" capture="environment" class="cache"></label>
              <br><button type="button" class="btn lien petit" id="sans-photo">Retirer la photo</button></div></div>
          </div>
          ${champ('Nom', `<input name="nom" required value="${e(v.nom)}" autocomplete="off" style="text-transform:uppercase">`, { requis: true })}
          ${champ('Prénom', `<input name="prenom" required value="${e(v.prenom)}" autocomplete="off">`, { requis: true })}
          ${champ('Sexe', `<div class="ligne" style="min-height:44px">
            <label class="case"><input type="radio" name="sexe" value="M" required ${v.sexe === 'M' ? 'checked' : ''}> Garçon</label>
            <label class="case"><input type="radio" name="sexe" value="F" ${v.sexe === 'F' ? 'checked' : ''}> Fille</label></div>`, { requis: true })}
          ${champ('Date de naissance', `<input type="date" name="date_naissance" value="${e(v.date_naissance)}" max="${aujourdhui()}">`)}
          ${champ('Lieu de naissance', `<input name="lieu_naissance" value="${e(v.lieu_naissance)}">`)}
        </div>
        ${champ('Remarques importantes', `<textarea name="remarques" placeholder="Allergies, maladie, traitement, personne autorisée à récupérer l'enfant…">${e(v.remarques)}</textarea>`)}
      </fieldset>

      <fieldset><legend>🤝 Situation sociale <span class="petit muted">(confidentiel : visible par la directrice seulement)</span></legend>
        <label class="case"><input type="checkbox" name="cas_social" id="cas-social" ${v.cas_social ? 'checked' : ''}> <b>Cet élève est un cas social</b></label>
        <div id="zone-cas" class="${v.cas_social ? '' : 'cache'}" style="margin-top:.6rem">
          ${champ('Précision (facultatif)', `<textarea name="cas_social_note" maxlength="500" placeholder="Ex. orphelin, famille en difficulté, prise en charge partielle…">${e(v.cas_social_note)}</textarea>`)}
        </div>
      </fieldset>

      <fieldset><legend>👨‍👩‍👧 Les parents</legend>
        <div class="grille g3">
          ${champ('Nom du père', `<input name="pere_nom" value="${e(v.pere_nom)}" placeholder="Facultatif">`)}
          ${champ('Nom de la mère', `<input name="mere_nom" value="${e(v.mere_nom)}" placeholder="Facultatif">`)}
          ${champ('Tuteur (si différent)', `<input name="tuteur_nom" value="${e(v.tuteur_nom)}">`)}
          ${champ('Numéro WhatsApp du parent', champTel('whatsapp', v.whatsapp, { requis: !id && !attente }), { requis: !id && !attente, aide: id && !v.whatsapp ? 'À compléter : sans numéro, pas de rappels ni d\'annonces pour cet élève.' : 'Utilisé pour les rappels et les annonces.' })}
          ${champ('Second numéro', champTel('telephone2', v.telephone2))}
          ${champ('Adresse / quartier', `<input name="adresse" value="${e(v.adresse)}">`)}
        </div>
      </fieldset>

      <fieldset><legend>🏫 Inscription ${insc ? `(${e(insc.annee)})` : ''}</legend>
        ${!id || insc ? `<div class="grille g3">
          ${champ('Classe', `<select name="classe_id" id="classe" required>${options(classes.map((c) => [c.id, c.nom]), insc ? insc.classe_id : '', { vide: '— Choisir —' })}</select>`, { requis: true })}
          ${champ('Date d\'inscription', `<input type="date" name="date_inscription" value="${e(insc ? insc.date_inscription : aujourdhui())}">`)}
          <div><label class="case" style="margin-top:1.6rem"><input type="checkbox" name="inscription_reglee" ${insc && insc.inscription_reglee ? 'checked' : ''}>
            Frais d'inscription déjà réglés (hors de l'application)</label></div>
          ${champ('Frais d\'inscription', `<input type="number" min="0" step="any" name="frais_inscription" id="frais" value="${insc ? insc.frais_inscription : ''}">`, { aide: 'Rempli automatiquement selon la classe, modifiable.' })}
          ${champ('Mensualité', `<input type="number" min="0" step="any" name="mensualite" id="mens" value="${insc ? insc.mensualite : ''}">`, { aide: 'Montant mensuel normal.' })}
          ${champ('Formule de paiement', `<select name="formule" id="formule">${options([['etalement', 'Étalement'], ['normale', 'Sans étalement']], insc ? insc.formule : 'etalement')}</select>`, { aide: '<span id="texte-formule"></span>' })}
          <div id="zone-etalee">${champ('Mensualité étalée', `<input type="number" min="0" step="any" name="mensualite_etalement" id="menset" value="${insc && insc.mensualite_etalement !== null ? insc.mensualite_etalement : ''}">`, { aide: 'Montant des mois de l\'étalement (ex. de décembre à mai).' })}</div>
          ${champ('Réduction mensuelle', `<input type="number" min="0" step="any" name="reduction" id="red" value="${insc ? insc.reduction : 0}">`, { aide: '<span id="net"></span>' })}
          ${champ('Fournitures', `<input type="number" min="0" step="any" name="fournitures" id="fourn" value="${insc ? insc.fournitures : ''}">`, { aide: 'Selon le niveau, modifiable.' })}
          ${champ('Uniforme', `<input type="number" min="0" step="any" name="uniforme" id="unif" value="${insc ? insc.uniforme : ''}">`, { aide: 'Selon le niveau, modifiable.' })}
          ${champ('Blouson', `<input type="number" min="0" step="any" name="blouson" id="blous" value="${insc ? insc.blouson : ''}">`, { aide: 'Selon le niveau, modifiable.' })}
          ${champ('Reliquat', `<input type="number" min="0" step="any" name="reliquat" value="${insc ? insc.reliquat : 0}">`, { aide: 'Reste dû d\'une année précédente (0 si rien).' })}
        </div>
        <div id="zone-motif">${champ('Motif de la réduction', `<select name="reduction_motif_choix" id="motif-choix">${options([['Fratrie', 'Fratrie (plusieurs enfants)'], ['Cas social', 'Cas social'], ['Enfant du personnel', 'Enfant du personnel'], ['autre', 'Autre…']], ['Fratrie', 'Cas social', 'Enfant du personnel'].includes(insc && insc.reduction_motif) ? insc.reduction_motif : (insc && insc.reduction_motif ? 'autre' : ''), { vide: '— Choisir —' })}</select>
          <input name="reduction_motif_autre" id="motif-autre" placeholder="Précisez le motif" style="margin-top:.4rem" value="${e(insc && !['Fratrie', 'Cas social', 'Enfant du personnel'].includes(insc.reduction_motif) ? insc.reduction_motif || '' : '')}">`, { requis: true })}</div>`
    : '<div class="alerte info">Cet élève n\'est pas inscrit cette année. Utilisez « Réinscrire » depuis sa fiche.</div>'}
      </fieldset>

      ${id ? `<fieldset><legend>✏️ Motif de la modification <span class="petit muted">(facultatif)</span></legend>
        <div class="grille g2">
          ${champ('Motif', `<select name="motif_choix" id="motif-modif">${options([['Erreur de saisie', 'Erreur de saisie'], ['Changement de classe', 'Changement de classe'],
    ['Changement de tarif ou de réduction', 'Changement de tarif ou de réduction'], ['Nouveau numéro du parent', 'Nouveau numéro du parent'],
    ['Changement de tuteur', 'Changement de tuteur'], ['Document fourni (acte de naissance…)', 'Document fourni (acte de naissance…)'], ['autre', 'Autre…']], '', { vide: '— Aucun —' })}</select>`)}
          ${champ('Précision', '<input name="motif_detail" id="motif-detail" maxlength="300" placeholder="Ex. demande du père, erreur sur la date de naissance…">')}
        </div>
        <p class="petit muted" style="margin:0">Chaque modification est gardée dans l'historique de la fiche (date, qui, avant → après, motif).</p>
      </fieldset>` : ''}

      <div class="barre-action">
        <button class="btn" id="ok">${finaliser ? '✅ Finaliser l\'inscription' : id ? '💾 Enregistrer les modifications' : attente ? '💾 Enregistrer et encaisser le paiement' : '💾 Inscrire l\'élève'}</button>
        <a class="btn clair" href="${id ? `#/eleves/${id}` : '#/eleves'}">Annuler</a>
      </div>
    </form>`;

  const f = el.querySelector('#f');
  activerTels(f);
  const apercu = () => {
    el.querySelector('#apercu').innerHTML = photo
      ? `<img class="avatar grand" src="${e(photo)}" alt="">`
      : '<span class="avatar grand">📷</span>';
  };
  apercu();
  const cas = el.querySelector('#cas-social');
  cas.onchange = () => el.querySelector('#zone-cas').classList.toggle('cache', !cas.checked);
  el.querySelector('#photo').onchange = async (ev) => {
    const fichier = ev.target.files[0];
    if (!fichier) return;
    try { photo = await reduireImage(fichier); apercu(); } catch (err) { erreur(err); }
  };
  el.querySelector('#sans-photo').onclick = () => { photo = null; apercu(); };

  // Tarifs proposés selon la classe choisie.
  const selClasse = el.querySelector('#classe');
  const maj = () => {
    const mens = Number(el.querySelector('#mens')?.value || 0);
    const red = Number(el.querySelector('#red')?.value || 0);
    const net = el.querySelector('#net');
    if (net) net.textContent = red > 0 ? `À payer chaque mois : ${argent(Math.max(0, mens - red))}` : 'Laisser 0 s\'il n\'y a pas de réduction.';
    const zm = el.querySelector('#zone-motif');
    if (zm) zm.classList.toggle('cache', !(red > 0));
    const mc = el.querySelector('#motif-choix'); const ma = el.querySelector('#motif-autre');
    if (mc && ma) ma.classList.toggle('cache', mc.value !== 'autre');
    // Formule de paiement : texte en clair ; l'étalement n'est possible qu'avec une mensualité étalée
    const fo = el.querySelector('#formule');
    if (fo) {
      const menset = el.querySelector('#menset').value;
      const etalement = fo.value === 'etalement';
      el.querySelector('#zone-etalee').classList.toggle('cache', !etalement);
      el.querySelector('#texte-formule').textContent = etalement && menset === ''
        ? 'Indiquez la mensualité étalée.'
        : texteFormule({ formule: fo.value, mensualite: mens, mensualite_etalement: Number(menset), reduction: red });
    }
  };
  if (selClasse) {
    selClasse.onchange = () => {
      const c = classes.find((x) => String(x.id) === selClasse.value);
      if (c && (!insc || String(insc.classe_id) !== selClasse.value)) {
        el.querySelector('#frais').value = c.frais_effectif;
        el.querySelector('#mens').value = c.mensualite_effective;
        el.querySelector('#fourn').value = c.fournitures_effectif;
        el.querySelector('#unif').value = c.uniforme_effectif;
        el.querySelector('#blous').value = c.blouson_effectif;
        // Étalement proposé d'office quand le niveau en a un ; sinon sans étalement
        el.querySelector('#menset').value = c.mensualite_etalement_effective ?? '';
        el.querySelector('#formule').value = c.mensualite_etalement_effective !== null && c.mensualite_etalement_effective !== undefined ? 'etalement' : 'normale';
      }
      maj();
    };
    ['#mens', '#red', '#motif-choix', '#formule', '#menset'].forEach((s) => { const x = el.querySelector(s); if (x) x.addEventListener('input', maj); });
    // Passage à l'étalement : mensualité étalée du niveau proposée si elle n'est pas encore remplie
    el.querySelector('#formule').addEventListener('change', () => {
      const c = classes.find((x) => String(x.id) === selClasse.value);
      const me = el.querySelector('#menset');
      if (el.querySelector('#formule').value === 'etalement' && me.value === '' && c && c.mensualite_etalement_effective !== null) {
        me.value = c.mensualite_etalement_effective; maj();
      }
    });
  }
  maj();

  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!f.reportValidity()) return;
    const d = lireForm(f);
    if (!d.whatsapp && !id && !attente) return erreur(new Error('Le numéro WhatsApp du parent est obligatoire.'));
    if (attente && !id) d.en_attente = true;
    if (finaliser) d.finaliser = true;
    if (d.formule === 'etalement' && (d.mensualite_etalement === undefined || d.mensualite_etalement === '')) return erreur(new Error('Indiquez la mensualité étalée, ou choisissez « Sans étalement ».'));
    d.photo = photo;
    d.reduction_motif = d.reduction_motif_choix === 'autre' ? d.reduction_motif_autre : d.reduction_motif_choix;
    delete d.reduction_motif_choix; delete d.reduction_motif_autre;
    if (!(Number(d.reduction) > 0)) { d.reduction = 0; d.reduction_motif = null; }
    // Motif de la modification : choix + précision (« Autre » = la précision seule)
    const choix = d.motif_choix === 'autre' ? '' : (d.motif_choix || '');
    d.motif_modification = [choix, (d.motif_detail || '').trim()].filter(Boolean).join(' — ') || (finaliser ? 'Inscription finalisée' : null);
    delete d.motif_choix; delete d.motif_detail;
    const btn = el.querySelector('#ok');
    btn.disabled = true;
    try {
      if (id) {
        await put(`/eleves/${id}`, d);
        toast(finaliser ? 'Inscription finalisée.' : 'Fiche enregistrée.', 'succes');
        location.hash = finaliser ? `#/eleves/${id}?nouveau=1` : `#/eleves/${id}`;
      } else {
        const r = await post('/eleves', d);
        toast(attente ? `Élève enregistré en attente d'inscription — matricule ${r.matricule}` : `Élève inscrit — matricule ${r.matricule}`, 'succes');
        location.hash = attente ? `#/eleves/${r.id}?payer=1` : `#/eleves/${r.id}?nouveau=1`;
      }
    } catch (err) { erreur(err); } finally { btn.disabled = false; }
  };
}
