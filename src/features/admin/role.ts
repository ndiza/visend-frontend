import { createContext, useContext } from 'react';

/**
 * DEC-153 : rôle de la personne connectée dans l'espace admin. Un employé fait les tâches du
 * quotidien, sans chiffre financier ni action sur l'argent. Confort d'affichage seulement :
 * le serveur refuse de toute façon ce qui est réservé à l'admin.
 */
export const TeamRoleContext = createContext<'admin' | 'staff'>('admin');

export const useIsStaff = () => useContext(TeamRoleContext) === 'staff';

/** Écrans ouverts aux employés (préfixes de chemin). */
export const STAFF_PATHS = [
  '/admin/commandes',
  '/admin/livraisons',
  '/admin/produits',
  '/admin/stock-categories',
  '/admin/messages',
  '/admin/litiges',
];

export function staffCanOpen(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '');
  return path === '/admin' || STAFF_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}
