import type { SellerStatus } from '../../auth/api';
import styles from '../Admin.module.css';

/** État du compte (validé, suspendu…), distinct de l'abonnement : « Actif » laissait croire
 * qu'un compte validé sans abonnement payé était abonné (retour du fondateur, 28/12/2026). */
const LABELS: Record<SellerStatus, [string, string | undefined]> = {
  pending_review: ['À valider', styles.wait],
  approved: ['Compte validé', styles.good],
  rejected: ['Refusé', styles.bad],
  suspended: ['Suspendu', styles.bad],
};

export function SellerStatusPill({ status }: { status: SellerStatus }) {
  const [label, tone] = LABELS[status];
  return <span className={`${styles.pill} ${tone ?? ''}`}>{label}</span>;
}

const NO_SUBSCRIPTION: [string, string | undefined] = ['Sans abonnement', undefined];
const SUBSCRIPTION_LABELS: Record<string, [string, string | undefined]> = {
  active: ['Abonnement actif', styles.good],
  grace: ['Période de grâce', styles.wait],
  expired: ['Abonnement expiré', styles.bad],
  none: NO_SUBSCRIPTION,
};

/** État de l'abonnement, affiché à côté de l'état du compte sur la fiche vendeur. */
export function SubscriptionStatePill({ state }: { state: string }) {
  const [label, tone] = SUBSCRIPTION_LABELS[state] ?? NO_SUBSCRIPTION;
  return <span className={`${styles.pill} ${tone ?? ''}`}>{label}</span>;
}
