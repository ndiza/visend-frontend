/**
 * Textes des pages publiques. Chaque phrase s'appuie sur une règle déjà validée par le
 * fondateur (accroche et 3 étapes DEC-79, paiement DEC-50/53, versement DEC-63, niveaux
 * DEC-21, abonnement DEC-70/71, vérification DEC-75). Aucun chiffre ni témoignage inventé.
 * Formulations : PROPOSITION — NON VALIDÉE, à relire par le fondateur.
 */

export const NAV = [
  { to: '/comment-ca-marche', label: 'Comment ça marche' },
  { to: '/tarifs', label: 'Tarifs' },
  { to: '/a-propos', label: 'À propos' },
  { to: '/contact', label: 'Contact' },
] as const;

export const LEGAL_NAV = [
  { to: '/conditions', label: 'Conditions d’utilisation' },
  { to: '/mentions-legales', label: 'Mentions légales' },
  { to: '/confidentialite', label: 'Confidentialité' },
] as const;

export const STEPS = [
  {
    title: 'Choisissez un produit',
    text: 'Photos et vidéos prêtes à publier sur vos réseaux.',
  },
  {
    title: 'Transmettez la commande',
    text: 'Appelez le client, puis saisissez sa commande.',
  },
  {
    title: 'Touchez votre commission',
    text: 'Nous livrons et encaissons. Vous êtes payé par Wave ou Orange Money.',
  },
];

export const ARGUMENTS = [
  {
    icon: 'box',
    title: 'Zéro stock',
    text: 'Les produits sont dans notre dépôt. Vous n’achetez rien à l’avance.',
  },
  {
    icon: 'truck',
    title: 'Livraison partout au Sénégal',
    text: 'Nous préparons, livrons et encaissons pour vous.',
  },
  {
    icon: 'clock',
    title: 'Commission en 24 h ouvrées',
    text: 'Après la livraison payée, du lundi au vendredi.',
  },
  {
    icon: 'tag',
    title: 'Aucun frais par commande',
    text: 'Votre abonnement mensuel donne accès au catalogue de votre niveau.',
  },
] as const;

/** Partage des rôles : ce que fait le vendeur, ce que fait Access Digital Groupe. */
export const ROLES = {
  seller: [
    'Choisir les produits',
    'Les publier sur vos réseaux',
    'Appeler le client et saisir la commande',
  ],
  visend: [
    'Stocker et préparer le colis',
    'Livrer et encaisser',
    'Gérer les retours',
    'Vous verser votre commission',
  ],
};

export const FAQ = [
  {
    q: 'Qui peut devenir vendeur ?',
    a: 'Les particuliers comme les entreprises. Vous créez votre compte avec votre nom, votre e-mail, votre téléphone et un mot de passe : il est actif tout de suite. Ensuite, vous ajoutez dans votre espace un compte Wave ou Orange Money à votre nom, pour recevoir vos commissions.',
  },
  {
    q: 'Quels produits puis-je vendre ?',
    a: 'Chaque niveau donne accès aux produits dont la commission va jusqu’au prix du niveau, et à tous ceux des niveaux inférieurs.',
  },
  {
    q: 'Comment le client paie-t-il ?',
    a: 'À la livraison. Vous ne touchez jamais l’argent du client : nous l’encaissons et vous versons votre commission.',
  },
  {
    q: 'Comment est versée ma commission ?',
    a: 'Par Wave ou Orange Money, sur le compte à votre nom, dans les 24 h ouvrées (du lundi au vendredi) après la livraison payée. Il n’y a pas de montant minimum.',
  },
  {
    q: 'Et si j’oublie de renouveler mon abonnement ?',
    a: 'Nous vous prévenons 3 jours avant l’échéance et le jour même. Après l’échéance, vous avez encore 3 jours pour commander. Ensuite, vous voyez toujours le catalogue, mais vous devez renouveler pour commander. Vos commandes en cours vont à leur terme et leurs commissions sont versées.',
  },
];

