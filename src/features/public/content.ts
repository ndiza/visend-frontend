/**
 * Textes des pages publiques, repris des images fournies par le fondateur (DEC-143) :
 * phrases courtes, une idée par carte. Règles d'argent : seuils de commission par niveau
 * (DEC-136), avantages par niveau (DEC-140), rappel et coupure à 5 jours (DEC-145), tarifs de
 * livraison (DEC-134, DEC-135), versement en 24 h (DEC-174), aucun frais par commande
 * (DEC-139). Les prix des abonnements viennent de l'API, jamais du code.
 */
import type { IconName } from './icons';
import type { Motion } from './Stickers';

export const NAV = [
  { to: '/comment-ca-marche', label: 'Comment ça marche ?' },
  { to: '/tarifs', label: 'Tarifs' },
  { to: '/a-propos', label: 'À propos' },
  { to: '/contact', label: 'Contact' },
] as const;

export const LEGAL_NAV = [
  { to: '/conditions', label: 'Conditions d’utilisation' },
  { to: '/mentions-legales', label: 'Mentions légales' },
  { to: '/confidentialite', label: 'Confidentialité' },
] as const;

/** Colonne « Questions fréquentes » du pied de page. */
export const FOOTER_FAQ = [
  { to: '/comment-ca-marche', label: 'Comment ça marche ?' },
  { to: '/tarifs', label: 'Nos abonnements' },
  { to: '/tarifs#livraison', label: 'Tarifs de livraison' },
  { to: '/a-propos', label: 'À propos d’ADG' },
  { to: '/contact', label: 'Contact' },
] as const;

/** Comptes du groupe sur les réseaux (« Suivez-nous »). Les autres réseaux s'ajoutent ici. */
export const SOCIAL_LINKS = [
  { network: 'tiktok', label: 'TikTok', href: 'https://vt.tiktok.com/ZSsmhspd7/' },
] as const;

export const TAGLINE = 'L’écosystème des e-commerçants en Afrique.';

type Item = { icon: IconName; title: string; text?: string; motion?: Motion };

/** Les 4 piliers du groupe (bande défilante de l'accueil, page À propos). */
export const PILLARS: Item[] = [
  {
    icon: 'cap',
    title: 'Formation',
    text: 'Marketing digital, acquisition clients, closing.',
    motion: 'bounce',
  },
  {
    icon: 'box',
    title: 'Produits gagnants',
    text: 'Un catalogue prêt à vendre.',
    motion: 'wiggle',
  },
  { icon: 'truck', title: 'Logistique & Livraison', text: 'Partout au Sénégal.', motion: 'drive' },
  { icon: 'chart', title: 'Investissement', text: 'Dans les projets du groupe.', motion: 'pulse' },
];

/** Bande défilante de l'accueil. */
export const ARGUMENTS: Item[] = [
  ...PILLARS,
  { icon: 'wallet', title: 'Wave · Orange Money' },
  {
    icon: 'tag',
    title: '0 F de frais par commande',
    // Relecture : « 0 F » n'apparaît jamais seul (même règle que FactsBand, DEC-139/DEC-160).
    text: 'hors abonnement mensuel',
  },
];

export const HERO_POINTS = [
  'Avec ou sans stock',
  'Livraison partout au Sénégal',
  'Paiement sécurisé',
];

/** « Vous vendez. Nous faisons le reste. » */
export const ROLES = {
  seller: [
    'Choisissez vos produits',
    'Parlez-en sur vos réseaux',
    'Apportez le client et validez la commande',
  ],
  visend: [
    'Stocke et prépare les commandes',
    'Livre vos clients partout au Sénégal',
    'Gère vos retours si nécessaire',
    'Vous verse votre commission',
  ],
};

/** Les deux façons de travailler avec le groupe (« Comment ça marche ? »). */
export const TRACKS: {
  id: string;
  icon: IconName;
  title: string;
  text: string;
  badge?: string;
  steps: Item[];
}[] = [
  {
    id: 'sans-stock',
    icon: 'cart',
    title: 'Je vends sans stock',
    text: 'Je vends les produits d’ADG sans les acheter.',
    steps: [
      {
        icon: 'box',
        title: 'Choisissez un produit',
        text: 'Dans notre catalogue.',
        motion: 'wiggle',
      },
      {
        icon: 'cart',
        title: 'Transmettez la commande',
        text: 'Sur la plateforme, après la vente.',
        motion: 'bounce',
      },
      {
        icon: 'truck',
        title: 'Nous livrons le client',
        text: 'Partout au Sénégal.',
        motion: 'drive',
      },
    ],
  },
  {
    id: 'mon-stock',
    icon: 'layers',
    title: 'J’ai déjà mon stock',
    text: 'Je confie la logistique de mes produits à ADG.',
    badge: 'Dès le Niveau 3',
    steps: [
      {
        icon: 'warehouse',
        title: 'Déposez votre stock',
        text: 'Nous le réceptionnons et le stockons.',
        motion: 'float',
      },
      {
        icon: 'receipt',
        title: 'Recevez vos commandes',
        text: 'Suivez-les sur la plateforme.',
        motion: 'bounce',
      },
      {
        icon: 'truck',
        title: 'Nous préparons et livrons',
        text: 'Jusqu’au client final.',
        motion: 'drive',
      },
    ],
  },
];

