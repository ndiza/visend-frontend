import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { BRAND_NAME } from '../../shared/brand';
import { formatDate } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Button, Logo } from '../../shared/ui';
import { formatInternational } from '../auth/phone';
import { fetchSubscriptionHistory } from './api';
import type { SubscriptionRow } from './api';
import { providerLabel } from './billing';
import { useSeller } from './SellerContext';
import styles from './ReceiptPage.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';

type Found = { row: SubscriptionRow; payment: SubscriptionRow['payments'][number] };

/**
 * DEC-125 : reçu d'un paiement d'abonnement, imprimable ou enregistrable en PDF par le
 * navigateur. Les données viennent de l'historique du vendeur connecté (isolation côté serveur).
 */
export function ReceiptPage() {
  usePageTitle('Reçu de paiement');
  const { number = '' } = useParams();
  const { me } = useSeller();
  const [found, setFound] = useState<Found | null | undefined>(undefined);

  useEffect(() => {
    fetchSubscriptionHistory()
      .then((rows) => {
        for (const row of rows) {
          const payment = row.payments.find((p) => p.receipt_number === number);
          if (payment) return setFound({ row, payment });
        }
        setFound(null);
      })
      .catch(() => setFound(null));
  }, [number]);

  if (found === undefined) {
    return (
      <p className={styles.muted} role="status">
        Chargement…
      </p>
    );
  }
  if (found === null) {
    return (
      <div className={styles.page}>
        <p className={styles.muted}>Reçu introuvable.</p>
        <Link to="/app/abonnement">Retour à mon abonnement</Link>
      </div>
    );
  }

  const { row, payment } = found;
  // DEC-178 : frais de paiement (MoneyFusion) affichés seulement s'il y en a eu.
  const feeXof = payment.fee_xof ?? 0;
  const totalXof = payment.total_xof ?? payment.amount_xof;
  return (
    <div className={styles.page}>
      <article className={styles.receipt} aria-labelledby="receipt-title">
        <header className={styles.head}>
          <Logo size={34} />
          <div className={styles.meta}>
            <h1 id="receipt-title">Reçu de paiement</h1>
            <p>N° {payment.receipt_number}</p>
            {payment.paid_at && <p>Payé le {formatDate(payment.paid_at)}</p>}
          </div>
        </header>

        <section className={styles.parties}>
          <div>
            <h2>Émis par</h2>
            <p>{BRAND_NAME}</p>
          </div>
          <div>
            <h2>Vendeur</h2>
            <p>{me.seller?.full_name}</p>
            {me.seller && <p>{formatInternational(me.seller.phone)}</p>}
            {me.email && <p>{me.email}</p>}
          </div>
        </section>

        <table className={styles.lines}>
          <thead>
            <tr>
              <th scope="col">Désignation</th>
              <th scope="col">Montant</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                Abonnement Niveau {row.level}
                {row.starts_at && row.ends_at && (
                  <small>
                    Du {formatDate(row.starts_at)} au {formatDate(row.ends_at)}
                  </small>
                )}
              </td>
              <td>{formatXof(payment.amount_xof)}</td>
            </tr>
            {feeXof > 0 && (
              <tr>
                <td>Frais de paiement</td>
                <td>{formatXof(feeXof)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total payé</th>
              <td>{formatXof(totalXof)}</td>
            </tr>
          </tfoot>
        </table>

        <p className={styles.method}>Moyen de paiement : {providerLabel(payment.provider)}</p>
      </article>

      <div className={styles.actions}>
        <Button onClick={() => window.print()}>Imprimer ou enregistrer en PDF</Button>
        <Link to="/app/abonnement" className={styles.back}>
          Retour à mon abonnement
        </Link>
      </div>
    </div>
  );
}
