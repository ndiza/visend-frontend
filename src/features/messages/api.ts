import { apiFetch } from '../../shared/api/client';
import { formatShortDayTime } from '../../shared/lib/date';

/** Commande jointe : le nom du client et la date aident à la reconnaître. */
export interface AttachedOrder {
  id: string;
  code: string;
  customer_name?: string;
  created_at?: string;
}

/** Une pièce jointe (DEC-162, lot L4) : plusieurs par message. */
export interface Attachment {
  /** Absent pour la compatibilité (ancien champ `attachment`, un seul fichier). */
  id?: string;
  kind: 'image' | 'video';
  url: string;
}

/** Un message de la discussion vendeur ↔ équipe ADG. */
export interface ChatMessage {
  id: string;
  sender: 'seller' | 'admin';
  text: string;
  /** Compatibilité : première pièce jointe, ou `null`. Préférer `attachments`. */
  attachment: Attachment | null;
  /** DEC-162 : toutes les pièces jointes du message (0 à `MESSAGE_MAX_FILES_PER_MESSAGE`). */
  attachments?: Attachment[];
  order: AttachedOrder | null;
  created_at: string;
  read_at: string | null;
}

/** DEC-162 : ce que le vendeur peut écrire maintenant (abonnement, quotas restants). */
export interface MessagesStatus {
  can_write: boolean;
  reason: string;
  max_files_per_message: number;
  files_left_today: number;
  bytes_left_today: number;
  max_image_bytes: number;
  max_video_bytes: number;
}

/** Pièces jointes d'un message, dans l'ordre d'envoi (compatibilité comprise). */
export function attachmentsOf(message: ChatMessage): Attachment[] {
  if (message.attachments && message.attachments.length > 0) return message.attachments;
  return message.attachment ? [message.attachment] : [];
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
  /** DEC-162 : plusieurs fichiers par message (0 à N selon l'abonnement et le rôle). */
  files: File[];
  orderId: string | null;
}

function form(draft: Draft) {
  const body = new FormData();
  if (draft.text.trim()) body.append('text', draft.text.trim());
  for (const file of draft.files) body.append('files', file);
  if (draft.orderId) body.append('order_id', draft.orderId);
  return body;
}

export const fetchMyMessages = () => apiFetch<ChatMessage[]>('/seller/messages');
export const sendMyMessage = (draft: Draft) =>
  apiFetch<ChatMessage>('/seller/messages', { method: 'POST', body: form(draft) });
export const fetchMyUnread = () => apiFetch<{ unread: number }>('/seller/messages/unread');
export const fetchMyMessagesStatus = () => apiFetch<MessagesStatus>('/seller/messages/status');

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
