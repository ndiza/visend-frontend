import { Link } from 'react-router';

import type { Access } from './api';
import styles from './TrialBanner.module.css';

/**
 * DEC-119 : bandeau visible sur tout l'espace vendeur pendant l'essai gratuit (niveau 1,
 * terminé dès la première commande, commission versée comme d'habitude).
 */
export function TrialBanner({ access }: { access: Access }) {
  if (access.subscription_state !== 'trial') return null;
  return (
    <div className={styles.banner} role="status">
      <span className={styles.badge}>Essai gratuit</span>
      <p>
        Niveau 1 offert : votre <strong>première vente</strong> est gratuite, commission comprise.
        Ensuite, un abonnement est nécessaire pour continuer.{' '}
        <Link to="/app/abonnement">Voir les abonnements</Link>
      </p>
    </div>
  );
}
