/** Catalogue vendeur : l'API ne renvoie que les produits du niveau du vendeur (DEC-21, DEC-23). */
import { apiFetch } from '../../shared/api/client';

export interface ProductMedia {
  id: string;
  kind: 'image' | 'video';
  download_url: string;
  /** Vignette légère (image seulement), pour les listes. Absente sur les serveurs plus anciens. */
  thumbnail_url?: string | null;
  /** Taille du fichier, affichée avant un téléchargement ; null si inconnue. */
  size_bytes: number | null;
}

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  name: string;
  /** null : rangé dans « Autres ». */
  category?: Category | null;
  description: string;
  price_xof: number;
  commission_xof: number;
  stock_available: number;
  is_available: boolean;
  media: ProductMedia[];
}

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export function fetchProducts(params: {
  search?: string;
  available?: boolean;
  page?: number;
  /** Identifiant de catégorie, ou « none » pour « Autres ». */
  category?: string | undefined;
}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.available) query.set('available', 'true');
  if (params.category) query.set('category', params.category);
  if (params.page && params.page > 1) query.set('page', String(params.page));
  const qs = query.toString();
  return apiFetch<Page<Product>>(`/seller/products${qs ? `?${qs}` : ''}`);
}

/**
 * Première image du produit, pour la vignette des listes : la vignette légère si le serveur
 * la fournit, sinon l'image d'origine. Le lien passe par l'API (accès contrôlé).
 */
export function coverUrl(product: Product): string | null {
  const image = product.media.find((m) => m.kind === 'image');
  return image ? (image.thumbnail_url ?? image.download_url) : null;
}

/** 404 si le produit n'est pas visible pour ce vendeur (autre niveau) : même réponse qu'inexistant. */
export const fetchProduct = (id: string) => apiFetch<Product>(`/seller/products/${id}`);

/** Rayon de l'accueil vendeur : une catégorie (ou « Autres ») et ses premiers produits. */
export interface CatalogSection {
  category: Category | null;
  count: number;
  products: Product[];
}

/** Produits du niveau du vendeur rangés par catégorie (filtrés par le serveur, DEC-21). */
export const fetchCatalogSections = () => apiFetch<CatalogSection[]>('/seller/catalog/sections');

/** Nom affiché d'un rayon. */
export const sectionName = (category: Category | null | undefined) => category?.name ?? 'Autres';
