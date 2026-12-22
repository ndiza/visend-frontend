import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { formatDate } from '../../shared/lib/date';
import { Card } from '../../shared/ui';
import { fetchMyDisputes } from './disputes';
import type { Dispute } from './disputes';
import styles from './Orders.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';

/** Mes litiges (DEC-122) : chaque demande, son état et la réponse de l'équipe. */
export function DisputesPage() {
  usePageTitle('Mes litiges');
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchMyDisputes()
      .then(setDisputes)
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Mes litiges</h1>
      <p className={styles.muted}>
        Un problème sur une commande ? Ouvrez-la et touchez « Signaler un problème ».
      </p>
      {failed && <p className={styles.muted}>Impossible de charger vos litiges.</p>}
      {disputes?.length === 0 && (
        <Card>
          <p className={styles.muted}>Aucun litige pour le moment.</p>
        </Card>
      )}
      {disputes?.map((d) => (
        <Card key={d.id}>
          <div className={styles.disputeHead}>
            <Link to={`/app/commandes/${d.order_id}`} className={styles.textLink}>
              Commande {d.order_code}
            </Link>
            <span className={`${styles.disputePill} ${styles[`dispute_${d.status}`]}`}>
              {d.status_label}
            </span>
          </div>
          <p>
            <strong>{d.reason_label}</strong> · {formatDate(d.created_at)}
          </p>
          <p className={styles.muted}>« {d.message} »</p>
          {d.admin_response && (
            <p className={styles.disputeAnswer}>
              <strong>Réponse de l’équipe :</strong> {d.admin_response}
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}
