/** Espace admin. Montants, étapes possibles et contrôles viennent tous de l'API. */
import { apiFetch } from '../../shared/api/client';
import type { SellerStatus } from '../auth/api';
import type { SellerOrderDetail } from '../orders/api';

export interface Page<T> {
  count: number;
  next: string | null;
  results: T[];
}

const qs = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
};

// --- Journal (DEC-97)

export interface JournalEntry {
  action: string;
  label: string;
  actor: string;
  at: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

// --- Vendeurs (A2)

export interface AdminSeller {
  id: string;
  full_name: string;
  phone: string;
  legal_status: 'individual' | 'company';
  status: SellerStatus;
  review_note: string;
  phone_verified: boolean;
  documents_submitted: boolean;
  created_at: string;
}

export interface AdminSellerDetail extends AdminSeller {
  ninea: string;
  payout: { wallet: string; phone: string; account_name: string };
  subscription: { level: number | null; state: string; ends_at: string | null };
  refusals: Record<string, number | null>;
}

export const fetchSellers = (params: { status?: string; search?: string; page?: number }) =>
  apiFetch<Page<AdminSeller>>(`/admin/sellers${qs(params)}`);
export const fetchSeller = (id: string) => apiFetch<AdminSellerDetail>(`/admin/sellers/${id}`);
export const fetchSellerJournal = (id: string) =>
  apiFetch<JournalEntry[]>(`/admin/sellers/${id}/journal`);
export const idDocumentUrl = (id: string) => `/api/v1/admin/sellers/${id}/id-document`;

export function sellerAction(
  id: string,
  action: 'approve' | 'reject' | 'suspend' | 'reactivate',
  reason?: string,
) {
  return apiFetch<AdminSellerDetail>(`/admin/sellers/${id}/${action}`, {
    method: 'POST',
    ...(reason !== undefined ? { body: JSON.stringify({ reason }) } : {}),
  });
}

// --- Commandes (A3, A4, A5)

export interface AdminOrder extends SellerOrderDetail {
  seller: { id: string; full_name: string };
  carrier: { kind: string; name: string };
  refused_return_pending: boolean;
  refused_returned_at: string | null;
  cash: {
    amount_xof: number;
    collected_at: string;
    remitted_at: string | null;
    overdue: boolean;
  } | null;
  payments: {
    amount_xof: number;
    provider: string;
    reference: string;
    confirmed_at: string | null;
  }[];
  next_steps: string[];
}

export interface OrderFilters {
  status?: string;
  zone?: 'dakar' | 'outside' | '';
  search?: string;
  carrier?: string;
  refused_return_pending?: 'true';
  page?: number;
}

export const fetchAdminOrders = (filters: OrderFilters) =>
  apiFetch<Page<AdminOrder>>(`/admin/orders${qs({ ...filters })}`);
export const fetchAdminOrder = (id: string) => apiFetch<AdminOrder>(`/admin/orders/${id}`);
export const fetchOrderJournal = (id: string) =>
  apiFetch<JournalEntry[]>(`/admin/orders/${id}/journal`);

const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, {
    method: 'POST',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

export const moveOrder = (
  id: string,
  toStatus: string,
  carrier?: { carrier_kind: string; carrier_name: string },
) => post<AdminOrder>(`/admin/orders/${id}/transitions`, { to_status: toStatus, ...carrier });

export type Kept = { product_id: string; quantity: number }[];

export interface DeliveryQuote {
  products_xof: number;
  transport_xof: number;
  to_collect_xof: number;
  commission_xof: number;
  nothing_kept: boolean;
}

export const quoteDelivery = (id: string, kept: Kept) =>
  post<DeliveryQuote>(`/admin/orders/${id}/delivery-quote`, { kept });

export const recordDelivery = (
  id: string,
  body: {
    outcome: 'delivered' | 'refused' | 'unreachable';
    kept?: Kept;
    amount_collected_xof?: number;
  },
) => post<AdminOrder>(`/admin/orders/${id}/delivery`, body);

export const confirmCash = (id: string) => post<AdminOrder>(`/admin/orders/${id}/cash-remittance`);

export const confirmMobilePayment = (
  id: string,
  body: { wallet: 'wave' | 'orange_money'; provider_reference: string; amount_xof: number },
) => post<AdminOrder>(`/admin/orders/${id}/mobile-payment`, body);

export const confirmRefusedReturn = (id: string) =>
  post<AdminOrder>(`/admin/orders/${id}/refused-return`);

// --- Accueil (A1) et réglages (DEC-96)

export interface WorkQueues {
  sellers_to_review: number;
  orders_to_confirm: number;
  orders_to_prepare: number;
  orders_to_ship: number;
  orders_shipping: number;
  cash_to_confirm: number;
  cash_overdue: number;
  payments_pending: number;
  refused_returns_pending: number;
  commissions_due: number;
}

export const fetchWorkQueues = () => apiFetch<WorkQueues>('/admin/dashboard');

export interface ReceivingAccounts {
  wave_number: string;
  orange_money_number: string;
  updated_at?: string;
}

export const fetchReceivingAccounts = () =>
  apiFetch<ReceivingAccounts>('/admin/settings/receiving-accounts');
export const saveReceivingAccounts = (body: ReceivingAccounts) =>
  apiFetch<ReceivingAccounts>('/admin/settings/receiving-accounts', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
