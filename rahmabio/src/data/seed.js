'use strict';

// ------------------------------------------------------------------
// 8 PRODUITS D'EXEMPLE — à remplacer dans l'espace administrateur.
// Noms, prix, contenances et compositions sont FICTIFS. Chaque fiche porte
// is_example = 1 : badge « Exemple » sur le site et page non indexée.
// ------------------------------------------------------------------
const CERT_FR = '[CERTIFICATION À COMPLÉTER : organisme, référence et justificatif]';
const CERT_AR = '[الشهادة: تُستكمل — الجهة والمرجع والوثيقة]';
const CAUTION_FR = 'Usage externe uniquement.\nFaites un essai au creux du coude 24 h avant la première utilisation.\nÉvitez le contact avec les yeux.\nTenez hors de portée des enfants.\nEn cas de grossesse, d’allergie connue ou de traitement en cours, demandez conseil à un professionnel de santé.';
const CAUTION_AR = 'للاستعمال الخارجي فقط.\nجرّبي كمية صغيرة على باطن المرفق قبل 24 ساعة من أول استعمال.\nتجنّبي ملامسة العينين.\nيُحفظ بعيدًا عن متناول الأطفال.\nفي حالة الحمل أو الحساسية أو أثناء أي علاج، استشيري مختصًا في الصحة.';

const p = (o) => ({ cert_fr: CERT_FR, cert_ar: CERT_AR, caution_fr: CAUTION_FR, caution_ar: CAUTION_AR, is_example: 1, active: 1, featured: 0, compare_price: 0, ...o });
const img1 = (slug) => JSON.stringify([`/img/produits/${slug}-1`]);
const img = (slug) => JSON.stringify([`/img/produits/${slug}-1`, `/img/produits/${slug}-2`]);

