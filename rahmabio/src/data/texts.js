'use strict';

const { fine } = require('../i18n');

// Textes longs des pages d'information. Aucun délai, montant ou statut n'est
// inventé : ces valeurs viennent des réglages de l'espace administrateur.
const deep = (v) => (typeof v === 'string' ? fine(v) : Array.isArray(v) ? v.map(deep) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])));

exports.fr = deep({
  about: [
    ['Ce que nous choisissons', 'Uniquement des cosmétiques bio. Des plantes que l’on reconnaît, des formules que l’on peut lire, des textures que l’on a plaisir à retrouver chaque jour.'],
    ['Ce que nous vous devons', 'La vérité, d’abord. Nous affichons la liste complète des ingrédients, nous vous disons quand un soin ne vous convient peut-être pas, et nous ne promettons jamais de miracle. Un cosmétique embellit, assouplit, parfume. Pour un problème de peau, c’est un médecin qu’il faut voir.'],
  ],
  founders: 'Notre histoire',
  founders_todo: '[À COMPLÉTER : qui a créé Rahmabio, où et quand, et ce qui vous a donné envie de commencer]',
  faq_title: 'Questions fréquentes',
  faq: [
    ['Faut-il créer un compte pour commander ?', 'Non. Votre nom, un numéro de téléphone et votre quartier suffisent.'],
    ['Comment puis-je payer ?', 'En espèces à la livraison, ou par paiement mobile. Dans ce cas, le numéro à créditer s’affiche juste après la commande, et vous nous envoyez la référence de la transaction.'],
    ['Puis-je commander par WhatsApp ?', 'Bien sûr. Remplissez votre panier puis touchez le bouton WhatsApp : votre liste est déjà écrite, il ne reste qu’à l’envoyer.'],
    ['Comment choisir un soin adapté à ma peau ?', 'Dans la boutique, le filtre « Peau et cheveux » vous guide. En cas d’hésitation, écrivez-nous : nous prenons le temps de répondre.'],
    ['Faut-il tester un produit avant de l’utiliser ?', 'Oui, toujours. Appliquez une petite quantité au creux du coude et attendez 24 heures. En cas de rougeur ou de démangeaison, rincez et n’utilisez pas le soin.'],
    ['Ces soins peuvent-ils traiter un problème de peau ?', 'Non. Ce sont des cosmétiques : ils nettoient, hydratent et embellissent. Pour toute affection de la peau ou des cheveux, consultez un professionnel de santé.'],
    ['Comment conserver mes produits ?', 'À l’abri de la chaleur et de la lumière, bien refermés. Une huile végétale ou un beurre peut figer ou fondre selon la température : c’est naturel.'],
  ],
  faq_more: 'Une autre question ?',
  shipping: {
    lead: 'Nous vous appelons après chaque commande pour convenir du moment et du lieu.', zones: 'Zones, frais et délais', zone: 'Zone', fee: 'Frais', delay: 'Délai',
    free: 'La livraison est offerte à partir de {n} d’achat.', how: 'Comment se passe la livraison',
    steps: ['Vous passez commande sur le site ou par WhatsApp.', 'Nous vous appelons pour confirmer l’adresse et les frais.', 'Vous recevez votre colis et réglez à ce moment-là, sauf si vous avez déjà payé par mobile.'],
    returns: 'Retours et échanges', returns_ok: 'Vous pouvez nous retourner un produit non ouvert dans les {n} jours suivant la livraison. Écrivez-nous et nous organisons l’échange ou le remboursement.',
    returns_todo: '[À COMPLÉTER : délai de retour et conditions de remboursement]',
    hygiene: 'Pour des raisons d’hygiène, un cosmétique ouvert ne peut pas être repris.', broken: 'Un produit abîmé ou une erreur dans le colis ? Envoyez-nous une photo sur WhatsApp, nous trouverons ensemble la bonne solution.',
  },
  legal: {
    editor: 'Éditeur du site', name: 'Nom ou raison sociale', id: 'Registre du commerce', manager: 'Responsable de la publication', host: 'Hébergeur',
    sections: [
      ['Vos données personnelles', ['Nous recueillons seulement ce qui est nécessaire pour préparer et livrer votre commande : nom, téléphone, adresse, contenu du panier. Votre e-mail n’est demandé que pour la lettre.', 'Ces informations ne sont ni vendues ni louées. Vous pouvez demander à les consulter, les corriger ou les supprimer en nous écrivant.']],
      ['Cookies et services tiers', ['Votre panier est conservé dans votre navigateur. Nous n’utilisons pas de cookie publicitaire.', 'Les vidéos sont diffusées par le lecteur officiel de TikTok, qui peut déposer ses propres cookies lorsqu’elles apparaissent à l’écran. Les boutons WhatsApp ouvrent un service de Meta.']],
      ['Nature des produits', ['Les produits présentés sont des cosmétiques. Ils ne sont pas des médicaments et ne remplacent pas un avis médical.']],
      ['Propriété intellectuelle', ['Le nom, le logo, les textes et les images de ce site appartiennent à Rahmabio ou sont utilisés avec autorisation.']],
    ],
  },
});

