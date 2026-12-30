/*
 * Page de commande : barres défilantes, menu, galerie, options, total, vérification des champs,
 * message WhatsApp et animations. Les textes viennent de locales/, les réglages de l'éditeur de thème.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const tous = (s, dans = document) => [...dans.querySelectorAll(s)];
  const racine = document.documentElement;

  // Animations : coupées dans les réglages, ou si le téléphone du client en demande moins
  const bouge = document.body.dataset.animations !== "false" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  racine.classList.add(bouge && "IntersectionObserver" in window ? "anime" : "sans-animation");
  const animer = (e, images, options) => (bouge && e?.animate ? e.animate(images, options) : null);

  // Texte blanc ou noir sur les couleurs choisies, selon le plus lisible
  const style = getComputedStyle(racine);
  for (const nom of ["principale", "secondaire", "bouton"]) {
    const hex = style.getPropertyValue(`--${nom}`).trim();
    if (!/^#[0-9a-f]{6}/i.test(hex)) continue;
    const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    racine.style.setProperty(`--sur-${nom}`, 0.2126 * r + 0.7152 * v + 0.0722 * b > 0.18 ? "#111" : "#fff");
  }

  // Barres défilantes : deux moitiés identiques, chacune plus large que l'écran
  const dessinerBarres = () => {
    for (const piste of tous("[data-piste]")) {
      const groupe = piste.firstElementChild;
      tous("[data-copie]", piste).forEach((e) => e.remove());
      const messages = [...groupe.children];
      const copier = (e) => { const c = e.cloneNode(true); c.setAttribute("aria-hidden", "true"); c.dataset.copie = ""; return c; };
      const copies = Math.ceil(innerWidth / Math.max(1, groupe.offsetWidth));
      for (let i = 1; i < copies; i++) groupe.append(...messages.map(copier));
      piste.append(copier(groupe));
      piste.style.animationDuration = `${groupe.offsetWidth / 45}s`; // 45 pixels par seconde
    }
  };
  dessinerBarres();
  document.fonts?.ready.then(dessinerBarres);

  // Menu
  const menu = $("menu-lateral");
  if (menu) {
    $("ouvrir-menu").onclick = () => menu.showModal();
    menu.onclick = (e) => { if (e.target === menu || e.target.closest("a, button")) menu.close(); };
  }

  // WhatsApp
  const lienWhatsApp = (numero, message) => {
    let chiffres = String(numero ?? "").replace(/\D/g, "").replace(/^00/, "");
    if (/^[37]\d{8}$/.test(chiffres)) chiffres = `221${chiffres}`; // numéro sénégalais sans indicatif
    return /^\d{8,15}$/.test(chiffres) ? `https://wa.me/${chiffres}?text=${encodeURIComponent(message)}` : "";
  };
  const flottant = $("flottant");
  if (flottant) {
    const lien = lienWhatsApp(flottant.dataset.whatsapp, flottant.dataset.message);
    if (lien) flottant.href = lien; else flottant.hidden = true;
  }
  // Page de remerciement : le client peut renvoyer son message s'il ne l'a pas envoyé
  const renvoi = document.querySelector("[data-renvoi]");
  if (renvoi) {
    try {
      const lien = sessionStorage.getItem("commande_whatsapp");
      if (lien?.startsWith("https://wa.me/")) { renvoi.href = lien; renvoi.hidden = false; }
    } catch { /* navigation privée */ }
  }

  // Panier : le compteur reste caché tant que le panier est vide
  const montrerPanier = (n) => tous("[data-panier]").forEach((e) => { e.textContent = n; e.hidden = !(n > 0); });
  const lirePanier = async () => {
    const n = Number((await youcanjs.cart.fetch())?.count ?? NaN);
    if (!Number.isFinite(n)) throw new Error();
    return n;
  };
  addEventListener("pageshow", (e) => { if (e.persisted) lirePanier().then(montrerPanier, () => {}); });
  // Page panier : commande par WhatsApp, ou message gardé pour la page de remerciement
  const validerPanier = document.querySelector("[data-panier-whatsapp]");
  if (validerPanier) {
    const lien = lienWhatsApp(validerPanier.dataset.panierWhatsapp, document.querySelector("[data-panier-message]").content.textContent.trim().split("\n").map((l) => l.trim()).join("\n"));
    if (lien && validerPanier.dataset.mode === "whatsapp") Object.assign(validerPanier, { href: lien, target: "_blank", rel: "noopener" });
    else if (lien) validerPanier.addEventListener("click", () => { try { sessionStorage.setItem("commande_whatsapp", lien); } catch { /* navigation privée */ } });
  }

  // Galerie
  let allerPhoto = () => {};
  const galerie = () => {
    const glisse = $("glisse");
    if (!glisse) return;
    const vues = tous(".vue", glisse);
    if (!vues.length) return;
    const boutons = tous("#vignettes button");
    let actuelle = -1, minuterie;
    const marquer = (i) => {
      if (i === actuelle) return;
      actuelle = i;
      vues.forEach((v, j) => v.classList.toggle("active", j === i));
      boutons.forEach((b, j) => b.setAttribute("aria-current", String(j === i)));
      const b = boutons[i];
      if (b) $("vignettes").scrollTo({ left: b.offsetLeft - $("vignettes").clientWidth / 2 + b.offsetWidth / 2, behavior: bouge ? "smooth" : "auto" });
      $("compteur").textContent = `${i + 1} / ${vues.length}`;
    };
    const aller = (i) => glisse.scrollTo({ left: ((i + vues.length) % vues.length) * glisse.clientWidth, behavior: bouge ? "smooth" : "auto" });
    const arreter = () => clearInterval(minuterie);
    $("compteur").hidden = vues.length < 2;
    marquer(0);
    if (vues.length < 2) return;
    glisse.addEventListener("scroll", () => marquer(Math.min(vues.length - 1, Math.round(glisse.scrollLeft / glisse.clientWidth))), { passive: true });
    $("precedente").onclick = () => { arreter(); aller(actuelle - 1); };
    $("suivante").onclick = () => { arreter(); aller(actuelle + 1); };
    boutons.forEach((b, i) => { b.onclick = () => { arreter(); aller(i); }; });
    glisse.onkeydown = (e) => {
      const sens = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (sens) { e.preventDefault(); arreter(); aller(actuelle + sens); }
    };
    // Le défilement automatique s'arrête dès que le client touche la galerie
    glisse.addEventListener("pointerdown", arreter);
    glisse.addEventListener("wheel", arreter, { passive: true });
    const secondes = Number(glisse.dataset.secondes);
    if (bouge && secondes > 0) minuterie = setInterval(() => {
      if (!document.hidden && scrollY < innerHeight * 0.7) aller(actuelle + 1);
    }, secondes * 1000);
    allerPhoto = (source) => {
      const i = source ? vues.findIndex((v) => v.dataset.source === source) : -1;
      if (i >= 0) { arreter(); aller(i); }
    };
  };
  galerie();

  // Description longue
  const description = $("description");
  if (description) {
    const bouton = $("lire");
    const ajuster = () => { if (!description.classList.contains("ouverte")) bouton.hidden = description.scrollHeight <= description.clientHeight + 4; };
    bouton.onclick = () => {
      const ouverte = description.classList.toggle("ouverte");
      bouton.textContent = ouverte ? bouton.dataset.moins : bouton.dataset.plus;
      bouton.setAttribute("aria-expanded", String(ouverte));
    };
    ajuster();
    addEventListener("load", ajuster);
    addEventListener("resize", ajuster);
  }

  // ---------- Commande ----------
  const commande = $("commande");
  const formulaire = commande?.querySelector("form");
  if (formulaire) {
    const R = JSON.parse(commande.querySelector("[data-reglages]").textContent);
    const variantes = JSON.parse(commande.querySelector("[data-variantes]").textContent || "[]") || [];
    const bouton = $("commander"), erreurGenerale = $("erreur-generale"), saisieQuantite = $("quantite"), seul = commande.querySelector("[data-achat-seul]");
    formulaire.noValidate = true;

    // Les montants reprennent l'écriture exacte de YouCan (devise, séparateurs, conversion)
    const prixBase = Number(R.prix) || 0;
    const modele = String(R.prixAffiche).match(/^([^\d]*)(\d(?:[\d\s.,'’\u00a0\u202f]*\d)?)([\s\S]*)$/);
    const montant = (n) => {
      if (!modele || !prixBase) return `${n.toLocaleString("fr-FR")} ${window.Dotshop?.currency ?? ""}`.trim();
      const [, avant, texte, apres] = modele;
      const brut = texte.replace(/\D/g, "");
      let decimales = [0, 1, 2, 3].find((d) => Number(brut) === Math.round(prixBase * 10 ** d) && (d === 0 || /\D/.test(texte.at(-d - 1) ?? "")));
      if (decimales === undefined) decimales = /[.,]\d{1,2}$/.test(texte) ? texte.length - 1 - texte.search(/[.,]\d{1,2}$/) : 0;
      const separateurs = (decimales ? texte.slice(0, -decimales - 1) : texte).match(/\D/);
      const virgule = decimales ? texte.at(-decimales - 1) : "";
      const millier = separateurs ? separateurs[0] : virgule === "." ? "," : "\u00a0";
      const taux = Number(brut) / 10 ** decimales / prixBase;
      // Un prix rond affiché sans décimales garde deux décimales dès que le total en a besoin
      const valeur = n * taux, d = decimales || (Math.abs(valeur - Math.round(valeur)) > 0.004 && prixBase % 1 ? 2 : 0);
      const [entier, reste] = valeur.toFixed(d).split(".");
      return avant + entier.replace(/\B(?=(\d{3})+$)/g, millier) + (reste ? (virgule || ".") + reste : "") + apres;
    };

    const options = () => tous("[data-option]", commande).filter((o) => o.type !== "radio" || o.checked);
    const pack = () => { const p = commande.querySelector("[data-bundle]:checked"); return p?.value ? p : null; };
    const trouver = () => {
      const choix = options();
      if (!choix.length) return variantes.find((v) => v.id === formulaire.elements.id.value) || variantes[0];
      return variantes.find((v) => choix.every((o) => v.variations?.[o.dataset.option] === o.value));
    };
    let variante = trouver(), quantite = 1, montre = prixBase, image;
    const prixUnitaire = () => Number(variante?.price ?? prixBase);
    const total = () => (pack() ? Number(pack().dataset.montant) : prixUnitaire() * quantite);

    // Fait défiler les chiffres jusqu'au nouveau total
    const compter = (cible, direct) => {
      const ecrire = (n) => tous("[data-total]", commande).forEach((e) => { e.textContent = montant(n); });
      cancelAnimationFrame(image);
      if (direct || !bouge || cible === montre) { montre = cible; ecrire(cible); return; }
      const depart = montre, debut = performance.now(), rond = Number.isInteger(cible);
      $("annonce").textContent = `${R.total} : ${montant(cible)}`;
      animer($("total"), [{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }], { duration: 450 });
      const pas = (h) => {
        const x = Math.min(1, Math.max(0, (h - debut) / 450));
        montre = x === 1 ? cible : depart + (cible - depart) * (1 - (1 - x) ** 3);
        ecrire(x < 1 && rond ? Math.round(montre) : montre);
        if (x < 1) image = requestAnimationFrame(pas);
      };
      image = requestAnimationFrame(pas);
    };
    const afficher = (direct) => {
      $("moins").disabled = quantite <= 1;
      $("plus").disabled = quantite >= 999;
      tous("[data-quantite]").forEach((e) => { e.textContent = pack() ? 1 : quantite; });
      compter(total(), direct);
    };
    const changer = (n, direct) => {
      quantite = Math.min(999, Math.max(1, n || 1));
      saisieQuantite.value = quantite;
      afficher(direct);
    };
    const pousser = (sens) => {
      changer(quantite + sens);
      animer(saisieQuantite, [{ transform: `translateY(${sens * 18}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 280, easing: "cubic-bezier(.3,1.8,.5,1)" });
    };
    // Les claviers arabes peuvent écrire ٠١٢٣ : on les convertit en 0123
    const chiffres = (v) => v.replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15));
    $("moins").onclick = () => pousser(-1);
    $("plus").onclick = () => pousser(1);
    saisieQuantite.oninput = () => {
      saisieQuantite.value = chiffres(saisieQuantite.value).replace(/\D/g, "");
      quantite = Math.min(999, Math.max(1, Number(saisieQuantite.value) || 1));
      afficher();
    };
    saisieQuantite.onblur = () => changer(quantite);
    saisieQuantite.onkeydown = (e) => { if (e.key === "Enter") e.preventDefault(); };

    const etatBouton = () => {
      const possible = pack() || variante?.available;
      bouton.disabled = !possible;
      $("ajouter").disabled = !possible;
      $("texte-bouton").textContent = possible ? R.bouton : variante ? R.epuise : R.indisponible;
    };
    commande.addEventListener("change", (e) => {
      if (e.target.matches("[data-option]")) {
        variante = trouver();
        if (variante) {
          formulaire.elements.id.value = variante.id;
          tous("[data-prix]").forEach((p) => { p.textContent = montant(prixUnitaire()); });
          const ancien = document.querySelector("[data-ancien-prix]");
          ancien.hidden = !(variante.compare_at_price > variante.price);
          ancien.textContent = ancien.hidden ? "" : montant(Number(variante.compare_at_price));
          allerPhoto(variante.image?.src ?? variante.image);
        }
      }
      if (e.target.matches("[data-bundle]")) seul.disabled = Boolean(pack());
      etatBouton();
      afficher();
    });

    // Vérification des champs
    const champs = tous("[data-champ]", commande).map((bloc) => ({ bloc, saisie: bloc.querySelector("input, select, textarea"), erreur: bloc.querySelector(".erreur"), libelle: bloc.querySelector("[data-libelle]").textContent.trim() }));
    const valeur = (c) => (c.saisie.type === "tel" ? chiffres(c.saisie.value) : c.saisie.value).trim();
    // Sénégal : 9 chiffres commençant par 7 ou 3, avec ou sans 221. Autres pays : avec + ou 00.
    const telephoneValide = (v) => {
      if (!/^[+\d\s().\/-]+$/.test(v)) return false;
      const n = v.replace(/\D/g, "").replace(/^00/, "");
      if (/^(221)?[37]\d{8}$/.test(n)) return true;
      return /^(\+|00)/.test(v) && !n.startsWith("221") && /^\d{8,15}$/.test(n);
    };
    const probleme = (c) => {
      const v = valeur(c);
      if (c.saisie.type === "checkbox") return c.saisie.required && !c.saisie.checked ? R.requis : "";
      if (!v) return c.saisie.required ? R.requis : "";
      if (c.saisie.type === "tel" && !telephoneValide(v)) return R.telephone;
      if (c.saisie.type === "email" && !/^\S+@\S+\.\S+$/.test(v)) return R.email;
      return "";
    };
    const verifier = (c) => {
      const p = probleme(c);
      c.saisie.setAttribute("aria-invalid", String(Boolean(p)));
      c.erreur.textContent = p;
      c.saisie.parentElement.classList.toggle("bon", !p && Boolean(valeur(c)));
      return !p;
    };
    for (const c of champs) {
      c.saisie.addEventListener("blur", () => { if (valeur(c)) verifier(c); });
      c.saisie.addEventListener("input", () => {
        if (c.saisie.getAttribute("aria-invalid") === "true") verifier(c);
        else c.saisie.parentElement.classList.toggle("bon", !probleme(c) && Boolean(valeur(c)));
        erreurGenerale.textContent = "";
      });
    }

    // Message en français pour la boutique, quelle que soit la langue du client
    const message = () => {
      const p = pack(), choix = options().filter((o) => o.type !== "hidden").map((o) => `${o.dataset.option} : ${o.value}`);
      return [
        `Bonjour ${R.boutique}, je souhaite passer commande.`,
        "",
        `*Produit :* ${R.produit}`,
        ...(p ? [`*Pack :* ${p.dataset.titre}`] : [
          ...(choix.length ? [`*Options :* ${choix.join(", ")}`] : []),
          `*Prix unitaire :* ${montant(prixUnitaire())}`,
          `*Quantité :* ${quantite}`,
        ]),
        ...(R.livraisonGratuite ? ["*Livraison :* gratuite"] : []),
        `*Total :* ${montant(total())}`,
        "",
        ...champs.filter((c) => valeur(c)).map((c) => `*${c.libelle} :* ${valeur(c)}`),
        ...(R.langue && R.langue !== "fr" ? [`*Langue du client :* ${{ ar: "arabe", en: "anglais" }[R.langue] ?? R.langue}`] : []),
      ].join("\n").replace(/[\u00a0\u202f]/g, " ");
    };
    const ouvrirWhatsApp = () => {
      const lien = lienWhatsApp(R.whatsapp, message());
      try { sessionStorage.setItem("commande_whatsapp", lien); } catch { /* navigation privée */ }
      if (!lien) return false;
      const a = document.createElement("a");
      Object.assign(a, { href: lien, target: "_blank", rel: "noopener" });
      document.body.append(a);
      a.click();
      a.remove();
      feter();
      return true;
    };

    // Un pack passe par youcanjs : le formulaire simple ne sait pas l'enregistrer
    const commanderPack = async () => {
      const { id, quantity, ...fields } = Object.fromEntries(new FormData(formulaire));
      const reponse = await youcanjs.checkout.placeExpressCheckoutOrder({ bundleId: pack().value, isBundle: true, quantity: 1, fields });
      let parti = false;
      const partir = (_, go) => ((parti = true), go());
      reponse.onSuccess(partir).onSkipShippingStep(partir).onSkipPaymentStep(partir);
      if (parti) return;
      throw new Error(Object.values(reponse.data?.meta?.fields ?? {}).flat().join(" ") || reponse.data?.detail || reponse.data?.message);
    };

    formulaire.addEventListener("submit", (e) => {
      if (bouton.disabled) return e.preventDefault();
      changer(quantite, true);
      const invalides = champs.filter((c) => !verifier(c));
      if (invalides.length) {
        e.preventDefault();
        erreurGenerale.textContent = R.champs;
        invalides.forEach((c) => animer(c.saisie.parentElement, [0, -10, 10, -7, 7, -3, 0].map((d) => ({ transform: `translateX(${d}px)` })), { duration: 450 }));
        invalides[0].saisie.focus();
        return;
      }
      erreurGenerale.textContent = "";
      for (const c of champs) if (c.saisie.type === "tel") c.saisie.value = valeur(c);
      if (R.mode !== "youcan") {
        const ouvert = ouvrirWhatsApp();
        if (R.mode === "whatsapp" && ouvert) return e.preventDefault();
      } else {
        try { sessionStorage.removeItem("commande_whatsapp"); } catch { /* navigation privée */ }
      }
      setTimeout(() => { bouton.disabled = true; }); // évite une double commande
      if (!pack()) return; // le navigateur envoie le formulaire à YouCan
      e.preventDefault();
      commanderPack().catch((x) => {
        erreurGenerale.textContent = x?.message || R.erreur;
        etatBouton();
      });
    });
    $("ajouter").onclick = async () => {
      const ajouter = $("ajouter"), n = pack() ? 1 : quantite;
      ajouter.disabled = true;
      $("ajoute").hidden = true;
      erreurGenerale.textContent = "";
      try {
        await youcanjs.cart.addItem(pack() ? { bundleId: pack().value, isBundle: true, quantity: 1 } : { productVariantId: variante.id, quantity: n });
        const avant = Number(document.querySelector("[data-panier]")?.textContent) || 0;
        montrerPanier(await lirePanier().catch(() => avant + n));
        $("ajoute").hidden = false;
        tous("[data-panier]").forEach((e) => animer(e, [{ transform: "scale(1)" }, { transform: "scale(1.5)" }, { transform: "scale(1)" }], { duration: 450 }));
      } catch (x) { erreurGenerale.textContent = x?.message || R.erreur; }
      etatBouton();
    };
    // Retour en arrière du navigateur : le bouton redevient utilisable
    addEventListener("pageshow", (e) => { if (e.persisted) etatBouton(); });

    // Confettis au moment de la commande
    const feter = () => {
      if (!bouge) return;
      const { left, width, top } = bouton.getBoundingClientRect();
      const couleurs = ["var(--principale)", "var(--secondaire)", "#25d366", "#ffc53d"];
      for (let i = 0; i < 60; i++) {
        const c = document.createElement("i");
        c.className = "confetti";
        c.style.cssText = `left:${left + width * Math.random()}px;top:${top}px;background:${couleurs[i % 4]}`;
        document.body.append(c);
        const x = (Math.random() - 0.5) * 320, y = 180 + Math.random() * 320, tour = Math.random() * 1000 - 500;
        const a = animer(c, [
          { transform: "none", opacity: 1, easing: "cubic-bezier(.1,.7,.4,1)" },
          { transform: `translate(${x}px,${-y}px) rotate(${tour}deg)`, opacity: 1, offset: 0.4, easing: "cubic-bezier(.5,0,.9,.6)" },
          { transform: `translate(${x * 1.4}px,${innerHeight * 0.5}px) rotate(${tour * 2}deg)`, opacity: 0 },
        ], { duration: 1700 + Math.random() * 1100 });
        if (a) a.onfinish = () => c.remove(); else c.remove();
      }
    };

    seul.disabled = Boolean(pack());
    etatBouton();
    changer(Number(saisieQuantite.value) || 1, true);
    document.querySelector('.liste-produits [aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });

    // Sur téléphone, le bouton flottant s'efface quand il recouvrirait le bouton de commande
    if (flottant && "IntersectionObserver" in window) {
      new IntersectionObserver(([x]) => flottant.classList.toggle("efface", x.isIntersecting), { rootMargin: "-84% 0px 0px 0px" }).observe(bouton);
    }
  }

  // Avis approuvés dans YouCan pour ce produit
  const listeAvis = document.querySelector("[data-avis-produit]");
  if (listeAvis) {
    const vide = document.querySelector("[data-aucun-avis]");
    const element = (balise, texte, classe) => Object.assign(document.createElement(balise), { textContent: texte ?? "", className: classe ?? "" });
    const afficherAvis = (liste) => {
      for (const a of liste) {
        if (!a?.content) continue;
        const note = Math.min(5, Math.max(0, Math.round(Number(a.ratings) || 0)));
        const carte = element("article", "", "carte"), etoiles = element("div", "", "etoiles"), pleines = element("span");
        for (let i = 0; i < note; i++) { const e = element("i", "★"); e.style.setProperty("--i", i); pleines.append(e); }
        etoiles.append(pleines, "★".repeat(5 - note));
        etoiles.setAttribute("role", "img");
        etoiles.setAttribute("aria-label", `${listeAvis.dataset.noteSur} ${note}`);
        const texte = element("p", a.content), pied = element("footer");
        texte.dir = pied.dir = "auto";
        pied.append(element("b", a.first_name || listeAvis.dataset.client));
        carte.dataset.a = "";
        carte.append(etoiles, texte, pied);
        listeAvis.append(carte);
      }
      vide.hidden = listeAvis.children.length > 0;
      surveiller();
    };
    (async () => {
      await Promise.resolve(); // laisse la suite du script se charger, même si youcanjs est absent
      try {
        const avis = await youcanjs.product.fetchReviews(listeAvis.dataset.avisProduit, { limit: 12 }).data();
        afficherAvis(Array.isArray(avis) ? avis : avis?.data ?? []);
      } catch { afficherAvis([]); }
    })();
  }

  // Apparition des blocs au défilement et barre de progression
  const surveiller = () => {
    if (!racine.classList.contains("anime")) return;
    const apparition = new IntersectionObserver((entrees) => entrees.forEach((x) => {
      if (!x.isIntersecting) return;
      x.target.classList.add("vu");
      apparition.unobserve(x.target);
    }), { rootMargin: "0px 0px -6% 0px" });
    tous("[data-a]:not(.vu)").forEach((e) => apparition.observe(e));
  };
  surveiller();
  const progression = $("progression");
  const avancer = () => {
    const max = racine.scrollHeight - innerHeight;
    progression.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  };
  if (progression) { addEventListener("scroll", avancer, { passive: true }); avancer(); }
  let largeur = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== largeur) { largeur = innerWidth; dessinerBarres(); } });

  // Éditeur de thème : une section modifiée est redessinée sans recharger la page
  for (const nom of ["youcan:section:load", "youcan:section:reorder"]) document.addEventListener(nom, () => { dessinerBarres(); surveiller(); galerie(); });
})();
