'use strict';

// ------------------------------------------------------------------
// Configuration centralisee de l'API + validation au demarrage.
// ------------------------------------------------------------------
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const isProd = process.env.NODE_ENV === 'production';

const DEFAULT_SECRETS = ['', 'karat-dev-secret-change-me', 'changez-moi-en-production-avec-une-longue-chaine-aleatoire'];

// Resout le secret JWT. Si aucun secret valide n'est fourni via l'environnement,
// on en genere un aleatoire et on le conserve dans data/.jwt-secret afin que le
// service demarre sans configuration tout en restant sur (secret prive, non par
// defaut). Avec un disque persistant, le secret survit aux redemarrages.
function resolveJwtSecret() {
  const fromEnv = process.env.JWT_SECRET;
  if (fromEnv && !DEFAULT_SECRETS.includes(fromEnv)) return { secret: fromEnv, generated: false };
  try {
    const dataDir = path.join(__dirname, '..', 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const file = path.join(dataDir, '.jwt-secret');
    if (fs.existsSync(file)) {
      const s = fs.readFileSync(file, 'utf8').trim();
      if (s) return { secret: s, generated: true };
    }
    const s = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, s, { mode: 0o600 });
    return { secret: s, generated: true };
  } catch (_) {
    // Systeme de fichiers en lecture seule (serverless, ex. Vercel) : chaque
    // instance aurait sinon son propre secret aleatoire et les sessions seraient
    // refusees d'une instance a l'autre. On derive donc un secret stable et prive
    // de DATABASE_URL ; a defaut, secret ephemere en memoire.
    if (process.env.DATABASE_URL) {
      const s = crypto.createHmac('sha256', process.env.DATABASE_URL).update('karat-session-secret').digest('hex');
      return { secret: s, generated: true };
    }
    return { secret: crypto.randomBytes(48).toString('hex'), generated: true, ephemeral: true };
  }
}
const jwt = resolveJwtSecret();
const LIVREUR_FEES = require('../public/livreur/defaults.json');
const LIVREUR_DEFAULTS = LIVREUR_FEES.contact;