exports.PRODUCTS = [
  p({
    slug: 'creme-visage-aloe-vera', category: 'visage', size: '50 ml', price: 690, stock: 24, featured: 1, needs: 'peau-seche,peau-sensible,peau-normale',
    name_fr: 'Crème visage à l’aloe vera', name_ar: 'كريم الوجه بالألوفيرا',
    short_fr: 'Une crème légère et fraîche pour accompagner la peau du matin au soir.', short_ar: 'كريم خفيف ومنعش يرافق بشرتك من الصباح إلى المساء.',
    benefits_fr: 'Laisse la peau souple et confortable\nTexture fondante, sans film gras\nParfum discret de plante fraîche', benefits_ar: 'يترك البشرة ليّنة ومرتاحة\nقوام يذوب دون أثر دهني\nرائحة نباتية خفيفة',
    ingredients: 'Aloe Barbadensis Leaf Juice*, Aqua, Helianthus Annuus Seed Oil*, Butyrospermum Parkii Butter*, Glycerin, Cetearyl Alcohol, Glyceryl Stearate, Tocopherol, Benzyl Alcohol, Dehydroacetic Acid.',
    usage_fr: 'Prélevez une noisette de crème.\nRéchauffez-la entre vos doigts.\nAppliquez sur le visage et le cou propres, par petits mouvements vers le haut.', usage_ar: 'خذي كمية بحجم حبة بندق.\nدفّئيها بين أصابعك.\nضعيها على وجه وعنق نظيفين بحركات خفيفة نحو الأعلى.',
  }),
  p({
    slug: 'serum-visage-graines-de-figue', category: 'visage', size: '30 ml', price: 890, stock: 15, featured: 1, needs: 'peau-seche,peau-mixte,peau-normale',
    name_fr: 'Sérum aux graines de figue de Barbarie', name_ar: 'سيروم بذور التين الشوكي',
    short_fr: 'Quelques gouttes suffisent pour un massage du soir, lent et apaisant.', short_ar: 'بضع قطرات تكفي لتدليك مسائي هادئ.',
    benefits_fr: 'Nourrit la peau et lui donne un bel éclat naturel\nToucher sec, pénètre rapidement\nFlacon compte-gouttes facile à doser', benefits_ar: 'يغذّي البشرة ويمنحها إشراقة طبيعية\nملمس جاف يتشرّب بسرعة\nقطّارة سهلة الاستعمال',
    ingredients: 'Opuntia Ficus-Indica Seed Oil*, Simmondsia Chinensis Seed Oil*, Argania Spinosa Kernel Oil*, Tocopherol, Pelargonium Graveolens Oil*, Citronellol**, Geraniol**, Linalool**.',
    usage_fr: 'Déposez 3 à 4 gouttes au creux de la main.\nPressez doucement sur le visage propre et légèrement humide.\nMassez du centre vers l’extérieur.', usage_ar: 'ضعي 3 إلى 4 قطرات في راحة اليد.\nاضغطي بلطف على وجه نظيف ورطب قليلًا.\nدلّكي من الوسط نحو الخارج.',
  }),
  p({
    slug: 'beurre-corporel-karite', category: 'corps', size: '200 ml', price: 540, stock: 30, featured: 1, needs: 'peau-seche,peau-sensible,peau-normale',
    name_fr: 'Beurre corporel au karité', name_ar: 'زبدة الجسم بالكاريتي',
    short_fr: 'Un beurre onctueux qui fond au contact de la peau après la douche.', short_ar: 'زبدة كريمية تذوب على البشرة بعد الاستحمام.',
    benefits_fr: 'Enveloppe les peaux sèches d’une sensation de confort\nIdéal sur les coudes, les genoux et les mains\nUne petite quantité suffit', benefits_ar: 'تمنح البشرة الجافة إحساسًا بالراحة\nمناسبة للمرفقين والركبتين واليدين\nكمية قليلة تكفي',
    ingredients: 'Butyrospermum Parkii Butter*, Cocos Nucifera Oil*, Helianthus Annuus Seed Oil*, Cera Alba*, Tocopherol, Vanilla Planifolia Fruit Extract*.',
    usage_fr: 'Prélevez un peu de beurre et chauffez-le entre vos paumes.\nMassez sur la peau encore tiède.\nLaissez pénétrer avant de vous habiller.', usage_ar: 'خذي قليلًا من الزبدة ودفّئيها بين راحتيك.\nدلّكي البشرة وهي دافئة.\nانتظري حتى تتشرّبها قبل ارتداء الملابس.',
  }),
  p({
    slug: 'masque-cheveux-hibiscus', category: 'cheveux', size: '250 ml', price: 620, stock: 18, featured: 1, needs: 'cheveux-secs,cheveux-boucles',
    name_fr: 'Masque cheveux à l’hibiscus', name_ar: 'قناع الشعر بالكركديه',
    short_fr: 'Un soin crémeux pour démêler sans tirer et retrouver des longueurs souples.', short_ar: 'عناية كريمية لفك التشابك بلطف وأطراف ليّنة.',
    benefits_fr: 'Facilite le démêlage\nLaisse les longueurs douces et brillantes\nPensé pour les cheveux secs, bouclés ou crépus', benefits_ar: 'يسهّل فك التشابك\nيترك الأطراف ناعمة ولامعة\nمناسب للشعر الجاف والمجعّد',
    ingredients: 'Aqua, Hibiscus Sabdariffa Flower Extract*, Cocos Nucifera Oil*, Cetearyl Alcohol, Behentrimonium Chloride, Aloe Barbadensis Leaf Juice*, Glycerin, Benzyl Alcohol, Dehydroacetic Acid.',
    usage_fr: 'Appliquez sur cheveux lavés et essorés, des longueurs aux pointes.\nLaissez poser 10 à 15 minutes.\nDémêlez délicatement puis rincez.', usage_ar: 'ضعيه على شعر مغسول ومعصور، من الأطوال إلى الأطراف.\nاتركيه من 10 إلى 15 دقيقة.\nفكّي التشابك برفق ثم اشطفي.',
  }),
  p({
    slug: 'huile-de-baobab', category: 'huiles', size: '100 ml', price: 480, stock: 20, needs: 'peau-seche,peau-normale,cheveux-secs,cheveux-boucles',
    name_fr: 'Huile de baobab', name_ar: 'زيت الباوباب',
    short_fr: 'L’arbre du Sahel dans un flacon : une huile dorée pour la peau et les cheveux.', short_ar: 'شجرة الساحل في قارورة: زيت ذهبي للبشرة والشعر.',
    benefits_fr: 'Assouplit la peau après le bain\nGaine les longueurs sèches\nS’utilise pure ou mélangée à votre crème', benefits_ar: 'يليّن البشرة بعد الاستحمام\nيغلّف الأطراف الجافة\nيُستعمل وحده أو مع كريمك المفضّل',
    ingredients: 'Adansonia Digitata Seed Oil*.',
    usage_fr: 'Versez quelques gouttes dans la main.\nMassez la peau encore humide.\nPour les cheveux, appliquez une petite quantité sur les pointes.', usage_ar: 'ضعي بضع قطرات في اليد.\nدلّكي البشرة وهي رطبة.\nللشعر، ضعي كمية صغيرة على الأطراف.',
  }),
  p({
    slug: 'huile-dargan', category: 'huiles', size: '50 ml', price: 560, compare_price: 650, stock: 12, needs: 'peau-seche,peau-mixte,cheveux-secs',
    name_fr: 'Huile d’argan', name_ar: 'زيت الأرغان',
    short_fr: 'Le grand classique des rituels de beauté, pressé à froid.', short_ar: 'كلاسيكية طقوس الجمال، معصور على البارد.',
    benefits_fr: 'Nourrit la peau, les ongles et les pointes\nFini satiné, sans lourdeur\nUn seul ingrédient', benefits_ar: 'يغذّي البشرة والأظافر وأطراف الشعر\nلمسة حريرية دون ثقل\nمكوّن واحد فقط',
    ingredients: 'Argania Spinosa Kernel Oil*.',
    usage_fr: 'Déposez 2 à 5 gouttes selon la zone.\nMassez jusqu’à absorption.\nConservez à l’abri de la lumière.', usage_ar: 'ضعي من 2 إلى 5 قطرات حسب المنطقة.\nدلّكي حتى الامتصاص.\nيُحفظ بعيدًا عن الضوء.',
  }),
  p({
    slug: 'savon-olive-et-avoine', category: 'savons', size: '100 g', price: 180, stock: 60, needs: 'peau-sensible,peau-normale,peau-seche',
    name_fr: 'Savon à l’olive et à l’avoine', name_ar: 'صابون الزيتون والشوفان',
    short_fr: 'Un pain de savon à la mousse crémeuse, pour toute la famille.', short_ar: 'قطعة صابون برغوة كريمية لكل العائلة.',
    benefits_fr: 'Nettoie en douceur\nMousse fine et crémeuse\nEmballage réduit au minimum', benefits_ar: 'ينظّف بلطف\nرغوة ناعمة وكريمية\nتغليف في حدّه الأدنى',
    ingredients: 'Sodium Olivate*, Sodium Cocoate*, Aqua, Glycerin, Avena Sativa Kernel Flour*, Butyrospermum Parkii Butter*.',
    usage_fr: 'Faites mousser entre vos mains mouillées.\nMassez puis rincez.\nLaissez sécher le savon sur un porte-savon ajouré.', usage_ar: 'ارغيه بين يديك المبللتين.\nدلّكي ثم اشطفي.\nاتركي الصابون يجف على حامل مثقوب.',
  }),
  p({
    slug: 'coffret-douceur', category: 'coffrets', size: '100 g + 100 ml + 200 ml', price: 1290, stock: 8, needs: 'peau-seche,peau-normale,peau-sensible',
    name_fr: 'Coffret Douceur', name_ar: 'علبة اللطف',
    short_fr: 'Un savon, une huile et un beurre corporel réunis pour offrir un vrai moment de calme.', short_ar: 'صابون وزيت وزبدة للجسم، معًا لإهداء لحظة هدوء حقيقية.',
    benefits_fr: 'Trois soins complémentaires\nPrêt à offrir\nUne attention simple et utile', benefits_ar: 'ثلاث عنايات متكاملة\nجاهزة للإهداء\nلفتة بسيطة ونافعة',
    ingredients: 'Savon : Sodium Olivate*, Sodium Cocoate*, Aqua, Glycerin, Avena Sativa Kernel Flour*.\nHuile : Adansonia Digitata Seed Oil*.\nBeurre : Butyrospermum Parkii Butter*, Cocos Nucifera Oil*, Tocopherol.',
    usage_fr: 'Commencez par le savon sous la douche.\nMassez l’huile sur la peau humide.\nTerminez par le beurre sur les zones sèches.', usage_ar: 'ابدئي بالصابون أثناء الاستحمام.\nدلّكي الزيت على البشرة الرطبة.\nاختمي بالزبدة على المناطق الجافة.',
  }),
].map((x, i) => ({ ...x, featured: 0, sort: 10 + i, images: img(x.slug) }));

