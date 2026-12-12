/** Page publique (SC-01) : sans connexion. Jamais de stock ni de prix de vente (DEC-81). */
import { apiFetch } from '../../shared/api/client';

export interface PublicHome {
  /** `min_commission_xof` : seuil affiché au public (DEC-136), null au niveau 4. */
  plans: { level: number; price_xof: number; min_commission_xof?: number | null }[];
  // DEC-164 : aucune donnée produit sur la page publique. Le champ `products` n'existe plus.
}

export const fetchPublicHome = () => apiFetch<PublicHome>('/public/home');
