/** Page publique (SC-01) : sans connexion. Jamais de stock ni de prix de vente (DEC-81). */
import { apiFetch } from '../../shared/api/client';

export interface PublicHome {
  plans: { level: number; price_xof: number }[];
  products: {
    id: string;
    name: string;
    commission_xof: number;
    required_level: number;
    image_url: string | null;
  }[];
}

export const fetchPublicHome = () => apiFetch<PublicHome>('/public/home');
