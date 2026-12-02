import { apiFetch } from '../../shared/api/client';
import { formatShortDayTime } from '../../shared/lib/date';

/** Commande jointe : le nom du client et la date aident à la reconnaître. */
export interface AttachedOrder {
  id: string;
  code: string;
  customer_name?: string;
  created_at?: string;
}

/** Un message de la discussion vendeur ↔ équipe ADG. */
export interface ChatMessage {
  id: string;
  sender: 'seller' | 'admin';
  text: string;
  attachment: { kind: 'image' | 'video'; url: string } | null;
  order: AttachedOrder | null;
  created_at: string;
  read_at: string | null;
}

export interface ConversationRow {
  seller_id: string;
  seller_name: string;
  seller_phone: string;
  last_text: string;
  last_sender: 'seller' | 'admin';
  last_at: string;
  unread: number;
}

export interface Draft {
  text: string;
  file: File | null;
  orderId: string | null;
}

function form(draft: Draft) {
  const body = new FormData();
  if (draft.text.trim()) body.append('text', draft.text.trim());
  if (draft.file) body.append('file', draft.file);
  if (draft.orderId) body.append('order_id', draft.orderId);
  return body;
}

export const fetchMyMessages = () => apiFetch<ChatMessage[]>('/seller/messages');
export const sendMyMessage = (draft: Draft) =>
  apiFetch<ChatMessage>('/seller/messages', { method: 'POST', body: form(draft) });
export const fetchMyUnread = () => apiFetch<{ unread: number }>('/seller/messages/unread');

export const fetchConversations = () => apiFetch<ConversationRow[]>('/admin/conversations');
export const fetchThread = (sellerId: string) =>
  apiFetch<ChatMessage[]>(`/admin/conversations/${sellerId}/messages`);
export const sendToSeller = (sellerId: string, draft: Draft) =>
  apiFetch<ChatMessage>(`/admin/conversations/${sellerId}/messages`, {
    method: 'POST',
    body: form(draft),
  });
export const fetchAdminUnread = () => apiFetch<{ unread: number }>('/admin/messages/unread');

/** « Fatou Sall · 2 déc. à 14:05 · VS-9ZDKY9 » */
export function orderLabel(order: AttachedOrder): string {
  return [
    order.customer_name,
    order.created_at ? formatShortDayTime(order.created_at) : null,
    order.code,
  ]
    .filter(Boolean)
    .join(' · ');
}
