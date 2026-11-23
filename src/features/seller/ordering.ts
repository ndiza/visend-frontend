import type { Access } from './api';

/** Raisons « abonnement » d'un blocage de commande (pas les blocages de compte). */
const SUBSCRIPTION_REASONS = ['trial_used', 'no_subscription', 'subscription_expired'];

/**
 * DEC-119 : quand le vendeur ne peut pas commander faute d'abonnement (essai utilisé,
 * abonnement expiré ou absent), tout ce qui mène à une commande ouvre « Mon abonnement ».
 * Renvoie l'adresse à ouvrir, ou null si la commande est possible ou bloquée pour une autre
 * raison (compte suspendu, en vérification…).
 */
export function subscriptionGate(access: Access): string | null {
  if (access.can_order || !SUBSCRIPTION_REASONS.includes(access.reason)) return null;
  return access.reason === 'trial_used' ? '/app/abonnement?essai=termine' : '/app/abonnement';
}
