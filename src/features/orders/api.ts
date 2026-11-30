/** Commandes vendeur. Tous les montants viennent de l'API (aucun calcul d'argent à l'écran). */
import { apiFetch } from '../../shared/api/client';

/** Quartier de Dakar (zone 1 à 5) ou ville hors de Dakar (zone 0), avec le tarif de sa zone. */
export interface DeliveryCity {
  id: number;
  name: string;
  is_dakar: boolean;
  zone: number;
  /** Payé par le client en plus des produits (DEC-134, DEC-135). */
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
    /** Vrai une fois la livraison saisie : seuls les exemplaires gardés comptent. */
    counts_kept_only?: boolean;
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
  body: {
    items: LineRequest[];
    customer: CustomerInput;
    delivery_city_id: number;
    client_confirmed: true;
  },
  idempotencyKey: string,
) =>
  apiFetch<CreatedOrder>('/seller/orders', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Idempotency-Key': idempotencyKey },
  });

export interface OrderItem {
  product_id: string;
  product_name: string;
  quantity: number;
  quantity_kept: number | null;
  quantity_missing: number;
  /** DEC-126 : exemplaires rendus par le client après paiement. */
  quantity_returned?: number;
  unit_price_xof: number;
  unit_commission_xof: number;
}

export interface SellerOrder {
  id: string;
  code: string;
  status: string;
  status_label: string;
  is_partially_delivered: boolean;
  can_cancel: boolean;
  missing_choice_expected: boolean;
  customer: {
    name: string;
    phone: string;
    phone_2: string;
    address: string;
    landmark: string;
    comment: string;
    preferred_delivery_slot: string;
  };
  delivery: { city: string; is_dakar: boolean; transport_fee_xof: number };
  items: OrderItem[];
  totals: CreatedOrder['totals'];
  created_at: string;
  client_confirmed_at: string | null;
}

export interface SellerOrderDetail extends SellerOrder {
  history: { from: string; to: string; label: string; at: string }[];
  commission: {
    amount_xof: number;
    deducted_xof: number;
    net_xof: number;
    due_at: string;
    status: string;
    status_label: string;
  } | null;
}

export interface OrdersPage {
  count: number;
  next: string | null;
  results: SellerOrder[];
}

export function fetchOrders(params: { status?: string; search?: string; page?: number }) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.search) query.set('search', params.search);
  if (params.page && params.page > 1) query.set('page', String(params.page));
  const qs = query.toString();
  return apiFetch<OrdersPage>(`/seller/orders${qs ? `?${qs}` : ''}`);
}

export const fetchOrder = (id: string) => apiFetch<SellerOrderDetail>(`/seller/orders/${id}`);

export const cancelOrder = (id: string) =>
  apiFetch<SellerOrderDetail>(`/seller/orders/${id}/cancel`, { method: 'POST' });

/** Produit manquant : envoyer le reste, ou annuler toute la commande. */
export const chooseAfterMissing = (id: string, choice: 'send_rest' | 'cancel') =>
  apiFetch<SellerOrderDetail>(`/seller/orders/${id}/missing-choice`, {
    method: 'POST',
    body: JSON.stringify({ choice }),
  });
