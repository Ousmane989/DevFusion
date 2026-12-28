'use strict';

// Textes du site, en français et en arabe. Une clé absente en arabe est
// signalée par les tests (test/i18n.test.js).
const T = {
  // Général
  site_tagline: ['Soins de Mauritanie aux beurres et huiles végétales', 'عناية من موريتانيا بالزبدة والزيوت النباتية'],
  skip: ['Aller au contenu', 'انتقل إلى المحتوى'],
  home: ['Accueil', 'الرئيسية'], shop: ['Boutique', 'المتجر'], about: ['À propos', 'من نحن'], contact: ['Contact', 'اتصل بنا'],
  faq: ['FAQ', 'الأسئلة الشائعة'], shipping: ['Livraison et retours', 'التوصيل والإرجاع'], legal: ['Mentions légales', 'الإشعار القانوني'],
  cart: ['Panier', 'السلة'], menu: ['Menu', 'القائمة'], close: ['Fermer', 'إغلاق'], search: ['Rechercher', 'بحث'],
  other_lang: ['العربية', 'Français'], new_tab: ['nouvel onglet', 'نافذة جديدة'],
  todo: ['À compléter', 'يُستكمل لاحقًا'], example: ['Exemple', 'مثال'], currency: ['MRU', 'MRU'],
  tiktok_page: ['Rahmabio sur TikTok', 'Rahmabio على تيك توك'], whatsapp_us: ['Nous écrire sur WhatsApp', 'راسلنا على واتساب'],
  price_todo: ['Prix à confirmer', 'السعر يُؤكَّد لاحقًا'], ask_price: ['Demander le prix', 'اسأل عن السعر'],
  price_wa: ['Prix sur WhatsApp', 'السعر عبر واتساب'], pay_line_wa: ['Prix, livraison et paiement : tout se règle ensemble sur WhatsApp.', 'السعر والتوصيل والدفع: نتفق على كل شيء عبر واتساب.'],
  cart_wa: ['Envoyez-nous votre liste sur WhatsApp. Nous vous répondons pour confirmer le prix, la livraison et le paiement.', 'أرسل لنا قائمتك عبر واتساب، وسنرد عليك لتأكيد السعر والتوصيل والدفع.'],
  e_wa: ['Les commandes se font sur WhatsApp. Écrivez-nous, nous vous répondons avec plaisir.', 'الطلبات تتم عبر واتساب. راسلنا ويسعدنا الرد عليك.'],
  wa_price: ['Bonjour Rahmabio, quel est le prix de « {name} » ?', 'السلام عليكم Rahmabio، ما سعر «{name}»؟'],
  footer_note: ['Rahma, c’est la douceur et la bienveillance. Nous essayons d’en mettre un peu dans chaque soin.', 'الرحمة لطف ورفق، ونحاول أن نضع شيئًا منها في كل منتج.'],
  footer_help: ['Vous accompagner', 'نحن معك'], footer_house: ['La maison', 'Rahmabio'],
  rights: ['Tous droits réservés.', 'جميع الحقوق محفوظة.'],

  // Accueil
  hero_title: ['La douceur, tout simplement naturelle', 'اللطف كما خلقته الطبيعة'],
  hero_text: ['Des soins de Mauritanie aux beurres et huiles végétales, pour le visage, le corps et les cheveux de toute la famille.', 'عناية من موريتانيا بالزبدة والزيوت النباتية، لوجه وجسم وشعر كل أفراد الأسرة.'],
  hero_cta: ['Découvrir la boutique', 'اكتشف المتجر'],
  hero_alt: ['Feuilles vertes baignées de lumière naturelle', 'أوراق خضراء في ضوء طبيعي'],
  cats_title: ['De quoi avez-vous envie aujourd’hui ?', 'بماذا ترغب اليوم؟'],
  best_title: ['Les soins que l’on aime offrir', 'منتجات نحب أن نهديها'],
  best_text: ['Notre sélection du moment, pour commencer en douceur.', 'مختاراتنا الحالية، لبداية لطيفة.'],
  see_all: ['Voir toute la boutique', 'عرض كل المنتجات'],
  bottle_title: ['Nos huiles végétales', 'زيوتنا النباتية'],
  bottle_1_t: ['La générosité des plantes', 'سخاء النبات'], bottle_1: ['Carotte, ricin, argan, coco, karité, jojoba et amande douce.', 'الجزر والخروع والأركان وجوز الهند والشيا والجوجوبا واللوز الحلو.'],
  bottle_2_t: ['Sept huiles à découvrir', 'سبعة زيوت لاكتشافها'], bottle_2: ['Une sélection de la marque Evoluderm, fabriquée en France.', 'مجموعة من علامة Evoluderm، صُنعت في فرنسا.'],
  bottle_3_t: ['Pour la peau et les cheveux', 'للبشرة والشعر'], bottle_3: ['Quelques gouttes, un massage doux, un moment pour vous.', 'بضع قطرات وتدليك لطيف ولحظة لنفسك.'],
  bottle_end: ['Découvrir les huiles', 'اكتشف الزيوت'],
  commit_title: ['Nos engagements', 'التزامنا'],
  commit_1_t: ['Respecter votre peau', 'احترام بشرتك'], commit_1: ['Des soins doux aux beurres et huiles végétales, pour toute la famille.', 'عناية لطيفة بالزبدة والزيوت النباتية، لكامل أفراد الأسرة.'],
  commit_2_t: ['Produire en Mauritanie', 'منتج في موريتانيا'], commit_2: ['Les soins Rahmabio soutiennent l’économie locale et le travail des femmes.', 'منتجات Rahmabio تدعم الاقتصاد المحلي وتمكين المرأة.'],
  commit_3_t: ['Rester honnêtes', 'الصدق معكم'], commit_3: ['Une production responsable et de qualité. Un soin prend soin : il ne guérit pas, et nous ne vous dirons jamais le contraire.', 'إنتاج مسؤول وذو جودة عالية. المستحضر يعتني بالبشرة ولا يعالج الأمراض، ولن نقول لك غير ذلك أبدًا.'],
  story_title: ['Rahma, un mot qui prend soin', 'الرحمة، كلمة تعتني بك'],
  story_1: ['En arabe, « rahma » parle de douceur, de tendresse et de bienveillance. C’est le geste d’une mère qui masse les mains de son enfant, l’huile que l’on réchauffe avant de la partager.', 'الرحمة في لغتنا لطف وحنان ورفق. هي يد أمٍّ تدلّك يدي طفلها، وزيت ندفّئه قبل أن نتقاسمه.'],
  story_2: ['Nous avons donné ce nom à notre boutique pour ne pas l’oublier : prendre soin de sa peau, c’est d’abord être doux avec soi-même.', 'اخترنا هذا الاسم حتى لا ننسى أن العناية بالبشرة تبدأ بالرفق بالنفس.'],
  story_cta: ['Lire notre histoire', 'اقرأ قصتنا'],
  tiktok_title: ['Suivez-nous sur TikTok', 'تابعونا على تيك توك'],
  tiktok_text: ['Gestes, textures et coulisses, en vidéo.', 'خطوات وقوام وكواليس، بالفيديو.'],
  tiktok_open: ['Ouvrir sur TikTok', 'افتح على تيك توك'],
  tiktok_cta: ['Voir notre page TikTok', 'زوروا صفحتنا على تيك توك'],
  video_slot: ['LIEN VIDÉO', 'رابط الفيديو'], video_label: ['Vidéo TikTok', 'فيديو تيك توك'],
  reviews_title: ['Vos mots', 'كلماتكم'],
  reviews_empty: ['Vous avez essayé un soin Rahmabio ? Racontez-nous. Les premiers avis de nos clients apparaîtront ici.', 'هل جرّبتم أحد مستحضرات Rahmabio؟ أخبرونا برأيكم. ستظهر هنا أولى آراء زبائننا.'],
  reviews_cta: ['Donner mon avis', 'أشارك رأيي'],
  reviews_note: ['Votre avis nous parvient sur WhatsApp. Nous le publions avec votre accord.', 'يصلنا رأيكم عبر واتساب، ولا ننشره إلا بموافقتكم.'],
  wa_review: ['Bonjour Rahmabio, voici mon avis.\nProduit :\nMon avis :\nMon prénom et ma ville :\nJ’accepte sa publication sur le site (oui / non) :', 'السلام عليكم Rahmabio، هذا رأيي.\nالمنتج:\nرأيي:\nاسمي ومدينتي:\nأوافق على نشره في الموقع (نعم / لا):'],
  news_title: ['Un peu de douceur dans votre boîte mail', 'قليل من اللطف في بريدك'],
  news_text: ['Nos nouveautés et quelques gestes simples, de temps en temps.', 'جديدنا وبعض الخطوات البسيطة، من حين لآخر.'],
  news_label: ['Votre adresse e-mail', 'بريدك الإلكتروني'], news_cta: ['Je m’inscris', 'اشترك'],
  news_ok: ['Merci, votre adresse est bien enregistrée.', 'شكرًا، تم تسجيل بريدك.'],

  // Boutique et cartes
  shop_title: ['La boutique', 'المتجر'], shop_text: ['Prenez votre temps. Chaque soin a sa fiche complète.', 'خذ وقتك. لكل منتج صفحته الكاملة.'],
  all: ['Tout voir', 'الكل'], filters: ['Filtres', 'تصفية'], category: ['Catégorie', 'الفئة'], need: ['Peau et cheveux', 'البشرة والشعر'],
  need_any: ['Tous les types', 'كل الأنواع'], price: ['Prix', 'السعر'], price_max: ['Prix maximum', 'السعر الأقصى'], sort: ['Trier par', 'ترتيب حسب'],
  sort_reco: ['Sélection', 'مختاراتنا'], sort_asc: ['Prix croissant', 'الأقل سعرًا'], sort_desc: ['Prix décroissant', 'الأعلى سعرًا'], sort_name: ['Nom', 'الاسم'],
  search_ph: ['Un soin, une plante…', 'منتج أو نبتة…'], apply: ['Appliquer', 'تطبيق'], reset: ['Effacer les filtres', 'مسح التصفية'],
  count_one: ['soin', 'منتج'], count_many: ['soins', 'منتجات'],
  empty_shop: ['Aucun soin ne correspond à ces filtres. Essayez d’en retirer un.', 'لا يوجد منتج مطابق. جرّب إزالة أحد عوامل التصفية.'],
  add: ['Ajouter', 'أضف'], add_cart: ['Ajouter au panier', 'أضف إلى السلة'], added: ['Ajouté au panier', 'أُضيف إلى السلة'], sold_out: ['Épuisé', 'نفد'],
  low_stock: ['Plus que {n} en stock', 'بقي {n} فقط'], in_stock: ['En stock', 'متوفر'],

  // Fiche produit
  benefits: ['Bienfaits', 'المزايا'], ingredients: ['Liste complète des ingrédients', 'قائمة المكوّنات الكاملة'],
  ingredients_note: ['* Ingrédient issu de l’agriculture biologique. ** Composant naturel des huiles essentielles.', '* مكوّن من الزراعة العضوية. ** مكوّن طبيعي في الزيوت العطرية.'],
  usage: ['Conseils d’utilisation', 'طريقة الاستعمال'], caution: ['Précautions', 'احتياطات'], certification: ['Certification', 'الشهادة'],
  size: ['Contenance', 'السعة'], qty: ['Quantité', 'الكمية'], suits: ['Convient à', 'مناسب لـ'], similar: ['Dans le même esprit', 'من نفس الروح'],
  share: ['Partager', 'مشاركة'], share_wa: ['Partager sur WhatsApp', 'مشاركة عبر واتساب'], share_tt: ['Partager sur TikTok', 'مشاركة على تيك توك'],
  copied: ['Lien copié. Collez-le dans TikTok.', 'تم نسخ الرابط. ألصقه في تيك توك.'],
  photo: ['Photo', 'صورة'], example_note: ['Produit d’exemple : nom, prix et composition sont à remplacer.', 'منتج للمثال: الاسم والسعر والمكوّنات ستُستبدل.'],
  cosmetic_note: ['Ce soin est un cosmétique. Il ne remplace pas un avis médical.', 'هذا مستحضر تجميل ولا يغني عن استشارة الطبيب.'],
  pay_line: ['Paiement à la livraison ou par mobile', 'الدفع عند الاستلام أو عبر الهاتف'],

  // Panier et commande
  cart_title: ['Votre panier', 'سلتك'], cart_empty: ['Votre panier est encore vide. Prenez le temps de flâner.', 'سلتك فارغة حتى الآن. خذ وقتك في التصفح.'],
  subtotal: ['Sous-total', 'المجموع الفرعي'], discount: ['Remise', 'التخفيض'], delivery: ['Livraison', 'التوصيل'], total: ['Total', 'المجموع'],
  total_ex: ['Total hors livraison', 'المجموع دون التوصيل'], fee_tbd: ['À confirmer avec vous', 'يُؤكَّد معك'], free: ['Offerte', 'مجاني'],
  checkout: ['Passer la commande', 'إتمام الطلب'], checkout_title: ['Votre commande', 'طلبك'], checkout_text: ['Pas de compte à créer. Quelques lignes suffisent.', 'لا حاجة إلى إنشاء حساب. بضعة أسطر تكفي.'],
  continue: ['Continuer mes achats', 'متابعة التسوق'], remove: ['Retirer', 'إزالة'], less: ['Diminuer la quantité', 'إنقاص الكمية'], more: ['Augmenter la quantité', 'زيادة الكمية'],
  order_wa: ['Commander par WhatsApp', 'اطلب عبر واتساب'],
  f_name: ['Nom complet', 'الاسم الكامل'], f_phone: ['Téléphone', 'الهاتف'], f_phone_help: ['Nous vous appelons pour confirmer la livraison.', 'سنتصل بك لتأكيد التوصيل.'],
  f_zone: ['Zone de livraison', 'منطقة التوصيل'], f_address: ['Quartier et repères', 'الحي وعلامات مميّزة'], f_address_ph: ['Quartier, rue, un repère connu', 'الحي، الشارع، معلم معروف'],
  f_note: ['Un mot pour nous (facultatif)', 'ملاحظة لنا (اختياري)'], f_promo: ['Code promo', 'رمز التخفيض'], f_pay: ['Paiement', 'الدفع'],
  pay_cod: ['À la livraison', 'عند الاستلام'], pay_cod_d: ['Vous réglez en recevant votre colis.', 'تدفع عند استلام طلبك.'],
  pay_mobile: ['Paiement mobile', 'الدفع عبر الهاتف'], pay_mobile_d: ['Le numéro à créditer s’affiche après la commande.', 'يظهر رقم الدفع بعد تأكيد الطلب.'],
  provider: ['Votre application', 'تطبيقك'], confirm: ['Confirmer la commande', 'تأكيد الطلب'], sending: ['Un instant…', 'لحظة…'],
  promo_ok: ['Code appliqué.', 'تم تطبيق الرمز.'],
  thanks_title: ['Merci, {name}', 'شكرًا، {name}'], thanks_text: ['Votre commande est bien arrivée chez nous. Nous vous appelons très vite pour convenir de la livraison.', 'وصلنا طلبك. سنتصل بك قريبًا للاتفاق على التوصيل.'],
  order_ref: ['Commande', 'الطلب'], recap: ['Récapitulatif', 'ملخص الطلب'],
  pay_steps: ['Pour régler avec {p}', 'للدفع عبر {p}'], pay_send: ['Envoyez {total} au numéro :', 'أرسل {total} إلى الرقم:'],
  pay_wait: ['Attendez notre appel : nous vous donnerons le montant exact, livraison comprise.', 'انتظر اتصالنا: سنعطيك المبلغ النهائي شاملًا التوصيل.'],
  pay_ref: ['Référence de la transaction', 'مرجع العملية'], pay_ref_send: ['Envoyer la référence', 'إرسال المرجع'], pay_ref_ok: ['Merci, nous vérifions votre paiement.', 'شكرًا، نتحقق من الدفع.'],
  send_wa: ['Envoyer le récapitulatif sur WhatsApp', 'إرسال الملخص عبر واتساب'],
  number_todo: ['[NUMÉRO À COMPLÉTER]', '[الرقم: يُستكمل]'],

  // Messages WhatsApp
  wa_hello: ['Bonjour Rahmabio, j’aimerais un conseil.', 'السلام عليكم Rahmabio، أحتاج إلى نصيحة.'],
  wa_order: ['Bonjour Rahmabio, je souhaite commander :', 'السلام عليكم Rahmabio، أرغب في طلب:'],
  wa_placed: ['Bonjour Rahmabio, voici ma commande', 'السلام عليكم Rahmabio، هذا طلبي'],

  // Contact
  contact_title: ['Parlons-en', 'لنتحدث'], contact_text: ['Une hésitation, une question sur un ingrédient ? Écrivez-nous, nous répondons avec plaisir.', 'لديك سؤال أو تردد حول مكوّن؟ راسلنا، يسعدنا الرد.'],
  c_contact: ['Téléphone ou e-mail', 'الهاتف أو البريد الإلكتروني'], c_body: ['Votre message', 'رسالتك'], c_send: ['Envoyer', 'إرسال'], c_ok: ['Merci, votre message est bien arrivé.', 'شكرًا، وصلتنا رسالتك.'],
  address: ['Adresse', 'العنوان'], hours: ['Horaires', 'أوقات العمل'], phone: ['Téléphone', 'الهاتف'], email: ['E-mail', 'البريد الإلكتروني'],

  // Erreurs
  e404_title: ['Cette page s’est envolée', 'هذه الصفحة طارت مع الريح'], e404_text: ['Elle a peut-être changé d’adresse. La boutique, elle, est toujours là.', 'ربما تغيّر عنوانها، لكن المتجر ما زال هنا.'],
  e_generic: ['Quelque chose n’a pas fonctionné. Réessayez dans un instant.', 'حدث خطأ ما. حاول مرة أخرى بعد لحظات.'],
  e_network: ['Connexion interrompue. Vérifiez votre réseau puis réessayez.', 'انقطع الاتصال. تحقق من الشبكة ثم أعد المحاولة.'],
  e_name: ['Indiquez votre nom.', 'اكتب اسمك.'], e_phone: ['Indiquez un numéro à 8 chiffres (ou avec l’indicatif du pays).', 'اكتب رقمًا من 8 أرقام (أو مع رمز البلد).'],
  e_zone: ['Choisissez une zone de livraison.', 'اختر منطقة التوصيل.'], e_address: ['Indiquez votre quartier ou un repère.', 'اكتب الحي أو علامة مميّزة.'],
  e_payment: ['Choisissez un moyen de paiement.', 'اختر وسيلة الدفع.'], e_provider: ['Choisissez votre application de paiement.', 'اختر تطبيق الدفع.'],
  e_email: ['Cette adresse e-mail semble incomplète.', 'يبدو أن البريد الإلكتروني غير مكتمل.'], e_message: ['Écrivez votre message et un moyen de vous répondre.', 'اكتب رسالتك ووسيلة للرد عليك.'],
  e_cart: ['Votre panier est vide.', 'سلتك فارغة.'], e_stock: ['« {name} » : il n’en reste que {n}. Ajustez votre panier.', '«{name}»: بقي {n} فقط. عدّل سلتك.'],
  e_gone: ['Un soin de votre panier n’est plus en vente. Nous l’avons retiré.', 'لم يعد أحد المنتجات متوفرًا، فأزلناه من سلتك.'],
  e_promo: ['Ce code n’est pas valable.', 'هذا الرمز غير صالح.'], e_promo_min: ['Ce code s’applique à partir de {n}.', 'يُطبَّق هذا الرمز ابتداءً من {n}.'],
  e_many: ['Trop de tentatives. Patientez quelques minutes.', 'محاولات كثيرة. انتظر بضع دقائق.'], e_ref: ['Indiquez la référence reçue.', 'اكتب المرجع الذي وصلك.'],
};

const LANGS = ['fr', 'ar'];
// Typographie française : espaces insécables devant : ; ! ? » et après «.
const fine = (s) => s.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const t = (lang, key, vars) => {
  const e = T[key];
  if (!e) throw new Error('Texte manquant : ' + key);
  let s = lang === 'ar' ? e[1] : fine(e[0]);
  if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(vars[k]);
  return s;
};
const nf = new Intl.NumberFormat('fr-FR');
// Montants : « 1 290 MRU ». Chiffres occidentaux dans les deux langues (usage courant en Mauritanie).
// En arabe, le montant est isolé de gauche à droite pour rester « 1 290 MRU ».
const money = (lang, n) => {
  const s = `${nf.format(n).replace(/\s/g, '\u00a0')}\u00a0${t(lang, 'currency')}`;
  return lang === 'ar' ? `\u2066${s}\u2069` : s;
};

module.exports = { T, LANGS, t, money, fine };
