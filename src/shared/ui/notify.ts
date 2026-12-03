/** Notifications « c'est enregistré » : messages par route et message précis. */

/**
 * Messages par route. La première règle qui correspond l'emporte. `null` : pas de message
 * (connexion, déconnexion… l'écran change déjà).
 */
const RULES: [method: string, pattern: RegExp, message: string | null][] = [
  ['*', /^\/auth\//, null],
  ['*', /^\/public\//, null],
  // Calculs (aucun enregistrement) et écrans qui affichent déjà leur propre confirmation.
  ['POST', /\/delivery-quote$/, null],
  ['POST', /^\/seller\/orders\/quote$/, null],
  ['*', /^\/(seller\/messages|admin\/conversations)/, null],
  ['*', /^\/admin\/(announcements|training-links|staff)/, null],
  ['POST', /^\/admin\/products$/, 'Produit créé. Ajoutez ses photos et son stock ci-dessous.'],
  ['PATCH', /^\/admin\/products\/[^/]+$/, 'Produit enregistré.'],
  ['POST', /^\/admin\/products\/[^/]+\/media$/, 'Photo ou vidéo ajoutée.'],
  ['PATCH', /^\/admin\/products\/[^/]+\/media\//, 'Ordre des photos mis à jour.'],
  ['DELETE', /^\/admin\/products\/[^/]+\/media\//, 'Photo ou vidéo retirée.'],
  ['POST', /^\/admin\/products\/[^/]+\/stock$/, 'Stock mis à jour.'],
  ['POST', /^\/admin\/categories$/, 'Catégorie ajoutée.'],
  ['PATCH', /^\/admin\/categories\//, 'Catégorie modifiée.'],
  ['DELETE', /^\/admin\/categories\//, 'Catégorie supprimée. Ses produits sont dans « Autres ».'],
  ['*', /^\/admin\/sellers\//, 'Vendeur mis à jour.'],
  ['*', /^\/admin\/orders\//, 'Commande mise à jour.'],
  ['*', /^\/admin\/(commissions|payouts)/, 'Versement enregistré.'],
  ['*', /^\/admin\/(subscriptions|plans)/, 'Abonnement enregistré.'],
  ['*', /^\/admin\/cities/, 'Villes et tarifs enregistrés.'],
  ['*', /^\/admin\/settings/, 'Réglages enregistrés.'],
  ['POST', /^\/seller\/orders$/, 'Commande envoyée à Access Digital Groupe.'],
  ['*', /^\/seller\/orders\//, 'Commande mise à jour.'],
];

export function messageFor(method: string, path: string): string | null {
  const route = path.split('?')[0] ?? path;
  for (const [m, pattern, message] of RULES) {
    if ((m === '*' || m === method) && pattern.test(route)) return message;
  }
  return 'Action enregistrée.';
}

/** Affiche un message précis (remplace le message automatique en cours). */
export function notify(message: string) {
  window.dispatchEvent(new CustomEvent('visend:notify', { detail: { message } }));
}
