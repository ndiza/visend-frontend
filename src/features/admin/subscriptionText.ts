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