const config = {
  env: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 3000),
  jwtSecret: jwt.secret,
  jwtGenerated: jwt.generated,
  trialDays: Number(process.env.TRIAL_DAYS || 3),
  // Origine(s) autorisee(s) pour l'API publique (vitrine embarquee).
  // '*' par defaut (donnees publiques en lecture seule).
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jsonLimit: process.env.JSON_LIMIT || '2mb', // marge pour les photos produits (data URL)
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : (isProd ? 1 : 0),
  // Domaine de base des boutiques : <slug>.<baseDomain>. Necessite un DNS
  // wildcard (*.baseDomain) chez l'hebergeur pour que les sous-domaines marchent.
  baseDomain: process.env.BASE_DOMAIN || 'karat.shop',
  // URL publique absolue de l'application (ex. https://karat.shop). Sert a
  // construire les liens absolus (flux catalogue Meta, Open Graph). A defaut,
  // on utilise l'URL fournie par Render, sinon l'hote de la requete.
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, ''),
  // Adresses e-mail des administrateurs du SaaS (accès à l'espace admin).
  // Liste séparée par des virgules dans ADMIN_EMAILS ; le propriétaire par défaut.
  adminEmails: (process.env.ADMIN_EMAILS || 'karat-boutique@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  // Numéro WhatsApp de l'administrateur (format international sans « + »).
  // Sert au lien d'activation manuelle de l'abonnement.
  adminWhatsapp: (process.env.ADMIN_WHATSAPP || '221787489776').replace(/[^0-9]/g, ''),
  // Karat Logistique (agence de livraison, Mauritanie) : coordonnées affichées
  // sur le site et compte agence d'amorçage.
  // Valeurs par défaut dans public/livreur/defaults.json (partagé avec le site).
  livreur: {
    phone: process.env.LIVREUR_PHONE || LIVREUR_DEFAULTS.phone,
    whatsapp: (process.env.LIVREUR_WHATSAPP || LIVREUR_DEFAULTS.whatsapp).replace(/[^0-9]/g, ''),
    email: process.env.LIVREUR_EMAIL || LIVREUR_DEFAULTS.email,
    address: process.env.LIVREUR_ADDRESS || LIVREUR_DEFAULTS.address,
    // Position de l'agence sur le plan (Nouakchott par défaut).
    lat: Number(process.env.LIVREUR_LAT || LIVREUR_DEFAULTS.lat),
    lng: Number(process.env.LIVREUR_LNG || LIVREUR_DEFAULTS.lng),
    // Tarif unique : frais de livraison par produit (150 MRU par défaut).
    feePerItem: Number(process.env.LIVREUR_FEE_PER_ITEM || LIVREUR_FEES.fee_per_item),
    // Part du livreur sur ces frais (100 MRU par produit) ; le reste revient à l'agence.
    courierPerItem: Number(process.env.LIVREUR_COURIER_PER_ITEM || LIVREUR_FEES.courier_per_item || 0),
    // Course en ville (Nouakchott), façon VTC : prix de base (100 MRU) jusqu'à
    // base_km, puis per_km par km ; distance à vol d'oiseau × road_factor.
    cityPricing: Object.assign({ base: 100, base_km: 3, per_km: 20, road_factor: 1.3, max_km: 60, agency_pct: 20, agency_min: 20 }, LIVREUR_FEES.city_pricing || {},
      process.env.LIVREUR_CITY_BASE ? { base: Number(process.env.LIVREUR_CITY_BASE) } : {},
      process.env.LIVREUR_CITY_PER_KM ? { per_km: Number(process.env.LIVREUR_CITY_PER_KM) } : {},
      // Commission de l'agence sur une course en ville : 20 % du prix, au moins 20 MRU.
      process.env.LIVREUR_CITY_AGENCY_PCT ? { agency_pct: Number(process.env.LIVREUR_CITY_AGENCY_PCT) } : {}),
    // Adresse publique du site Karat Logistique (lien depuis le tableau de bord Karat).
    siteUrl: (process.env.LIVREUR_SITE_URL || LIVREUR_FEES.site_url || '/livreur').replace(/\/+$/, ''),
    adminPhone: (process.env.LIVREUR_ADMIN_PHONE || '').replace(/[^0-9]/g, ''),
    adminPassword: process.env.LIVREUR_ADMIN_PASSWORD || '',
  },
};

// Vrai si l'adresse fournie appartient à un administrateur du SaaS (liste
// d'amorçage ADMIN_EMAILS). Sert de garde-fou même sans indicateur en base.
function isAdminEmail(email) {
  return Boolean(email) && config.adminEmails.includes(String(email).toLowerCase());
}

// Vrai si l'utilisateur est administrateur : indicateur is_admin en base OU
// e-mail présent dans la liste d'amorçage. L'indicateur en base permet de
// changer librement l'e-mail de connexion sans perdre les droits.
function isAdminUser(user) {
  if (!user) return false;
  return Boolean(user.is_admin) || isAdminEmail(user.email);
}

// Verifie la configuration ; renvoie la liste des avertissements/erreurs.
function validate() {
  const warnings = [];
  const errors = [];
  if (DEFAULT_SECRETS.includes(config.jwtSecret)) {
    // Ne devrait plus arriver (secret genere automatiquement), mais on garde
    // le garde-fou par securite.
    (isProd ? errors : warnings).push(
      'JWT_SECRET utilise une valeur par defaut. Definissez une longue chaine aleatoire.'
    );
  } else if (config.jwtGenerated && isProd) {
    warnings.push(
      'JWT_SECRET genere automatiquement. Pour des sessions stables, definissez la variable JWT_SECRET (ou montez un disque persistant).'
    );
  }
  if (isProd && !process.env.SMTP_HOST) {
    warnings.push('SMTP non configure en production : les e-mails ne seront pas envoyes.');
  }
  return { warnings, errors };
}

module.exports = { config, validate, isAdminEmail, isAdminUser };
