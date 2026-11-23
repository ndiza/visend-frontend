import { apiFetch } from '../../shared/api/client';

/** Litige du vendeur sur une de ses commandes (DEC-122). */
export interface Dispute {
  id: string;
  order_id: string;
  order_code: string;
  reason: DisputeReason;
  reason_label: string;
  message: string;
  status: 'open' | 'resolved' | 'rejected';
  status_label: string;
  admin_response: string;
  created_at: string;
  closed_at: string | null;
}

export type DisputeReason = 'not_delivered' | 'damaged' | 'wrong_item' | 'commission' | 'other';

export const DISPUTE_REASONS: { value: DisputeReason; label: string }[] = [
  { value: 'not_delivered', label: 'Colis non livré' },
  { value: 'damaged', label: 'Produit abîmé ou défectueux' },
  { value: 'wrong_item', label: 'Mauvais produit livré' },
  { value: 'commission', label: 'Problème de commission' },
  { value: 'other', label: 'Autre' },
];

export const fetchMyDisputes = () => apiFetch<Dispute[]>('/seller/disputes');

export const openDispute = (orderId: string, reason: DisputeReason, message: string) =>
  apiFetch<Dispute>('/seller/disputes', {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId, reason, message }),
  });
