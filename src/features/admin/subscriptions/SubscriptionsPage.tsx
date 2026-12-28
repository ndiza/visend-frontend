import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatDate } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { Button, Spinner } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { fetchAdminIndicators, fetchSubscriptions } from '../api';
import type { SubscriptionRow, SubscriptionState } from '../api';
import styles from '../Admin.module.css';
import { paymentMethodLabel as method, SUBSCRIPTION_STATES } from '../subscriptionText';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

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

/** Minuscules, sans accents ni espaces superflus : « Maty Thiam » se trouve avec « maty ». */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Recherche dans la liste déjà chargée : nom, téléphone (chiffres seuls) ou référence. */
function matches(row: SubscriptionRow, query: string): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const digits = (text: string) => text.replace(/\D/g, '');
  const name = normalize(row.full_name);
  const phone = digits(row.phone);
  const reference = normalize(row.last_payment?.reference ?? '');
  // Un numéro tapé avec des espaces (« 76 362 04 75 ») se cherche en entier.
  const queryDigits = digits(query);
  if (queryDigits.length >= 3 && /^[\d\s+()-]+$/.test(query.trim()))
    return phone.includes(queryDigits);
  return words.every(
    (word) =>
      name.includes(word) ||
      reference.includes(word) ||
      (digits(word).length >= 3 && phone.includes(digits(word))),
  );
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
  usePageTitle('Abonnements');
  const [state, setState] = useState<string>('');
  const [rows, setRows] = useState<SubscriptionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);
  const [cashed, setCashed] = useState<number | null>(null);
  const [query, setQuery] = useState('');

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

  const shown = rows?.filter((row) => matches(row, query)) ?? null;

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
      <div className={styles.tools}>
        <input
          className={styles.search}
          type="search"
          aria-label="Rechercher un abonnement"
          placeholder="Nom, téléphone ou référence"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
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
      ) : shown === null ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <p className={styles.state}>
          {query.trim()
            ? 'Aucun vendeur ne correspond à cette recherche.'
            : 'Aucun vendeur dans cette liste.'}
        </p>
      ) : (
        <ul className={styles.rows}>
          {shown.map((row) => (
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
