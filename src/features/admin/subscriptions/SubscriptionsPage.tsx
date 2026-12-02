import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatDate } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { Button } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { fetchAdminIndicators, fetchSubscriptions } from '../api';
import type { SubscriptionRow, SubscriptionState } from '../api';
import styles from '../Admin.module.css';
import { PAYMENT_METHODS, SUBSCRIPTION_STATES } from '../subscriptionText';

const TABS = [
  { value: '', label: 'Tous' },
  { value: 'active', label: 'Actifs' },
  { value: 'grace', label: 'En grâce' },
  { value: 'expired', label: 'Expirés' },
  { value: 'none', label: 'Sans abonnement' },
] as const;

const TONES: Record<SubscriptionState, string | undefined> = {
  active: styles.good,
  grace: styles.wait,
  expired: styles.bad,
  none: undefined,
};

/** Paiement manuel enregistré « manual-wave » (DEC-71) : on affiche « Wave ». */
function method(provider: string): string {
  const key = provider.replace(/^manual-/, '');
  return (PAYMENT_METHODS as Record<string, string>)[key] ?? key;
}

function deadline(row: SubscriptionRow): string {
  if (row.state === 'active' && row.ends_at) return `Échéance le ${formatDate(row.ends_at)}`;
  if (row.state === 'grace' && row.grace_until)
    return `Grâce jusqu’au ${formatDate(row.grace_until)}`;
  if (row.state === 'expired' && row.ends_at) return `Expiré le ${formatDate(row.ends_at)}`;
  return 'Jamais abonné';
}

/**
 * SC-39 : tous les abonnements. Les échéances les plus proches d'abord (ordre donné par l'API).
 * L'activation et la prolongation se font sur la fiche du vendeur.
 */
export function SubscriptionsPage() {
  const [state, setState] = useState<string>('');
  const [rows, setRows] = useState<SubscriptionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);
  const [cashed, setCashed] = useState<number | null>(null);

  // Abonnements encaissés ce mois-ci (déplacé depuis l'accueil admin).
  useEffect(() => {
    fetchAdminIndicators()
      .then((data) => setCashed(data.month.subscriptions_xof))
      .catch(() => setCashed(null));
  }, []);

  useEffect(() => {
    const id = ++request.current;
    fetchSubscriptions(state)
      .then((data) => {
        if (id === request.current) {
          setRows(data);
          setFailed(false);
        }
      })
      .catch(() => {
        if (id === request.current) setFailed(true);
      });
  }, [state, attempt]);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Abonnements</h1>
      <div className={styles.stat} role="group" aria-label="Abonnements encaissés">
        <span>Abonnements encaissés ce mois-ci</span>
        <strong>{cashed === null ? '…' : formatXof(cashed)}</strong>
      </div>
      <p className={styles.muted}>
        Pour activer ou prolonger un abonnement, ouvrez la fiche du vendeur.
      </p>
      <div className={styles.chips} role="group" aria-label="Filtrer par état">
        {TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            aria-pressed={state === tab.value}
            onClick={() => {
              setRows(null);
              setState(tab.value);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {failed ? (
        <div className={styles.state}>
          <p>Impossible de charger les abonnements.</p>
          <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Réessayer
          </Button>
        </div>
      ) : rows === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : rows.length === 0 ? (
        <p className={styles.state}>Aucun vendeur dans cette liste.</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((row) => (
            <li key={row.seller_id}>
              <Link to={`/admin/vendeurs/${row.seller_id}`} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{row.full_name}</strong>
                  <span className={`${styles.pill} ${TONES[row.state] ?? ''}`}>
                    {SUBSCRIPTION_STATES[row.state]}
                  </span>
                </span>
                <span className={styles.rowMeta}>
                  {row.level ? `Niveau ${row.level} · ` : ''}
                  {deadline(row)}
                  {row.seller_status === 'suspended' && ' · vendeur suspendu'}
                </span>
                {row.paid_until && row.paid_until !== row.ends_at && (
                  <span className={styles.rowMeta}>Payé jusqu’au {formatDate(row.paid_until)}</span>
                )}
                <span className={styles.rowMeta}>{formatInternational(row.phone)}</span>
                {row.last_payment && (
                  <span className={styles.rowMeta}>
                    Dernier paiement : {formatXof(row.last_payment.amount_xof)}
                    {' · '}
                    {method(row.last_payment.provider)}
                    {row.last_payment.paid_at && ` · ${formatDate(row.last_payment.paid_at)}`}
                    {row.last_payment.reference && ` · réf. ${row.last_payment.reference}`}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
