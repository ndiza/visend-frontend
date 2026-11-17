import type { OrderItem } from './api';

/** « 1 produit sur 2 livré » quand le client n'a gardé qu'une partie (une mention, pas une étape). */
export function partialMention(items: OrderItem[]): string | null {
  if (items.some((i) => i.quantity_kept === null)) return null;
  const ordered = items.reduce((n, i) => n + i.quantity, 0);
  const kept = items.reduce((n, i) => n + (i.quantity_kept ?? 0), 0);
  if (kept >= ordered || kept === 0) return null;
  return `${kept} produit${kept > 1 ? 's' : ''} sur ${ordered} livré${kept > 1 ? 's' : ''}`;
}

export function itemsSummary(items: OrderItem[]): string {
  return items.map((i) => `${i.quantity} × ${i.product_name}`).join(', ');
}
