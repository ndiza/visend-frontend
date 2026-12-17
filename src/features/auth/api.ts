/** Accès à l'API d'authentification et de vérification (backend : apps/accounts/api). */
import { apiFetch } from '../../shared/api/client';

export type SellerStatus = 'pending_review' | 'approved' | 'rejected' | 'suspended';

export interface Me {
  id: string;
  role: 'seller' | 'admin' | 'staff';
  username: string;
  /** Admin et employés : nom affiché dans l'en-tête. */
  full_name?: string;
  email?: string;
  seller?: {
    full_name: string;
    phone: string;
    /** DEC-116 : rappel tant que l'e-mail n'est pas confirmé (ne bloque rien). */
    email_verified?: boolean;
    /** DEC-116 : compte Wave / Orange Money renseigné (obligatoire avant un versement). */
    payout_set?: boolean;
    legal_status: 'individual' | 'company';
    status: SellerStatus;
    review_note: string;
    phone_verified: boolean;
    documents_submitted: boolean;
    payout_wallet: string;
    /** DEC-158 : blocage de 72 h si le compte a été modifié récemment (null sinon). */
    payout_hold_until?: string | null;
    /** DEC-158 : numéro masqué, affiché côté vendeur (jamais le numéro complet). */
    payout_phone_masked?: string;
  };
  warning?: string;
}

/** Pose le cookie CSRF avant tout envoi (ADR-0006). */
export const ensureCsrf = () => apiFetch<void>('/auth/csrf');

export const fetchMe = () => apiFetch<Me>('/auth/me');

export interface SignupInput {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  password_confirm: string;
  accept_terms: boolean;
}

/** DEC-175 : crée le compte sans connecter ; un e-mail de confirmation part aussitôt. */
export const signup = (input: SignupInput) =>
  apiFetch<Me>('/auth/signup', { method: 'POST', body: JSON.stringify(input) });

/**
 * DEC-116 : connexion par e-mail et mot de passe (vendeurs et admins).
 * DEC-175 : refusée pour un vendeur dont l'adresse n'est pas confirmée (`email_not_verified`).
 */
export const login = (email: string, password: string) =>
  apiFetch<Me>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export const confirmEmail = (token: string) =>
  apiFetch<void>('/auth/email/confirm', { method: 'POST', body: JSON.stringify({ token }) });

/** DEC-175 : utilisable sans être connecté, mot de passe exigé (comme à la connexion). */
export const resendEmailConfirmation = (email: string, password: string) =>
  apiFetch<void>('/auth/email/resend', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

export const forgotPassword = (email: string) =>
  apiFetch<void>('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ email }) });

export const resetPassword = (input: {
  uid: string;
  token: string;
  password: string;
  password_confirm: string;
}) => apiFetch<void>('/auth/password/reset', { method: 'POST', body: JSON.stringify(input) });

/** DEC-158 : premier compte de versement seulement (409 si un compte existe déjà). */
export const savePayoutAccount = (input: {
  wallet: 'wave' | 'orange_money';
  phone: string;
  account_name: string;
}) => apiFetch<Me>('/seller/payout-account', { method: 'PUT', body: JSON.stringify(input) });

/** DEC-158 : réponse commune aux 3 routes de changement de compte de versement. */
export interface PayoutChangeRequest {
  changed: boolean;
  email_hint?: string;
  expires_at?: string | null;
  resend_after_seconds?: number;
}

/** DEC-158, étape 1 : mot de passe + nouveau compte ; envoie un code par e-mail si confirmé. */
export const requestPayoutAccountChange = (input: {
  wallet: 'wave' | 'orange_money';
  phone: string;
  account_name: string;
  password: string;
}) =>
  apiFetch<PayoutChangeRequest>('/seller/payout-account/change', {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const resendPayoutAccountChangeCode = () =>
  apiFetch<PayoutChangeRequest>('/seller/payout-account/change/resend', { method: 'POST' });

/** DEC-158, étape 2 : code reçu par e-mail. */
export const confirmPayoutAccountChange = (code: string) =>
  apiFetch<Me>('/seller/payout-account/change/confirm', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });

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

/**
 * Où envoyer l'utilisateur connecté. DEC-116 : plus d'étape SMS ni de pièces, le compte est
 * actif tout de suite ; e-mail et compte de versement sont rappelés dans l'espace vendeur.
 */
export function nextPathFor(me: Me): string {
  // DEC-156 : les employés travaillent dans l'espace admin, avec un accès réduit.
  return me.role === 'admin' || me.role === 'staff' ? '/admin' : '/app';
}
