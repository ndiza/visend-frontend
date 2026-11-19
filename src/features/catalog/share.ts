import { formatXof } from '../../shared/lib/money';
import { whatsappUrl } from '../../shared/lib/support';
import type { Product } from './api';

/** Nombre maximal de photos jointes au partage (au-delà, le partage devient lent sur mobile). */
const MAX_IMAGES = 4;

/**
 * Texte envoyé au client du vendeur : nom, prix de vente, description, puis un lien vers le
 * WhatsApp du vendeur pour commander (DEC-116). Jamais la commission ni le stock, qui ne
 * regardent que le vendeur.
 */
export function shareText(product: Product, sellerPhone?: string): string {
  const order = sellerPhone
    ? whatsappUrl(sellerPhone, `Bonjour, je veux commander : ${product.name}`)
    : null;
  return [
    product.name,
    `Prix : ${formatXof(product.price_xof)}`,
    product.description.trim(),
    'Paiement à la livraison.',
    order && `Pour commander, écrivez-moi : ${order}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function imageFiles(product: Product): Promise<File[]> {
  const images = product.media.filter((m) => m.kind === 'image').slice(0, MAX_IMAGES);
  const files = await Promise.all(
    images.map(async (media, i) => {
      const response = await fetch(media.download_url, { credentials: 'same-origin' });
      if (!response.ok) throw new Error('image');
      const blob = await response.blob();
      const extension = blob.type.split('/')[1] ?? 'jpg';
      return new File([blob], `${product.name}-${i + 1}.${extension}`, { type: blob.type });
    }),
  );
  return files;
}

/**
 * Partage d'un produit, comme sur les applications de revente : le menu de partage du
 * téléphone avec les photos et le texte (WhatsApp, Instagram…). Si le navigateur ne sait pas
 * partager de fichiers, WhatsApp s'ouvre avec le texte seul.
 * Renvoie « partagé », « annulé » ou « texte » (repli WhatsApp).
 */
export async function shareProduct(
  product: Product,
  sellerPhone?: string,
): Promise<'shared' | 'cancelled' | 'text'> {
  const text = shareText(product, sellerPhone);
  if (typeof navigator.share === 'function') {
    try {
      const files = await imageFiles(product).catch(() => []);
      const withFiles = files.length > 0 && navigator.canShare?.({ files });
      await navigator.share(
        withFiles ? { files, text, title: product.name } : { text, title: product.name },
      );
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  return 'text';
}
