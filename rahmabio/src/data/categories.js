'use strict';

// Les univers de la boutique. `slug` sert d'adresse : /boutique/visage
exports.CATEGORIES = [
  { slug: 'visage', photo: '/img/produits/baumes-a-levres-duo', fr: 'Soins du visage', ar: 'العناية بالوجه', desc_fr: 'Nettoyer, hydrater, prendre un instant pour soi.', desc_ar: 'تنظيف وترطيب ولحظة هدوء لنفسك.' },
  { slug: 'corps', photo: '/img/rayons/corps', fr: 'Soins du corps', ar: 'العناية بالجسم', desc_fr: 'Beurres et soins généreux, à masser doucement.', desc_ar: 'زبدة وعناية سخيّة تُدلَّك برفق.' },
  { slug: 'cheveux', fr: 'Cheveux', ar: 'الشعر', desc_fr: 'Des gestes simples pour toutes les chevelures.', desc_ar: 'خطوات بسيطة لكل أنواع الشعر.' },
  { slug: 'huiles', photo: '/img/rayons/huiles-evoluderm', fr: 'Huiles végétales', ar: 'الزيوت النباتية', desc_fr: 'Des huiles à masser doucement, pour la peau et les cheveux.', desc_ar: 'زيوت تُدلَّك برفق للبشرة والشعر.' },
  { slug: 'parfums', photo: '/img/produits/parfum-10ml-flacon', fr: 'Parfums', ar: 'العطور', desc_fr: 'Une touche de parfum, à emporter partout.', desc_ar: 'لمسة عطر ترافقك أينما كنت.' },
  { slug: 'savons', fr: 'Savons naturels', ar: 'الصابون الطبيعي', desc_fr: 'Des pains de savon à la mousse douce.', desc_ar: 'قطع صابون برغوة ناعمة.' },
  { slug: 'coffrets', fr: 'Coffrets cadeaux', ar: 'علب الهدايا', desc_fr: 'Offrir un peu de douceur à ceux que l’on aime.', desc_ar: 'أهدِ قليلًا من اللطف لمن تحب.' },
];

// Filtre « type de peau ou de cheveux ».
exports.NEEDS = [
  { slug: 'peau-seche', group: 'peau', fr: 'Peau sèche', ar: 'بشرة جافة' },
  { slug: 'peau-mixte', group: 'peau', fr: 'Peau mixte à grasse', ar: 'بشرة مختلطة إلى دهنية' },
  { slug: 'peau-sensible', group: 'peau', fr: 'Peau sensible', ar: 'بشرة حساسة' },
  { slug: 'peau-normale', group: 'peau', fr: 'Peau normale', ar: 'بشرة عادية' },
  { slug: 'cheveux-secs', group: 'cheveux', fr: 'Cheveux secs', ar: 'شعر جاف' },
  { slug: 'cheveux-boucles', group: 'cheveux', fr: 'Cheveux bouclés à crépus', ar: 'شعر مجعّد' },
  { slug: 'cheveux-gras', group: 'cheveux', fr: 'Cheveux gras', ar: 'شعر دهني' },
];

exports.PROVIDERS = ['Bankily', 'Masrvi', 'Sedad'];

exports.ORDER_STATUS = {
  nouvelle: 'Nouvelle', confirmee: 'Confirmée', expediee: 'En livraison', livree: 'Livrée', annulee: 'Annulée',
};
exports.PAYMENT_STATUS = { a_payer: 'À payer', a_verifier: 'À vérifier', payee: 'Payée', remboursee: 'Remboursée' };
