import { useState } from 'react';
import { Link } from 'react-router';

import { formatDate } from '../../shared/lib/date';
import type { Access } from '../seller/api';
import { markWelcomeSeen } from '../seller/api';
import styles from './WelcomeCard.module.css';

/**
 * DEC-157 : bienvenue au premier abonnement activé, affichée jusqu'à ce que le vendeur la ferme.
 * Même message que l'e-mail de bienvenue (envoyé une seule fois par le serveur).
 */
export function WelcomeCard({
  firstName,
  access,
  onClose,
}: {
  firstName: string;
  access: Access;
  onClose: () => void;
}) {
  const [closing, setClosing] = useState(false);

  function close() {
    setClosing(true);
    markWelcomeSeen()
      .catch(() => undefined)
      .finally(onClose);
  }

  return (
    <section className={styles.card} aria-labelledby="welcome-title">
      <h2 id="welcome-title" className={styles.title}>
        Félicitations {firstName}, votre abonnement Niveau {access.level} est activé ! 🎉
      </h2>
      <p>
        Bienvenue chez Access Digital Groupe. Votre espace de vente est prêt : choisissez vos
        produits dans le catalogue, partagez-les sur WhatsApp et passez vos commandes.
      </p>
      <p>
        Vous vendez <strong>sans limite de commandes et sans frais par commande</strong> (hors
        abonnement mensuel). Si un client refuse un colis, le retour est pris en charge par Access
        Digital Groupe, sans frais pour vous. Nous stockons, livrons et encaissons pour vous, et
        votre commission vous est versée 24 h ouvrées après l’encaissement.
      </p>
      <p>
        <strong>Vos formations sont aussi disponibles dès maintenant.</strong>
      </p>
      <p className={styles.stepsTitle}>Pour bien démarrer :</p>
      <ol className={styles.steps}>
        <li>Suivez vos formations</li>
        <li>Choisissez vos premiers produits</li>
        <li>Partagez-les à vos clients</li>
        <li>Passez votre première commande</li>
      </ol>
      {access.ends_at && (
        <p className={styles.muted}>
          Votre abonnement est actif jusqu’au {formatDate(access.ends_at)}.
        </p>
      )}
      <div className={styles.actions}>
        <Link to="/app/formations" className={styles.primary} onClick={close}>
          Voir mes formations
        </Link>
        <button type="button" className={styles.secondary} onClick={close} disabled={closing}>
          C’est parti
        </button>
      </div>
    </section>
  );
}