export const TRACK_PERKS: Item[] = [
  { icon: 'zap', title: 'Simple et rapide', motion: 'pulse' },
  { icon: 'shield', title: 'Stock sécurisé', motion: 'bounce' },
  { icon: 'truck', title: 'Livraison partout au Sénégal', motion: 'drive' },
  { icon: 'chart', title: 'Plus de ventes, moins de gestion', motion: 'float' },
];

/**
 * Détail de chaque niveau (DEC-136, DEC-140). « {min} » est remplacé par le seuil de commission
 * envoyé par le serveur ; le filtrage réel du catalogue est fait par le serveur.
 */
export const PLAN_DETAILS: Record<
  number,
  {
    icon: IconName;
    highlight: string;
    intro: string;
    perks: string[];
    badge?: 'popular' | 'crown';
  }
> = {
  1: {
    icon: 'box',
    // DEC-186 : pas de promesse de commission minimale au Niveau 1.
    highlight: 'Des produits prêts à vendre, stockés et livrés par ADG.',
    intro: '',
    perks: [
      'Formation complète : marketing digital, acquisition clients, closing',
      'Accès au catalogue ADG',
      'Support et accompagnement de base',
    ],
  },
  2: {
    icon: 'layers',
    highlight: 'Produits avec une commission minimale de {min} par vente.',
    intro: 'Tous les avantages du Niveau 1, plus :',
    perks: [
      'Automatisation de votre activité',
      'Création et configuration de votre boutique en ligne',
      'Ressources avancées : méthodes, modèles, guides',
    ],
  },
  3: {
    icon: 'warehouse',
    highlight: 'Produits avec une commission minimale de {min} par vente.',
    intro: 'Tous les avantages des Niveaux 1 et 2, plus :',
    perks: [
      'Stockez vos propres produits chez ADG',
      'Réception, stockage, préparation et livraison',
      'Suivi de vos stocks depuis votre espace',
    ],
    badge: 'popular',
  },
  4: {
    icon: 'handshake',
    highlight: 'Partenariat et investissement sur les projets d’ADG.',
    intro: 'Tous les avantages des Niveaux 1, 2 et 3, plus :',
    perks: [
      'Opportunités d’investissement d’ADG',
      'Participation aux nouveaux projets du groupe',
      'Accompagnement VIP et suivi personnalisé',
    ],
    badge: 'crown',
  },
};

export const PLAN_STRIP: Item[] = [
  { icon: 'cap', title: 'Formations incluses', motion: 'bounce' },
  { icon: 'box', title: 'Produits rentables', motion: 'wiggle' },
  { icon: 'warehouse', title: 'Stockage & logistique', motion: 'float' },
  { icon: 'chart', title: 'Opportunités d’investissement', motion: 'pulse' },
];

/** « Comment fonctionnent les niveaux ? » */
export const LEVEL_RULES: Item[] = [
  {
    icon: 'coins',
    title: 'Le niveau fixe la commission minimale',
    text: 'Plus votre niveau est élevé, plus vous gagnez par vente.',
    motion: 'bounce',
  },
  {
    icon: 'layers',
    title: 'Les niveaux s’additionnent',
    text: 'Au Niveau 3, vous gardez tous les avantages des Niveaux 1 et 2.',
    motion: 'float',
  },
];

/** « Inclus dans tous les niveaux » */
export const INCLUDED: Item[] = [
  { icon: 'video', title: 'Fiches et vidéos prêtes à publier', motion: 'pulse' },
  { icon: 'chart', title: 'Suivi de vos ventes et de vos gains', motion: 'float' },
  { icon: 'truck', title: 'Stockage, préparation et livraison', motion: 'drive' },
  { icon: 'wallet', title: 'Commission par Wave ou Orange Money, sans minimum', motion: 'bounce' },
  { icon: 'cap', title: 'Formation à la vente en ligne', motion: 'wiggle' },
  { icon: 'headset', title: 'Accompagnement et support', motion: 'bounce' },
];

export const ENGAGEMENT =
  'vous fournir les produits, les outils et le soutien nécessaires pour réussir votre business en ligne.';

