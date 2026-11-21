/** Messages en français pour les codes d'erreur de l'API (DEC-78 : français au lancement). */
import { ApiError } from '../../shared/api/client';

const MESSAGES: Record<string, string> = {
  invalid_phone: 'Numéro de téléphone invalide. Exemple : 77 000 00 01.',
  phone_taken: 'Ce numéro est déjà inscrit. Connectez-vous à la place.',
  weak_password:
    'Mot de passe trop faible ou trop courant : choisissez-en un autre (8 caractères minimum).',
  terms_required: 'Cochez cette case pour créer votre compte.',
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  invalid_email: 'Adresse e-mail invalide. Exemple : awa@gmail.com.',
  email_taken: 'Cette adresse e-mail est déjà inscrite. Connectez-vous à la place.',
  invalid_token: 'Ce lien est invalide ou a expiré. Demandez-en un nouveau.',
  invalid_code: 'Code incorrect.',
  code_expired: 'Ce code a expiré. Demandez-en un nouveau.',
  too_many_attempts: 'Trop d’essais. Demandez un nouveau code.',
  code_resend_too_soon: 'Patientez avant de demander un nouveau code.',
  sms_unavailable: 'L’envoi de SMS est momentanément indisponible. Réessayez plus tard.',
  phone_not_verified: 'Confirmez d’abord votre numéro de téléphone.',
  invalid_document: 'Photo de la CNI refusée : JPG, PNG ou WebP, 10 Mo maximum, bien lisible.',
  invalid_wallet: 'Choisissez Wave ou Orange Money.',
  documents_locked:
    'Votre compte a déjà été examiné : contactez Access Digital Groupe pour modifier ces informations.',
  throttled: 'Trop de tentatives. Patientez une minute avant de réessayer.',
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429 && error.code !== 'code_resend_too_soon')
      return MESSAGES.throttled ?? '';
    return MESSAGES[error.code] ?? error.message;
  }
  return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
}

const PASSWORD_MIN_LENGTH = 8; // DEC-88 ; le serveur refuse aussi les mots de passe courants

export function passwordProblem(password: string): string | undefined {
  if (!password) return 'Choisissez un mot de passe.';
  if (password.length < PASSWORD_MIN_LENGTH) return '8 caractères minimum.';
  return undefined;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailProblem(email: string): string | undefined {
  if (!email.trim()) return 'Indiquez votre adresse e-mail.';
  if (!EMAIL.test(email.trim())) return 'Adresse e-mail invalide. Exemple : awa@gmail.com.';
  return undefined;
}