// ------------------------------------------------------------------
// GAMME RAHMABIO — relevée sur les étiquettes fournies par la boutique.
// Prix et stock non communiqués : price 0 = « Prix à confirmer », commande
// impossible tant que le prix n'est pas saisi dans l'administration.
// ------------------------------------------------------------------
const real = (o) => p({ is_example: 0, featured: 1, price: 0, stock: 0, needs: '', ...o });
const pics = (...n) => JSON.stringify(n.map((x) => `/img/produits/${x}`));
const KARITE = {
  category: 'corps', name_fr: 'Chantilly karité', name_ar: 'كريمة الشيا المخفوقة',
  short_fr: 'Source de bien-être, le beurre de karité accompagne depuis toujours la tradition africaine. Notre chantilly l’associe au beurre de cacao et aux huiles de coco, de ricin, d’amande douce, de jojoba et de tournesol, enrichis en extrait de carotte et en vitamine E.', short_ar: 'زبدة الشيا مصدر للراحة، ورفيقة التقاليد الإفريقية منذ القدم. نمزجها في هذه الكريمة المخفوقة مع زبدة الكاكاو وزيوت جوز الهند والخروع واللوز الحلو والجوجوبا ودوّار الشمس، معزّزة بخلاصة الجزر وفيتامين E.',
  benefits_fr: 'Hydrate, nourrit et adoucit la peau\nLaisse une peau douce et soyeuse\nDonne de l’éclat au teint et de la brillance aux cheveux\nUn seul pot pour le visage, le corps et les cheveux', benefits_ar: 'يرطّب البشرة ويغذّيها وينعّمها\nيترك البشرة ناعمة وحريرية\nيمنح الوجه إشراقًا والشعر لمعانًا\nعلبة واحدة للوجه والجسم والشعر',
  ingredients: 'Beurre de karité, beurre de cacao, huile de coco, huile de ricin, huile d’amande douce, huile de jojoba, huile de tournesol, extrait de carotte, vitamine E.',
  usage_fr: 'Prélevez une petite quantité.\nFaites-la fondre entre vos mains.\nMassez doucement la peau, ou appliquez sur les longueurs des cheveux.', usage_ar: 'خذ كمية صغيرة.\nأذبها بين يديك.\nدلّك البشرة برفق، أو ضعها على أطراف الشعر.',
};
const VASELINE = {
  category: 'corps', name_fr: 'Chantilly de vaseline', name_ar: 'كريمة الفازلين المخفوقة',
  short_fr: 'Douceur et protection pour le visage et le corps. Une vaseline fouettée, associée aux beurres de karité et de cacao, aux huiles de coco, de ricin, d’amande douce, de jojoba et de tournesol, et à l’extrait de carotte.', short_ar: 'نعومة وحماية للوجه والجسم. فازلين مخفوق مع زبدة الشيا وزبدة الكاكاو وزيوت جوز الهند والخروع واللوز الحلو والجوجوبا ودوّار الشمس وخلاصة الجزر.',
  benefits_fr: 'Forme un film protecteur qui retient l’hydratation\nAdoucit les peaux sèches et rugueuses\nIdéale pour les coudes, les genoux, les talons et les mains\nTexture fouettée, légère et fondante\nConvient à toute la famille', benefits_ar: 'يشكّل طبقة واقية تحفظ الترطيب\nينعّم البشرة الجافة والخشنة\nمثالي للمرفقين والركبتين والكعبين واليدين\nقوام مخفوق وخفيف يذوب على البشرة\nمناسبة لكامل أفراد الأسرة',
  ingredients: 'Vaseline, beurre de karité, beurre de cacao, huile de coco, huile de ricin, huile d’amande douce, huile de jojoba, huile de tournesol, extrait de carotte.\n[LISTE À VÉRIFIER : l’étiquette des pots photographiés mentionne aussi vitamine E, parfum et colorant]',
  usage_fr: 'Prélevez une petite quantité.\nMassez doucement la peau propre, en insistant sur les zones sèches.', usage_ar: 'خذ كمية صغيرة.\nدلّك البشرة النظيفة برفق مع التركيز على المناطق الجافة.',
};
exports.RANGE = [
  real({ ...KARITE, slug: 'chantilly-karite-200-ml', size: '200 ml', images: pics('chantilly-karite-200ml-coffret', 'chantilly-karite-200ml-pot', 'chantilly-karite-etiquette') }),
  real({
    slug: 'lait-corps-nourrissant', category: 'corps', size: '200 ml', images: pics('lait-corps-nourrissant-coffret', 'lait-corps-nourrissant-pot', 'lait-corps-nourrissant-etiquette'),
    name_fr: 'Lait corps nourrissant', name_ar: 'حليب الجسم المغذي',
    short_fr: 'Un soin complet aux huiles précieuses qui nourrit et adoucit la peau. Son lait fondant, au beurre de karité, convient à tous les types de peaux, pour le visage et le corps.', short_ar: 'عناية متكاملة بالزيوت الثمينة تغذّي البشرة وتنعّمها. حليب يذوب على البشرة بزبدة الشيا، يناسب جميع أنواع البشرة، للوجه والجسم.',
    benefits_fr: 'Nourrit et adoucit la peau\nConvient à tous les types de peaux\nTexture fondante qui pénètre rapidement\nLaisse la peau souple, douce et délicatement satinée', benefits_ar: 'يغذّي البشرة وينعّمها\nيناسب جميع أنواع البشرة\nقوام يذوب ويُمتص بسرعة\nيترك البشرة ليّنة وناعمة ومخملية برقة',
    ingredients: 'Contient du beurre de karité et des huiles précieuses.\n[LISTE COMPLÈTE DES INGRÉDIENTS À COMPLÉTER : elle ne figure pas sur l’étiquette]',
    usage_fr: 'Appliquez chaque jour sur l’ensemble du corps.\nMassez légèrement jusqu’à pénétration complète.', usage_ar: 'ضعه يوميًا على كامل الجسم.\nدلّك بلطف حتى الامتصاص التام.',
  }),
  real({ ...KARITE, slug: 'chantilly-karite', featured: 0, size: '100 ml', images: pics('chantilly-karite-100ml-1', 'chantilly-karite-etiquette') }),
  real({ ...VASELINE, slug: 'chantilly-de-vaseline', size: '100 ml', images: pics('chantilly-de-vaseline-100ml-coffret', 'chantilly-de-vaseline-100ml-pot', 'chantilly-de-vaseline-1') }),
  real({ ...VASELINE, slug: 'chantilly-de-vaseline-200-ml', featured: 0, size: '200 ml', images: pics('chantilly-de-vaseline-200ml-1', 'chantilly-de-vaseline-etiquette') }),
  real({
    slug: 'melange-huiles-precieuses', active: 0, featured: 0, category: 'huiles', size: '', images: pics('melange-huiles-precieuses-1'),
    name_fr: 'Mélange d’huiles précieuses', name_ar: 'مزيج الزيوت الثمينة',
    short_fr: 'Un mélange d’huiles précieuses et nourrissantes, pour la peau et les cheveux.', short_ar: 'مزيج من الزيوت الثمينة والمغذية للبشرة والشعر.',
    benefits_fr: 'Nourrit intensément\nDonne éclat et souplesse aux cheveux et à la peau\nConvient à toute la famille', benefits_ar: 'يغذي بعمق\nيمنح الشعر والبشرة لمعانًا ومرونة\nمناسب لكامل أفراد الأسرة',
    ingredients: '[LISTE DES HUILES À COMPLÉTER : elle ne figure pas sur le dépliant reçu]',
    usage_fr: 'Versez quelques gouttes dans vos mains.\nMassez doucement la peau, ou appliquez sur les longueurs des cheveux.', usage_ar: 'ضع بضع قطرات في يديك.\nدلّك البشرة برفق، أو ضعها على أطراف الشعر.',
  }),
  // Huiles de la marque Evoluderm, revendues par la boutique : textes d'après les étiquettes visibles.
  ...[
    ['carotte', 'Huile de beauté à la carotte', 'زيت الجمال بالجزر', 'Bonne Mine', 'le visage et le corps', 'للوجه والجسم', 'Ravive l’éclat du teint', 'يمنح البشرة إشراقًا'],
    ['ricin', 'Huile de ricin', 'زيت الخروع', '', 'les cheveux, les cils, les sourcils et les ongles', 'للشعر والرموش والحواجب والأظافر', 'Fortifie et revitalise', 'يقوّي ويمنح الحيوية'],
    ['argan', 'Huile de beauté à l’argan', 'زيت الجمال بالأركان', 'Nourrissante', 'le visage, le corps et les cheveux', 'للوجه والجسم والشعر', 'Hydrate et revitalise', 'يرطّب ويمنح الحيوية'],
    ['coco', 'Huile de coco vierge bio', 'زيت جوز الهند البكر العضوي', '', 'le visage, le corps et les cheveux', 'للوجه والجسم والشعر', 'Nourrit et sublime', 'يغذّي ويزيد الجمال'],
    ['karite', 'Huile de beauté au karité', 'زيت الجمال بالشيا', 'Hydratante', 'le visage, le corps et les cheveux', 'للوجه والجسم والشعر', 'Nourrit et protège', 'يغذّي ويحمي'],
    ['jojoba', 'Huile de beauté au jojoba', 'زيت الجمال بالجوجوبا', 'Régénérante', 'le visage, le corps et les cheveux', 'للوجه والجسم والشعر', 'Équilibre et assouplit', 'يوازن ويليّن'],
    ['amande', 'Huile de beauté à l’amande douce', 'زيت الجمال باللوز الحلو', 'Apaisante', 'le visage, le corps et les cheveux', 'للوجه والجسم والشعر', 'Protège et adoucit', 'يحمي وينعّم'],
  ].map(([k, fr, ar, gamme, zone, zoneAr, effet, effetAr]) => real({
    slug: `evoluderm-huile-${k}`, active: ['ricin', 'jojoba'].includes(k) ? 0 : 1, category: 'huiles', featured: k === 'argan' ? 1 : 0, size: '', images: pics(`evoluderm-${k}`),
    name_fr: `${fr} Evoluderm`, name_ar: `${ar} Evoluderm`,
    short_fr: `Une huile Evoluderm${gamme ? ` « ${gamme} »` : ''} pour ${zone}. Fabriquée en France.`, short_ar: `زيت من Evoluderm ${zoneAr}. صُنع في فرنسا.`,
    benefits_fr: `${effet}\nPour ${zone}`, benefits_ar: `${effetAr}\n${zoneAr}`,
    ingredients: '[LISTE DES INGRÉDIENTS À COMPLÉTER : elle figure au dos du flacon]',
    usage_fr: k === 'ricin' ? 'Appliquez une petite quantité sur la zone à soigner.\nMassez doucement.' : 'Versez quelques gouttes dans vos mains.\nMassez doucement jusqu’à absorption.',
    usage_ar: k === 'ricin' ? 'ضع كمية صغيرة على المنطقة المراد العناية بها.\nدلّك بلطف.' : 'ضع بضع قطرات في يديك.\nدلّك بلطف حتى الامتصاص.',
  })),
  real({
    slug: 'parfum-10-ml', category: 'parfums', size: '10 ml', images: pics('parfum-10ml-marbre', 'parfums-sac', 'parfum-10ml-flacon'),
    name_fr: 'Parfum Rahmabio', name_ar: 'عطر Rahmabio',
    short_fr: 'Le parfum Rahmabio dans un petit vaporisateur, à garder toujours sur soi.', short_ar: 'عطر Rahmabio في بخاخ صغير يرافقك أينما كنت.',
    benefits_fr: 'Vaporisateur de 10 ml, facile à glisser dans un sac\nUne touche de parfum à tout moment de la journée', benefits_ar: 'بخاخ 10 مل يسهل وضعه في الحقيبة\nلمسة عطر في أي وقت من اليوم',
    ingredients: '[LISTE DES INGRÉDIENTS À COMPLÉTER : elle ne figure pas sur la photo reçue]',
    usage_fr: 'Vaporisez à distance sur la peau ou les vêtements.\nSur les vêtements, faites d’abord un essai sur une partie cachée.', usage_ar: 'رُشّ العطر من مسافة على البشرة أو الملابس.\nعلى الملابس، جرّبه أولًا على جزء غير ظاهر.',
    caution_fr: `${CAUTION_FR}\nNe vaporisez pas près d’une flamme ni sur une peau irritée.`, caution_ar: `${CAUTION_AR}\nلا ترشّه قرب اللهب ولا على بشرة متهيّجة.`,
  }),
  ...[['elle', 'Pour elle', 'لها', '10 g'], ['lui', 'Pour lui', 'له', '15 g']].map(([k, fr, ar, size]) => real({
    slug: `baume-a-levres-pour-${k}`, category: 'visage', size, images: pics(`baume-a-levres-pour-${k}-pot`, `baume-a-levres-pour-${k}-marbre`, 'baumes-a-levres-duo'),
    name_fr: `Baume à lèvres ${fr.toLowerCase()}`, name_ar: `بلسم الشفاه ${ar}`,
    short_fr: 'Un petit baume fait avec amour, à garder toujours sur soi.', short_ar: 'بلسم صغير صُنع بحب، يرافقك أينما كنت.',
    benefits_fr: 'Laisse les lèvres douces et confortables\nPetit format, facile à emporter', benefits_ar: 'يترك الشفاه ناعمة ومرتاحة\nحجم صغير يسهل حمله',
    ingredients: '[LISTE DES INGRÉDIENTS À COMPLÉTER : elle ne figure pas sur l’étiquette reçue]',
    usage_fr: 'Appliquez une fine couche sur les lèvres.\nRenouvelez dès que vous en avez envie.', usage_ar: 'ضع طبقة رقيقة على الشفاه.\nكرّر كلما رغبت.',
  })),
].map((x, i) => ({ ...x, sort: i }));

