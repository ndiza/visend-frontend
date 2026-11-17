/** Accès à l'API d'authentification et de vérification (backend : apps/accounts/api). */
import { apiFetch } from '../../shared/api/client';

export type SellerStatus = 'pending_review' | 'approved' | 'rejected' | 'suspended';

export interface Me {
  id: string;
  role: 'seller' | 'admin';
  username: string;
  seller?: {
    full_name: string;
    phone: string;
    legal_status: 'individual' | 'company';
    status: SellerStatus;
    review_note: string;
    phone_verified: boolean;
    documents_submitted: boolean;
    payout_wallet: string;
  };
  warning?: string;
}

/** Pose le cookie CSRF avant tout envoi (ADR-0006). */
export const ensureCsrf = () => apiFetch<void>('/auth/csrf');

export const fetchMe = () => apiFetch<Me>('/auth/me');

export interface SignupInput {
  full_name: string;
  phone: string;
  legal_status: 'individual' | 'company';
  password: string;
  accept_terms: boolean;
}

export const signup = (input: SignupInput) =>
  apiFetch<Me>('/auth/signup', { method: 'POST', body: JSON.stringify(input) });

export const login = (identifier: string, password: string) =>
  apiFetch<Me>('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) });

export const logout = () => apiFetch<void>('/auth/logout', { method: 'POST' });

export const verifyPhone = (code: string) =>
  apiFetch<Me>('/auth/phone/verify', { method: 'POST', body: JSON.stringify({ code }) });

export const resendCode = () => apiFetch<void>('/auth/phone/resend', { method: 'POST' });

export interface DocumentsInput {
  idDocument: File;
  wallet: 'wave' | 'orange_money';
  payoutPhone: string;
  accountName: string;
}

export function submitDocuments(input: DocumentsInput) {
  const form = new FormData();
  form.append('id_document', input.idDocument);
  form.append('payout_wallet', input.wallet);
  form.append('payout_phone', input.payoutPhone);
  form.append('payout_account_name', input.accountName);
  return apiFetch<Me>('/seller/profile/verification', { method: 'PUT', body: form });
}

/** Où envoyer l'utilisateur selon l'avancement de son compte (SC-03 → SC-04 → espace). */
export function nextPathFor(me: Me): string {
  if (me.role === 'admin') return '/admin';
  if (!me.seller?.phone_verified) return '/verification-telephone';
  if (!me.seller.documents_submitted || me.seller.status === 'rejected') {
    return '/verification-compte';
  }
  return '/app';
}
