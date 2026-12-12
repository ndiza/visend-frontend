/** Commissions et versements. Montants, totaux et règles viennent de l'API. */
import { apiFetch } from '../../shared/api/client';

export interface Commission {
  id: number;
  order_id: string;
  seller: {
    id: string;
    full_name: string;
    frozen: boolean;
    paid_today?: boolean;
    payout: {
      wallet: string;
      phone: string;
      account_name: string;
      /** DEC-158 : blocage de 72 h si le compte a été modifié récemment. */
      hold_until?: string | null;
    };
  };
  amount_xof: number;
  deducted_xof: number;
  net_xof: number;
  due_at: string;
  status: 'due' | 'approved' | 'paid';
  payout_id: string | null;
  order: { customer_name: string; city: string; created_at: string };
  lines: {
    product_name: string;
    quantity_kept: number;
    unit_commission_xof: number;
    commission_xof: number;
  }[];
}

export interface Payout {
  id: string;
  amount_xof: number;
  provider: string;
  provider_reference: string;
  payout_wallet: string;
  payout_phone: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed';
  created_at: string;
  completed_at: string | null;
  seller: { id: string; full_name: string; account_name: string };
  commissions_count: number;
  /** DEC-158 (Q-3) : le compte de versement a changé après la validation de ce versement. */
  account_changed_after_approval: boolean;
}

interface Page<T> {
  count: number;
  next: string | null;
  results: T[];
}

export const COMMISSION_LABELS: Record<Commission['status'], string> = {
  due: 'À verser',
  approved: 'Versement en cours',
  paid: 'Versée',
};

export const PAYOUT_LABELS: Record<Payout['status'], string> = {
  pending: 'Virement à faire',
  processing: 'Virement à faire',
  succeeded: 'Réussi',
  failed: 'Échoué',
};

export const WALLETS: Record<string, string> = { wave: 'Wave', orange_money: 'Orange Money' };

// Vendeur (SC-17)
export const fetchMyCommissions = () => apiFetch<Page<Commission>>('/seller/commissions');
export const fetchMyPayouts = () => apiFetch<Page<Payout>>('/seller/payouts');

// Admin (SC-38)
export const fetchAdminCommissions = (status: string) =>
  apiFetch<Page<Commission>>(`/admin/commissions?status=${status}&page_size=100`);
export const fetchPayouts = (status: string) =>
  apiFetch<Page<Payout>>(`/admin/payouts${status ? `?status=${status}` : ''}`);
export const createPayout = (commissionIds: number[]) =>
  apiFetch<Payout>('/admin/payouts', {
    method: 'POST',
    body: JSON.stringify({ commission_ids: commissionIds }),
  });
export const payoutSucceeded = (id: string, reference: string) =>
  apiFetch<Payout>(`/admin/payouts/${id}/succeeded`, {
    method: 'POST',
    body: JSON.stringify({ provider_reference: reference }),
  });
export const payoutFailed = (id: string) =>
  apiFetch<Payout>(`/admin/payouts/${id}/failed`, { method: 'POST' });
