/** Libellés des abonnements, partagés par la fiche vendeur et la liste (SC-39). */
import type { ActivationInput } from './api';

export const SUBSCRIPTION_STATES: Record<string, string> = {
  active: 'Actif',
  grace: 'Période de grâce',
  expired: 'Expiré',
  none: 'Aucun abonnement',
};

export const PAYMENT_METHODS: Record<ActivationInput['method'], string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  cash: 'Espèces',
};

/** Paiement manuel enregistré « manual-wave » (DEC-71) : on affiche « Wave ». */
export function paymentMethodLabel(provider: string): string {
  const key = provider.replace(/^manual-/, '');
  return (PAYMENT_METHODS as Record<string, string>)[key] ?? key;
}