// Variantes utilisées quand toutes les ventes passent par WhatsApp (réglage sales_mode).
// Les questions remplacent les trois premières de la FAQ.
exports.wa = {
  fr: deep({
    faq: [
      ['Comment passer commande ?', 'Ajoutez vos soins au panier, puis touchez « Commander par WhatsApp ». Votre liste est déjà écrite, il ne reste qu’à l’envoyer. Aucun compte à créer.'],
      ['Comment connaître le prix ?', 'S’il n’est pas affiché sur la fiche, nous vous le donnons sur WhatsApp, avant que vous ne confirmiez quoi que ce soit.'],
      ['Comment puis-je payer ?', 'Nous en convenons ensemble sur WhatsApp : à la livraison ou par paiement mobile.'],
    ],
    shipping: { lead: 'Nous convenons ensemble du moment et du lieu, sur WhatsApp.', steps: ['Vous nous envoyez votre commande sur WhatsApp.', 'Nous confirmons avec vous le prix, l’adresse et les frais de livraison.', 'Vous recevez votre colis à l’endroit convenu.'] },
  }),
  ar: {
    faq: [
      ['كيف أطلب؟', 'أضف منتجاتك إلى السلة ثم اضغط «اطلب عبر واتساب». قائمتك مكتوبة مسبقًا وما عليك إلا إرسالها، دون إنشاء حساب.'],
      ['كيف أعرف السعر؟', 'إن لم يظهر في صفحة المنتج، نخبرك به عبر واتساب قبل أن تؤكد أي شيء.'],
      ['كيف يمكنني الدفع؟', 'نتفق على ذلك معًا عبر واتساب: عند الاستلام أو عبر الهاتف.'],
    ],
    shipping: { lead: 'نتفق معًا على الوقت والمكان عبر واتساب.', steps: ['ترسل لنا طلبك عبر واتساب.', 'نؤكد معك السعر والعنوان ورسوم التوصيل.', 'تستلم طلبك في المكان المتفق عليه.'] },
  },
};

