/** Libellés des moyens de paiement d'abonnement (historique, reçus). */
const PROVIDERS: Record<string, string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  cash: 'Espèces',
  bictorys: 'Paiement en ligne',
  saspay: 'Paiement en ligne',
  moneyfusion: 'Paiement en ligne',
};

/** « manual-wave » (saisi par l'admin) ou « wave » → « Wave ». */
export const providerLabel = (provider: string) =>
  PROVIDERS[provider.replace(/^manual-/, '')] ?? provider;