// Emplacements TikTok : tant que l'adresse est vide, le site affiche [LIEN VIDÉO n].
exports.VIDEOS = [1, 2, 3, 4, 5].map((n) => ({ url: '', video_id: '', title_fr: '', title_ar: '', sort: n, active: 1 }));

// Réglages par défaut. Une valeur vide s'affiche « à compléter » sur le site.
exports.SETTINGS = {
  // 'whatsapp' : toutes les ventes se concluent sur WhatsApp ; 'site' : commande et paiement sur le site.
  sales_mode: 'whatsapp',
  whatsapp: '22231405124', phone: '+222 31 40 51 24', email: 'rahmabio24@gmail.com',
  address_fr: 'Teyarett, Nouakchott', address_ar: 'تيارت، نواكشوط', hours_fr: '', hours_ar: '',
  tiktok_page: 'https://www.tiktok.com/@rahmabiocosmetique1',
  // fee null = frais non fixés : « à confirmer » côté client, jamais un montant inventé.
  zones: [
    { id: 'nouakchott', fr: 'Nouakchott', ar: 'نواكشوط', fee: null, delay_fr: '', delay_ar: '' },
    { id: 'autres', fr: 'Autres villes de Mauritanie', ar: 'مدن موريتانية أخرى', fee: null, delay_fr: '', delay_ar: '' },
  ],
  free_shipping_from: 0,
  providers: [
    { name: 'Bankily', number: '', active: true },
    { name: 'Masrvi', number: '', active: true },
    { name: 'Sedad', number: '', active: true },
  ],
  announcement_fr: '', announcement_ar: '',
  story_fr: 'Rahmabio est une marque mauritanienne de soins cosmétiques qui valorise des richesses africaines telles que le beurre de karité et le cacao, pour offrir des produits de qualité, accessibles à tous.\nVotre nouvelle marque de cosmétiques inspirés de la nature, dédiée à la beauté, au bien-être et au soin de votre peau.\nLa nature au service de votre beauté\u00a0!\nRévélez votre beauté avec des produits traditionnels tels que le beurre de karité, le beurre de cacao et des huiles végétales, naturellement saines et nourrissantes.',
  story_ar: 'رحمابيو علامة موريتانية للعناية التجميلية، تثمّن ثروات إفريقية مثل زبدة الشيا والكاكاو، لتقدّم منتجات ذات جودة عالية وفي متناول الجميع.\nعلامتكم الجديدة لمستحضرات تجميل مستوحاة من الطبيعة، في خدمة الجمال والراحة والعناية ببشرتكم.\nالطبيعة في خدمة جمالكم!\nأبرزوا جمالكم مع منتجات تقليدية مثل زبدة الشيا وزبدة الكاكاو وزيوت نباتية صحية ومغذية بطبيعتها.',
  returns_days: '',
  legal_name: '', legal_id: '', legal_manager: '', legal_host: '',
};
