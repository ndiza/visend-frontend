/** Gestion : colonne de gauche sur ordinateur, section « Gestion » de l'accueil sur téléphone. */
export const MANAGE = [
  { to: '/admin/produits', label: 'Produits et stock' },
  { to: '/admin/abonnements', label: 'Abonnements' },
  { to: '/admin/villes', label: 'Villes et transport' },
  { to: '/admin/journal', label: 'Journal' },
  { to: '/admin/reglages', label: 'Réglages' },
] as const;
