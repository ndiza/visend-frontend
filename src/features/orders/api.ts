/** Commandes vendeur. Tous les montants viennent de l'API (aucun calcul d'argent à l'écran). */
import { apiFetch } from '../../shared/api/client';

export interface DeliveryCity {
  id: number;
  name: string;
  is_dakar: boolean;
  transport_fee_xof: number;
}

export interface LineRequest {
  product_id: string;
  quantity: number;
}

export interface QuoteLine {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price_xof: number;
  unit_commission_xof: number;
  stock_available: number;
  price_xof: number;
  commission_xof: number;
}

export interface Quote {
  lines: QuoteLine[];
  city: { id: number; name: string; is_dakar: boolean } | null;
  products_xof: number;
  transport_xof: number | null;
  to_announce_xof: number;
  expected_commission_xof: number;
  shortages: Record<string, { requested: number; available: number }>;
}

export interface CustomerInput {
  name: string;
  phone: string;
  address: string;
  landmark: string;
  phone_2: string;
  comment: string;
  preferred_delivery_slot: string;
}

export interface CreatedOrder {
  id: string;
  status: string;
  status_label: string;
  totals: {
    products_xof: number;
    transport_xof: number;
    to_announce_xof: number;
    expected_commission_xof: number;
  };
  delivery: { city: string; is_dakar: boolean; transport_fee_xof: number };
  customer: { name: string; phone: string };
}

export const fetchCities = () => apiFetch<DeliveryCity[]>('/seller/delivery-cities');

export const fetchQuote = (items: LineRequest[], deliveryCityId: number | null) =>
  apiFetch<Quote>('/seller/orders/quote', {
    method: 'POST',
    body: JSON.stringify({ items, delivery_city_id: deliveryCityId }),
  });

/** La clé d'idempotence évite une commande en double si le réseau coupe pendant l'envoi. */
export const createOrder = (
  body: { items: LineRequest[]; customer: CustomerInput; delivery_city_id: number },
  idempotencyKey: string,
) =>
  apiFetch<CreatedOrder>('/seller/orders', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Idempotency-Key': idempotencyKey },
  });