exports.ar = {
  about: [
    ['ما الذي نختاره', 'مستحضرات تجميل عضوية فقط. نباتات نعرفها، وتركيبات يمكن قراءتها، وقوام نستمتع به كل يوم.'],
    ['ما ندين لك به', 'الصدق أولًا. ننشر قائمة المكوّنات كاملة، ونخبرك إن كان المنتج قد لا يناسبك، ولا نعد أبدًا بالمعجزات. المستحضر يجمّل ويليّن ويعطّر، أما مشاكل البشرة فمكانها عند الطبيب.'],
  ],
  founders: 'قصتنا',
  founders_todo: '[يُستكمل: من أسّس Rahmabio، أين ومتى، وما الذي دفعكم إلى البداية]',
  faq_title: 'الأسئلة الشائعة',
  faq: [
    ['هل يجب إنشاء حساب للطلب؟', 'لا. يكفي اسمك ورقم هاتفك والحي الذي تسكن فيه.'],
    ['كيف يمكنني الدفع؟', 'نقدًا عند الاستلام، أو عبر الهاتف. في هذه الحالة يظهر رقم الدفع مباشرة بعد الطلب، ثم ترسل لنا مرجع العملية.'],
    ['هل يمكنني الطلب عبر واتساب؟', 'بالتأكيد. املأ سلتك ثم اضغط زر واتساب: قائمتك مكتوبة مسبقًا وما عليك إلا إرسالها.'],
    ['كيف أختار ما يناسب بشرتي؟', 'في المتجر، تساعدك تصفية «البشرة والشعر». وإن ترددت فراسلنا، نأخذ وقتنا في الرد.'],
    ['هل يجب تجربة المنتج قبل استعماله؟', 'نعم، دائمًا. ضع كمية صغيرة على باطن المرفق وانتظر 24 ساعة. عند ظهور احمرار أو حكة، اشطف ولا تستعمل المنتج.'],
    ['هل تعالج هذه المنتجات مشاكل البشرة؟', 'لا. هي مستحضرات تجميل: تنظّف وترطّب وتجمّل. لأي مشكلة في البشرة أو الشعر، استشر مختصًا في الصحة.'],
    ['كيف أحفظ منتجاتي؟', 'بعيدًا عن الحرارة والضوء، مع إحكام الإغلاق. قد يتجمّد الزيت النباتي أو تذوب الزبدة حسب الحرارة، وهذا أمر طبيعي.'],
  ],
  faq_more: 'لديك سؤال آخر؟',
  shipping: {
    lead: 'نتصل بك بعد كل طلب للاتفاق على الوقت والمكان.', zones: 'المناطق والرسوم والمدة', zone: 'المنطقة', fee: 'الرسوم', delay: 'المدة',
    free: 'التوصيل مجاني ابتداءً من {n}.', how: 'كيف يتم التوصيل',
    steps: ['تطلب من الموقع أو عبر واتساب.', 'نتصل بك لتأكيد العنوان والرسوم.', 'تستلم طلبك وتدفع عندها، إلا إذا دفعت مسبقًا عبر الهاتف.'],
    returns: 'الإرجاع والاستبدال', returns_ok: 'يمكنك إرجاع منتج غير مفتوح خلال {n} أيام من الاستلام. راسلنا وسننظّم الاستبدال أو استرداد المبلغ.',
    returns_todo: '[يُستكمل: مدة الإرجاع وشروط استرداد المبلغ]',
    hygiene: 'لأسباب صحية، لا يمكن استرجاع مستحضر تم فتحه.', broken: 'منتج متضرر أو خطأ في الطلب؟ أرسل لنا صورة عبر واتساب وسنجد الحل المناسب معًا.',
  },
  legal: {
    editor: 'ناشر الموقع', name: 'الاسم أو الشركة', id: 'السجل التجاري', manager: 'مسؤول النشر', host: 'الاستضافة',
    sections: [
      ['بياناتك الشخصية', ['نجمع فقط ما يلزم لتحضير طلبك وتوصيله: الاسم والهاتف والعنوان ومحتوى السلة. ولا نطلب بريدك الإلكتروني إلا للنشرة.', 'لا نبيع هذه المعلومات ولا نؤجّرها. يمكنك طلب الاطلاع عليها أو تصحيحها أو حذفها بمراسلتنا.']],
      ['ملفات الارتباط والخدمات الخارجية', ['تُحفظ سلتك في متصفحك. لا نستعمل ملفات ارتباط إعلانية.', 'تُعرض مقاطع الفيديو عبر مشغّل تيك توك الرسمي، وقد يضع ملفاته الخاصة عند ظهورها. وتفتح أزرار واتساب خدمة تابعة لشركة ميتا.']],
      ['طبيعة المنتجات', ['المنتجات المعروضة مستحضرات تجميل، وليست أدوية ولا تغني عن استشارة الطبيب.']],
      ['الملكية الفكرية', ['الاسم والشعار والنصوص والصور في هذا الموقع ملك لـ Rahmabio أو تُستعمل بإذن.']],
    ],
  },
};
