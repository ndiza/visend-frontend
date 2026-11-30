import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { formatDate, formatDay } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Card, Notice } from '../../shared/ui';
import { fetchPublicHome } from '../public/api';
import type { PublicHome } from '../public/api';
import { fetchLevelOptions, fetchSubscriptionHistory, startCheckout, syncPayments } from './api';
import type { Access, LevelOption, SubscriptionRow } from './api';
import { providerLabel } from './billing';
import { chooseLevelUrl, renewUrl } from './contact';
import { useSeller } from './SellerContext';
import styles from './SubscriptionPage.module.css';

const STATE_LABEL: Record<Access['subscription_state'], string> = {
  active: 'Actif',
  trial: 'Essai gratuit',
  grace: 'Période de grâce',
  expired: 'Expiré',
  none: 'Aucun abonnement',
};

type Plan = PublicHome['plans'][number];

/**
 * Mon abonnement : tous les niveaux, celui du vendeur mis en avant (comme les autres SaaS).
 * Prix et niveau viennent de l'API ; aucune règle côté client (DEC-21, DEC-23 : un niveau
 * ouvre les produits dont la commission va jusqu'à son prix, et ceux des niveaux inférieurs).
 * Paiement en ligne Bictorys quand il est configuré (DEC-124), sinon WhatsApp (DEC-94).
 * Changer de niveau (DEC-130, comme les autres SaaS) : monter prend effet tout de suite et se
 * paie au prorata jusqu'à l'échéance ; descendre prend effet à l'échéance. Les montants
 * viennent du serveur (/seller/subscriptions/options), jamais d'un calcul à l'écran.
 */