export const PRICING_FAQ = [
  {
    q: 'Y a-t-il des frais par commande ?',
    a: 'Non. Vous payez votre abonnement mensuel, et aucun frais n’est prélevé sur vos commandes.',
  },
  {
    q: 'Puis-je changer de niveau ?',
    a: 'Oui. Depuis votre espace, le bouton « Monter de niveau » nous écrit sur WhatsApp avec votre demande. Le catalogue du nouveau niveau s’ouvre dès que le paiement est confirmé.',
  },
  {
    q: 'Comment se paie l’abonnement ?',
    a: 'Chaque mois. Pour l’instant, le renouvellement se fait avec notre équipe, sur WhatsApp : le bouton « Renouveler » de votre espace nous envoie votre demande. Nous vous prévenons 3 jours avant l’échéance et le jour même.',
  },
  {
    q: 'Que se passe-t-il si je ne renouvelle pas ?',
    a: 'Vous avez 3 jours après l’échéance pour continuer à commander. Ensuite, le catalogue reste visible mais les nouvelles commandes sont bloquées. Vos commandes en cours vont à leur terme et leurs commissions sont versées.',
  },
];

/** Parcours détaillé d'une vente, dans l'ordre des étapes vues par le vendeur (DEC-64). */
export const JOURNEY = [
  {
    title: 'Inscrivez-vous',
    text: 'Votre nom, votre e-mail, votre téléphone et un mot de passe : votre compte est actif tout de suite. Vous confirmez votre e-mail grâce au lien reçu, puis vous ajoutez votre compte Wave ou Orange Money pour être payé.',
  },
  {
    title: 'Choisissez votre niveau',
    text: 'Votre abonnement ouvre le catalogue de votre niveau et de tous les niveaux inférieurs.',
  },
  {
    title: 'Faites la promotion',
    text: 'Chaque fiche produit contient le prix de vente, votre commission, des photos et des vidéos prêtes à publier.',
  },
  {
    title: 'Appelez le client et saisissez la commande',
    text: 'Nom, téléphone, ville, quartier et point de repère. Avant de valider, vous voyez le total exact à annoncer au client.',
  },
  {
    title: 'Nous préparons et livrons',
    text: 'Le stock est réservé dès la commande. Le colis part avec une étiquette Access Digital Groupe. Vous suivez chaque étape depuis votre téléphone.',
  },
  {
    title: 'Le client paie à la réception',
    text: 'Il ne paie que les produits qu’il garde.',
  },
  {
    title: 'Vous touchez votre commission',
    text: 'Par exemplaire gardé et payé, sur votre compte Wave ou Orange Money, dans les 24 h ouvrées.',
  },
];

export const DELIVERY_ZONES = [
  {
    title: 'Dans Dakar',
    points: [
      'Livraison gratuite pour le client',
      'Le client paie les produits en espèces au livreur',
      'Votre commission est versée dans les 24 h ouvrées après la remise des espèces à Access Digital Groupe',
    ],
  },
  {
    title: 'Hors de Dakar',
    points: [
      'Le transport est payé par le client, selon le tarif de sa ville',
      'Le client voit le colis, garde ce qu’il veut et paie par Wave ou Orange Money directement à Access Digital Groupe',
      'Votre commission est versée dans les 24 h ouvrées après la réception du paiement',
    ],
  },
];

export const SPECIAL_CASES = [
  {
    q: 'Le client ne garde qu’une partie de la commande',
    a: 'Il paie seulement ce qu’il garde. Votre commission est calculée sur les produits gardés. Hors de Dakar, le transport reste dû en entier.',
  },
  {
    q: 'Le client refuse tout le colis hors de Dakar',
    a: 'Pendant vos 3 premiers mois, Access Digital Groupe paie l’aller-retour. Ensuite, ce montant (2 fois le tarif de la ville) est déduit de vos prochaines commissions, et vous le voyez clairement dans votre espace.',
  },
  {
    q: 'Un produit manque avant l’envoi',
    a: 'Nous vous prévenons. Vous décidez avec votre client : envoyer le reste ou annuler la commande.',
  },
  {
    q: 'Je veux annuler une commande',
    a: 'Vous pouvez l’annuler vous-même tant qu’elle n’est pas en préparation. Ensuite, contactez-nous.',
  },
];
