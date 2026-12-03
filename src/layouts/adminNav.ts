/** Gestion : colonne de gauche sur ordinateur, section « Gestion » de l'accueil sur téléphone. */
export const MANAGE = [
  {
    to: '/admin/messages',
    label: 'Messages',
    d: 'M4 5h16v11H9l-5 4V5Z',
  },
  {
    to: '/admin/communiques',
    label: 'Communiqués',
    d: 'M3 10v4h3l6 4V6L6 10H3Zm13-2a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13',
  },
  {
    to: '/admin/stock-categories',
    label: 'Stock par catégorie',
    d: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  },
  {
    to: '/admin/produits',
    label: 'Produits et stock',
    d: 'M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9',
  },
  {
    to: '/admin/abonnements',
    label: 'Abonnements',
    d: 'm12 4 2.4 5 5.6.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.6-.8z',
  },
  {
    to: '/admin/litiges',
    label: 'Litiges',
    d: 'M12 3 2.5 20h19L12 3Zm0 6v5m0 3v.5',
  },
  {
    to: '/admin/villes',
    label: 'Zones de livraison',
    d: 'M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10ZM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  },
  {
    to: '/admin/formations',
    label: 'Formations',
    d: 'M2 9.5 12 5l10 4.5L12 14 2 9.5Zm4 2v4.5c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5M22 9.5v5',
  },
  {
    to: '/admin/employes',
    label: 'Employés',
    d: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M17 8v6M14 11h6',
  },
  {
    to: '/admin/journal',
    label: 'Journal',
    d: 'M6 4h10l3 3v13H6zM9 10h7M9 14h7M9 18h4',
  },
  {
    to: '/admin/reglages',
    label: 'Réglages',
    d: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2.1 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.6a7 7 0 0 0 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z',
  },
] as const;
