import { createContext, useContext } from 'react';

import type { Me } from '../auth/api';
import type { Access } from './api';

export interface SellerSession {
  me: Me;
  access: Access;
  /** Met à jour le vendeur connecté après un changement (compte de versement…). */
  updateMe?: (me: Me) => void;
  /** Relit le niveau et l'abonnement (après un paiement en ligne, DEC-133). */
  refreshAccess?: () => Promise<void>;
}

export const SellerContext = createContext<SellerSession | null>(null);

/** Vendeur connecté et son accès (niveau, abonnement), chargés par l'espace vendeur. */
export function useSeller(): SellerSession {
  const session = useContext(SellerContext);
  if (!session) throw new Error('useSeller doit être utilisé dans SellerLayout');
  return session;
}