export function SubscriptionPage() {
  const { me, access, refreshAccess } = useSeller();
  const [params] = useSearchParams();
  const payment = params.get('paiement');
  const [paying, setPaying] = useState<number | null>(null);
  const [payError, setPayError] = useState<string>();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [history, setHistory] = useState<SubscriptionRow[] | null>(null);
  const [options, setOptions] = useState<Record<number, LevelOption>>({});

  useEffect(() => {
    // DEC-133 : au retour de la page de paiement, on demande au serveur de relire l'état chez
    // le prestataire (l'avis peut arriver après le vendeur), puis on recharge.
    const sync = payment === 'ok' ? syncPayments().catch(() => undefined) : Promise.resolve();
    sync
      .then(() => refreshAccess?.())
      .catch(() => undefined)
      .finally(() => {
        fetchSubscriptionHistory()
          .then(setHistory)
          .catch(() => setHistory([]));
      });
    // Une seule fois à l'ouverture de la page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchLevelOptions()
      .then((rows) => setOptions(Object.fromEntries(rows.map((o) => [o.level, o]))))
      .catch(() => setOptions({}));
  }, []);

  useEffect(() => {
    fetchPublicHome()
      .then((home) => setPlans([...home.plans].sort((a, b) => a.level - b.level)))
      .catch(() => setFailed(true));
  }, []);

  // Pendant l'essai, aucun niveau n'est « votre abonnement » : chaque carte propose « Choisir ».
  const subscribed =
    access.subscription_state !== 'none' &&
    access.subscription_state !== 'trial' &&
    access.level !== null;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>Mon abonnement</h1>
        <p className={styles.muted}>
          Chaque niveau ouvre son catalogue et celui des niveaux inférieurs. Aucun frais par
          commande.
        </p>
      </header>

      <Card className={styles.status}>
        <div className={styles.statusTop}>
          <span className={`${styles.pill} ${styles[access.subscription_state]}`}>
            {STATE_LABEL[access.subscription_state]}
          </span>
          {access.level !== null && <strong>Niveau {access.level}</strong>}
        </div>
        <StatusLine access={access} />
      </Card>

      {payment === 'ok' && (
        <Notice tone="success" title="Paiement reçu">
          Votre abonnement s’active dès que Bictorys nous confirme le paiement, en général en
          quelques secondes. Rechargez la page si votre niveau n’apparaît pas encore.
        </Notice>
      )}
      {payment === 'echec' && (
        <Notice tone="danger" title="Paiement non abouti">
          Aucun montant n’a été pris. Vous pouvez réessayer ci-dessous.
        </Notice>
      )}
      {payError && <Notice tone="danger" title={payError} />}

      {access.reason === 'trial_used' && (
        <Notice tone="warning" title="Votre essai gratuit est terminé">
          Votre vente d’essai est enregistrée et sa commission vous sera versée. Pour continuer à
          vendre, choisissez un abonnement ci-dessous.
        </Notice>
      )}

      {failed && (
        <Notice tone="danger" title="Impossible de charger les niveaux">
          Vérifiez votre connexion puis rechargez la page.
        </Notice>
      )}

      {plans && (
        <ol className={styles.plans} aria-label="Niveaux d’abonnement">
          {plans.map((plan) => {
            const current = subscribed && plan.level === access.level;
            // DEC-120 : après la coupure, tous les niveaux se choisissent (descendre de niveau).
            const live =
              access.subscription_state === 'active' || access.subscription_state === 'grace';
            const included = live && access.level !== null && plan.level < access.level;
            const option = options[plan.level];
            const downgradeOn = option?.kind === 'downgrade' ? option.starts_at : null;
            // DEC-138 : pas de descente avant 3 mois d'abonnement payé.
            const lockedUntil = option?.allowed === false ? (option.available_from ?? null) : null;
            return (
              <li
                key={plan.level}
                className={[styles.plan, current && styles.current, included && styles.included]
                  .filter(Boolean)
                  .join(' ')}
                aria-current={current ? 'true' : undefined}
              >
                {current && <span className={styles.badge}>Votre abonnement</span>}
                <h2 className={styles.planName}>Niveau {plan.level}</h2>
                <p className={styles.price}>
                  <strong>{formatXof(plan.price_xof)}</strong>
                  <span> / mois</span>
                </p>
                <ul className={styles.features}>
                  <li>
                    {plan.min_commission_xof
                      ? `Produits avec une commission minimale de ${formatXof(plan.min_commission_xof)} par vente`
                      : 'Tout le catalogue, partenariat et investissement'}
                  </li>
                  {plan.level === 2 && <li>Tous les produits du niveau 1</li>}
                  {plan.level > 2 && <li>Tous les produits des niveaux 1 à {plan.level - 1}</li>}
                  <li>Photos et vidéos prêtes à partager</li>
                  <li>Aucun frais par commande</li>
                </ul>
                {!lockedUntil && <OptionLine option={option} />}
                {lockedUntil ? (
                  <p className={styles.includedText}>
                    Possible à partir du {formatDate(lockedUntil)} (3 mois minimum)
                  </p>
                ) : (
                  <PlanAction
                    current={current}
                    included={included && !downgradeOn}
                    href={
                      current
                        ? renewUrl(me, plan.level)
                        : chooseLevelUrl(
                            me,
                            plan.level,
                            subscribed,
                            option?.kind === 'upgrade'
                              ? ` (${formatXof(option.amount_due_xof)} à payer aujourd’hui)`
                              : '',
                          )
                    }
                    label={
                      current
                        ? 'Renouveler'
                        : downgradeOn
                          ? `Passer au Niveau ${plan.level} le ${formatDay(downgradeOn)}`
                          : subscribed
                            ? `Passer au Niveau ${plan.level}`
                            : 'Choisir ce niveau'
                    }
                    busy={paying === plan.level}
                    onPay={
                      access.online_payment
                        ? () => {
                            setPaying(plan.level);
                            setPayError(undefined);
                            startCheckout(plan.level)
                              .then(({ checkout_url }) => window.location.assign(checkout_url))
                              .catch(() => {
                                setPaying(null);
                                setPayError(
                                  'Le paiement en ligne est indisponible pour le moment. Réessayez ou écrivez-nous sur WhatsApp.',
                                );
                              });
                          }
                        : undefined
                    }
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}

      <History rows={history} />

      <p className={styles.note}>
        {access.online_payment
          ? 'Paiement sécurisé par Bictorys : Wave, Orange Money ou carte. Votre abonnement s’active dès le paiement confirmé.'
          : 'Pour l’instant, votre abonnement est activé par notre équipe : le bouton vous ouvre une conversation WhatsApp avec votre demande.'}
      </p>
    </div>
  );
}

/** DEC-130 : ce que le vendeur paie, et quand le niveau change. */
function OptionLine({ option }: { option: LevelOption | undefined }) {
  if (!option) return null;
  if (option.kind === 'upgrade') {
    return (
      <p className={styles.due}>
        <strong>{formatXof(option.amount_due_xof)} aujourd’hui</strong>
        {option.ends_at && ` : la différence jusqu’au ${formatDate(option.ends_at)}`}, puis{' '}
        {formatXof(option.monthly_price_xof)} par mois. Le niveau change tout de suite.
      </p>
    );
  }
  if (option.kind === 'downgrade' && option.starts_at) {
    return (
      <p className={styles.due}>
        Vous gardez votre niveau actuel jusqu’au {formatDate(option.starts_at)}, puis{' '}
        {formatXof(option.monthly_price_xof)} par mois.
      </p>
    );
  }
  if (option.kind === 'renew' && option.starts_at) {
    return <p className={styles.due}>Le nouveau mois démarre le {formatDate(option.starts_at)}.</p>;
  }
  return null;
}

function StatusLine({ access }: { access: Access }) {
  if (access.subscription_state === 'trial') {
    return (
      <p className={styles.muted}>
        Niveau 1 offert jusqu’à votre première vente, commission comprise. Ensuite, choisissez un
        abonnement pour continuer.
      </p>
    );
  }
  if (access.subscription_state === 'none') {
    return (
      <p className={styles.muted}>Choisissez un niveau pour voir le catalogue et commander.</p>
    );
  }
  if (access.subscription_state === 'grace' && access.grace_until) {
    return (
      <p className={styles.muted}>
        Arrivé à échéance. Vous pouvez encore commander jusqu’au {formatDate(access.grace_until)}.
      </p>
    );
  }
  if (access.subscription_state === 'expired') {
    return (
      <p className={styles.muted}>
        {access.ends_at ? `Terminé le ${formatDate(access.ends_at)}. ` : ''}Votre catalogue reste
        visible, les commandes sont bloquées.
      </p>
    );
  }
  return access.ends_at ? (
    <p className={styles.muted}>Actif jusqu’au {formatDate(access.ends_at)}.</p>
  ) : null;
}

function PlanAction({
  current,
  included,
  href,
  label,
  busy = false,
  onPay,
}: {
  current: boolean;
  included: boolean;
  href: string | null;
  label: string;
  busy?: boolean;
  /** DEC-124 : paiement en ligne ; sinon, le lien WhatsApp. */
  onPay?: (() => void) | undefined;
}) {
  if (included) return <p className={styles.includedText}>Inclus dans votre niveau</p>;
  if (onPay) {
    return (
      <button
        type="button"
        className={current ? styles.actionSecondary : styles.action}
        aria-busy={busy}
        disabled={busy}
        onClick={onPay}
      >
        {busy ? 'Ouverture du paiement…' : label}
      </button>
    );
  }
  if (!href) return null;
  return (
    <a
      className={current ? styles.actionSecondary : styles.action}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
    </a>
  );
}

const ROW_STATUS: Record<SubscriptionRow['status'], string> = {
  active: 'En cours',
  expired: 'Terminé',
  pending: 'En attente de paiement',
  cancelled: 'Annulé',
};

/** Historique de facturation : chaque période d'abonnement et son paiement (comme un SaaS). */
function History({ rows }: { rows: SubscriptionRow[] | null }) {
  if (rows === null) return null;
  return (
    <Card>
      <h2 className={styles.historyTitle}>Historique</h2>
      {rows.length === 0 ? (
        <p className={styles.muted}>Aucun abonnement pour le moment.</p>
      ) : (
        <ul className={styles.history}>
          {rows.map((row, i) => {
            const paid = row.payments.at(-1);
            return (
              <li key={`${row.level}-${row.starts_at ?? i}`} className={styles.historyRow}>
                <div>
                  <strong>Niveau {row.level}</strong>
                  <span className={styles.muted}>
                    {row.starts_at && row.ends_at
                      ? `Du ${formatDate(row.starts_at)} au ${formatDate(row.ends_at)}`
                      : ROW_STATUS[row.status]}
                  </span>
                </div>
                <div className={styles.historyRight}>
                  <strong>{formatXof(paid?.amount_xof ?? row.price_xof)}</strong>
                  <span className={styles.muted}>
                    {paid ? providerLabel(paid.provider) : ''}
                    {paid ? ' · ' : ''}
                    {ROW_STATUS[row.status]}
                  </span>
                  {paid?.receipt_number && (
                    <Link
                      to={`/app/abonnement/recu/${paid.receipt_number}`}
                      className={styles.receiptLink}
                    >
                      Reçu
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