/** Tarifs de livraison payés par le client final (DEC-134, DEC-135). */
export const DELIVERY_ZONES = [
  {
    zone: 1,
    price: 1_500,
    places: 'Plateau, Médina, Colobane, Fass, Gueule Tapée, Grand Dakar, Amitié, Point E, Fann',
  },
  {
    zone: 2,
    price: 2_000,
    places:
      'Grand-Yoff, Patte d’Oie, Cité Mixta, Arafat, Scat Urbam, Nord-Foire, Ouest-Foire, Yoff, Cambérène',
  },
  {
    zone: 3,
    price: 2_000,
    places:
      'Parcelles Assainies (unités 1 à 26), Yarakh, Hann, Hann Maristes, Pikine, Guédiawaye, Thiaroye',
  },
  {
    zone: 4,
    price: 2_000,
    places: 'Mermoz, Sacré-Cœur, Ouakam, Mamelles, Ngor, Almadies, Virage, Cité Keur Gorgui',
  },
  {
    zone: 5,
    price: 2_500,
    places: 'Rufisque, Mbao, Keur Massar, Diamniadio, Bargny et la périphérie de Dakar',
  },
];

export const OUTSIDE_DAKAR_PRICE = 2_500;

export const DELIVERY_PERKS: Item[] = [
  { icon: 'truck', title: 'Livraison rapide', motion: 'drive' },
  { icon: 'shield', title: 'Suivi de commande', motion: 'bounce' },
  { icon: 'map', title: 'Partout au Sénégal', motion: 'float' },
];

export const FAQ = [
  {
    q: 'Qui peut devenir vendeur ?',
    a: 'Les particuliers comme les entreprises. Votre compte est actif tout de suite ; vous ajoutez ensuite un compte Wave ou Orange Money à votre nom pour être payé.',
  },
  {
    q: 'Quels produits puis-je vendre ?',
    a: 'Ceux de votre niveau et des niveaux inférieurs. Plus le niveau est élevé, plus la commission par vente est grande.',
  },
  {
    q: 'Comment le client paie-t-il ?',
    a: 'À la livraison : le prix des produits plus les frais de livraison. Votre commission n’est jamais touchée.',
  },
  {
    q: 'Comment est versée ma commission ?',
    a: 'Par Wave ou Orange Money, dans les 24 h après l’encaissement. Sans montant minimum.',
  },
  {
    q: 'Et si j’oublie de renouveler mon abonnement ?',
    a: 'Nous vous prévenons 5 jours avant l’échéance. Vous avez ensuite 5 jours pour payer ; sans paiement, votre accès est coupé. Les commandes en cours vont à leur terme.',
  },
];

export const PRICING_FAQ = [
  {
    q: 'Y a-t-il des frais par commande ?',
    a: 'Non : 0 F, hors abonnement mensuel.',
  },
  {
    q: 'Qui paie le retour si le client refuse ?',
    a: 'Access Digital Groupe, sans frais pour vous. Si le colis est finalement livré, votre commission est versée normalement.',
  },
  {
    q: 'Comment se paie l’abonnement ?',
    a: 'Chaque mois, en ligne, par Wave, Orange Money ou carte, depuis votre espace.',
  },
  {
    q: 'Puis-je changer de niveau ?',
    a: 'Oui, à tout moment. Monter prend effet tout de suite : vous ne payez que la différence pour le temps restant jusqu’à votre prochaine échéance. Descendre démarre à la fin de votre période déjà payée : votre niveau actuel reste actif jusque-là, sans perdre un seul jour.',
  },
];

export const SPECIAL_CASES = [
  {
    q: 'Le client ne garde qu’une partie de la commande',
    a: 'Il paie seulement ce qu’il garde, et votre commission est calculée sur ces produits. Hors de Dakar, la livraison reste due en entier.',
  },
  {
    q: 'Le client refuse tout le colis',
    a: 'Access Digital Groupe prend en charge le retour, dans Dakar comme ailleurs, sans frais pour vous. Si le colis est finalement livré, vous touchez votre commission normalement.',
  },
  {
    q: 'Un produit manque avant l’envoi',
    a: 'Nous vous prévenons. Vous décidez avec votre client : envoyer le reste ou annuler.',
  },
  {
    q: 'Je veux annuler une commande',
    a: 'Vous l’annulez vous-même tant qu’elle n’est pas en préparation. Ensuite, contactez-nous.',
  },
];

/**
 * Section « Ils vendent avec nous » de l'accueil. À remplir uniquement avec du vrai : vrais
 * vendeurs (avec leur accord), vrai nombre, vraies photos. Rien n'est inventé ici.
 * - `sellers` : nombre de vendeurs actifs, ou `null` pour ne pas l'afficher.
 * - `testimonials` : citations de vendeurs, telles qu'ils les ont dites.
 * - `photos` : fichiers placés dans `public/confiance/` (équipe, entrepôt), avec un texte
 *   qui décrit la photo pour les lecteurs d'écran.
 * Tant que les trois sont vides, la section n'apparaît pas sur le site. En développement
 * (`npm run dev`), des cadres « À remplir » montrent où chaque élément ira.
 */
export const TRUST: {
  sellers: number | null;
  testimonials: { quote: string; name: string; city: string }[];
  photos: { src: string; alt: string }[];
} = {
  sellers: null,
  testimonials: [],
  photos: [],
};
