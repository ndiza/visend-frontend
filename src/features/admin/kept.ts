import type { OrderItem } from '../orders/api';
import { toDeliver } from '../orders/orderText';

/** Liste envoyée à l'API : une quantité gardée par produit (tout gardé par défaut). */
export const keptList = (items: OrderItem[], kept: Record<string, number>) =>
  items.map((i) => ({ product_id: i.product_id, quantity: kept[i.product_id] ?? toDeliver(i) }));
