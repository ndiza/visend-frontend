import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDate } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Card, Notice } from '../../shared/ui';
import { fetchPublicHome } from '../public/api';
import { PlanCards } from '../public/blocks';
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

/** DEC-178 : montants de l'étape de confirmation, calculés par le serveur. */
interface ConfirmState {
  level: number;
  dueXof: number;
  feeXof: number;
  totalXof: number;
}

/**
 * Mon abonnement : tous les niveaux, celui du vendeur mis en avant (comme les autres SaaS).
 * Prix et niveau viennent de l'API ; aucune règle côté client (DEC-21, DEC-23 : un niveau
 * ouvre les produits dont la commission va jusqu'à son prix, et ceux des niveaux inférieurs).
 * Paiement en ligne (SasPay, DEC-154) quand il est configuré, sinon WhatsApp (DEC-94).
 * Changer de niveau (DEC-168, comme les abonnements Claude d'Anthropic) : monter prend effet
 * tout de suite, jusqu'à la même échéance ; on ne paie que la différence pour le temps restant.
 * Descendre prend effet à la fin de la période déjà payée : le niveau actuel est gardé
 * jusque-là, jamais de jours perdus. Les montants et dates viennent du serveur
 * (/seller/subscriptions/options), jamais d'un calcul à l'écran.
 * Relecture du 12/12 : tant que l'abonnement est actif, chaque niveau inférieur est marqué
 * « Inclus dans votre niveau » (``isIncluded``) avec, quand le serveur propose une descente
 * (``kind: "downgrade"``), un bouton « Passer au Niveau X à la fin de mon mois » : le
 * vendeur paie aujourd'hui le mois du niveau inférieur, qui commence à la fin de sa période
 * payée (DEC-168, comme les abonnements Claude d'Anthropic).
 * DEC-178 : au clic sur « Payer », une étape de confirmation affiche le prix, les frais de
 * paiement MoneyFusion (calculés par le serveur, jamais à l'écran) et le total, avant la
 * redirection vers le paiement.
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
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [checkingLevel, setCheckingLevel] = useState<number | null>(null);

  // DEC-178 : ce que coûte chaque niveau (et ses frais de paiement) peut changer entre deux
  // affichages (une montée vient d'être activée, le réglage des frais a changé…) : toujours
  // relu au serveur, jamais mémorisé plus longtemps que nécessaire, jamais inventé ici.
  const loadOptions = (): Promise<Record<number, LevelOption>> =>
    fetchLevelOptions()
      .then((rows) => {
        const map: Record<number, LevelOption> = Object.fromEntries(rows.map((o) => [o.level, o]));
        setOptions(map);
        return map;
      })
      .catch(() => {
        setOptions({});
        return {};
      });

  useEffect(() => {
    // DEC-133 : à chaque ouverture de la page (SasPay ne redirige pas toujours vers le site,
    // même après un échec ou une réussite), on demande au serveur de relire l'état chez le
    // prestataire avant d'afficher quoi que ce soit, puis on recharge. Un échec de la relecture
    // n'empêche jamais d'afficher la page ni l'historique.
    const sync = access.online_payment ? syncPayments().catch(() => undefined) : Promise.resolve();
    sync
      .then(() => refreshAccess?.())
      .catch(() => undefined)
      .finally(() => {
        fetchSubscriptionHistory()
          .then(setHistory)
          .catch(() => setHistory([]));
        // DEC-178 : les montants dus (donc les frais) peuvent avoir changé pendant la
        // relecture (ex. un paiement vient d'être activé) : rechargés ici, pas seulement une
        // fois au premier affichage de la page.
        void loadOptions();
      });
    // Une seule fois à l'ouverture de la page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // DEC-120 : après la coupure, tous les niveaux se choisissent (descendre de niveau). Pendant
  // que l'abonnement est actif ou en grâce, un niveau inférieur reste « inclus » : aucun bouton
  // (relecture du 12/12) — utilisé à la fois par la carte (`extra`) et par l'action (`action`).
  const isIncluded = (level: number) => {
    const live = access.subscription_state === 'active' || access.subscription_state === 'grace';
    return live && access.level !== null && level < access.level;
  };

  // DEC-178 : lance réellement le paiement (après confirmation), montant inchangé depuis DEC-124.
  // La boîte de confirmation reste ouverte pendant l'appel (bouton occupé) et affiche l'erreur
  // à cet endroit si le paiement ne démarre pas : jamais refermée toute seule sur un échec.
  const payLevel = (level: number) => {
    setPaying(level);
    setPayError(undefined);
    startCheckout(level)
      .then(({ checkout_url }) => window.location.assign(checkout_url))
      .catch((err: unknown) => {
        setPaying(null);
        setPayError(
          err instanceof ApiError && err.code === 'payment_pending'
            ? err.message
            : 'Le paiement en ligne est indisponible pour le moment. Réessayez ou écrivez-nous sur WhatsApp.',
        );
      });
  };

  // DEC-178 : avant d'ouvrir la confirmation, on relit toujours les options au serveur (un
  // montant dû ou des frais déjà affichés peuvent être périmés). Si la relecture échoue (ou
  // ne connaît pas ce niveau), on n'invente jamais un montant : pas de confirmation, un
  // message d'erreur à la place.
  const openConfirm = (level: number) => {
    setPayError(undefined);
    setCheckingLevel(level);
    void loadOptions().then((fresh) => {
      setCheckingLevel(null);
      const option = fresh[level];
      const complete =
        option !== undefined &&
        [option.amount_due_xof, option.payment_fee_xof, option.total_to_pay_xof].every((n) =>
          Number.isSafeInteger(n),
        );
      if (!option || !complete) {
        setPayError('Impossible d’afficher le montant à payer. Réessayez.');
        return;
      }
      setConfirm({
        level,
        dueXof: option.amount_due_xof,
        feeXof: option.payment_fee_xof,
        totalXof: option.total_to_pay_xof,
      });
    });
  };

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
          Votre abonnement s’active dès que le paiement est confirmé, en général en quelques
          secondes. Rechargez la page si votre niveau n’apparaît pas encore.
        </Notice>
      )}
      {payment === 'echec' && (
        <Notice tone="danger" title="Paiement non abouti">
          Aucun montant n’a été pris. Vous pouvez réessayer ci-dessous.
        </Notice>
      )}
      {/* Pendant la confirmation, une erreur de paiement s'affiche dans la boîte elle-même
          (jamais refermée automatiquement sur un échec) ; sinon ici (ex. options en échec). */}
      {payError && !confirm && <Notice tone="danger" title={payError} />}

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

      {/* Mêmes cartes que la page publique « Tarifs », avec les boutons du vendeur. */}
      {plans && (
        <PlanCards
          plans={plans}
          label="Niveaux d’abonnement"
          current={subscribed ? access.level : null}
          extra={(plan) => {
            const current = subscribed && plan.level === access.level;
            return (
              <>
                {current && <span className={styles.badge}>Votre abonnement</span>}
                <OptionLine option={options[plan.level]} />
              </>
            );
          }}
          action={(plan) => {
            const current = subscribed && plan.level === access.level;
            const included = isIncluded(plan.level);
            const option = options[plan.level];
            const downgrade = option?.kind === 'downgrade';
            return (
              <PlanAction
                current={current}
                included={included}
                downgrade={downgrade}
                href={
                  current
                    ? renewUrl(me, plan.level)
                    : chooseLevelUrl(
                        me,
                        plan.level,
                        subscribed,
                        option && (option.kind === 'upgrade' || downgrade)
                          ? `${downgrade ? ' à la fin de mon mois' : ''} (${formatXof(option.amount_due_xof)} à payer aujourd’hui)`
                          : '',
                      )
                }
                label={
                  current
                    ? 'Renouveler'
                    : downgrade
                      ? `Passer au Niveau ${plan.level} à la fin de mon mois`
                      : subscribed
                        ? `Passer au Niveau ${plan.level}`
                        : 'Choisir ce niveau'
                }
                busy={paying === plan.level || checkingLevel === plan.level}
                busyLabel={checkingLevel === plan.level ? 'Vérification du montant…' : undefined}
                onPay={access.online_payment ? () => openConfirm(plan.level) : undefined}
              />
            );
          }}
        />
      )}

      <History rows={history} />

      <p className={styles.note}>
        {access.online_payment
          ? 'Paiement en ligne sécurisé : Wave, Orange Money ou carte. Les frais de paiement s’ajoutent au prix. Votre abonnement s’active dès le paiement confirmé.'
          : 'Pour l’instant, votre abonnement est activé par notre équipe : le bouton vous ouvre une conversation WhatsApp avec votre demande.'}
      </p>

      {confirm && (
        <PayConfirmDialog
          confirm={confirm}
          busy={paying === confirm.level}
          error={payError}
          onCancel={() => {
            setConfirm(null);
            setPayError(undefined);
          }}
          onConfirm={() => payLevel(confirm.level)}
        />
      )}
    </div>
  );
}

/** DEC-168 : montée au prorata, effet immédiat ; descente au prix plein, à l'échéance (jamais
 * de jours perdus, dans un sens comme dans l'autre). */
function OptionLine({ option }: { option: LevelOption | undefined }) {
  if (!option) return null;
  if (option.kind === 'upgrade' && option.ends_at) {
    return (
      <p className={styles.due}>
        Vous payez seulement la différence jusqu’au {formatDate(option.ends_at)} :{' '}
        {formatXof(option.amount_due_xof)}.
      </p>
    );
  }
  if (option.kind === 'downgrade' && option.starts_at) {
    return (
      <p className={styles.due}>
        Votre niveau actuel reste actif jusqu’au {formatDate(option.starts_at)}, puis le Niveau{' '}
        {option.level} commence. Vous payez {formatXof(option.amount_due_xof)} aujourd’hui.
      </p>
    );
  }
  if (option.kind === 'renew' && option.starts_at) {
    return <p className={styles.due}>Le nouveau mois démarre le {formatDate(option.starts_at)}.</p>;
  }
  return null;
}

/**
 * DEC-178 : étape de confirmation avant de payer en ligne — prix, frais de paiement et total,
 * en format téléphone (plein écran sur mobile). Les montants viennent du serveur ; rien n'est
 * calculé ici.
 */
function PayConfirmDialog({
  confirm,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  confirm: ConfirmState;
  busy: boolean;
  /** DEC-178 : affichée dans la boîte elle-même, qui reste ouverte sur un échec. */
  error?: string | undefined;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className={styles.confirmBackdrop} role="presentation">
      <div
        className={styles.confirmCard}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-pay-title"
      >
        <h2 id="confirm-pay-title" className={styles.historyTitle}>
          Confirmer le paiement
        </h2>
        <dl className={styles.confirmLines}>
          <div>
            <dt>Abonnement</dt>
            <dd>{formatXof(confirm.dueXof)}</dd>
          </div>
          <div>
            <dt>Frais de paiement</dt>
            <dd>{formatXof(confirm.feeXof)}</dd>
          </div>
          <div className={styles.confirmTotal}>
            <dt>Total à payer</dt>
            <dd>{formatXof(confirm.totalXof)}</dd>
          </div>
        </dl>
        {error && <Notice tone="danger" title={error} />}
        <div className={styles.confirmActions}>
          <button
            type="button"
            className={styles.actionSecondary}
            onClick={onCancel}
            disabled={busy}
          >
            Annuler
          </button>
          <button
            type="button"
            className={styles.action}
            aria-busy={busy}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Ouverture du paiement…' : 'Payer'}
          </button>
        </div>
      </div>
    </div>
  );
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
        {access.ends_at ? `Terminé le ${formatDate(access.ends_at)}. ` : ''}Le catalogue et les
        commandes sont fermés jusqu’au renouvellement.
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
  downgrade = false,
  href,
  label,
  busy = false,
  busyLabel,
  onPay,
}: {
  current: boolean;
  included: boolean;
  /** DEC-168 : le serveur propose une descente à la fin de la période payée. */
  downgrade?: boolean;
  href: string | null;
  label: string;
  busy?: boolean;
  /** DEC-178 : « Vérification du montant… » pendant la relecture des options, avant la
   * confirmation ; « Ouverture du paiement… » par défaut (démarrage du paiement lui-même). */
  busyLabel?: string | undefined;
  /** DEC-124 : paiement en ligne ; sinon, le lien WhatsApp. */
  onPay?: (() => void) | undefined;
}) {
  if (included && !downgrade)
    return <p className={styles.includedText}>Inclus dans votre niveau</p>;
  const secondary = current || downgrade;
  const button = renderAction();
  if (!included) return button;
  return (
    <>
      <p className={styles.includedText}>Inclus dans votre niveau</p>
      {button}
    </>
  );

  function renderAction() {
    if (onPay) {
      return (
        <button
          type="button"
          className={secondary ? styles.actionSecondary : styles.action}
          aria-busy={busy}
          disabled={busy}
          onClick={onPay}
        >
          {busy ? (busyLabel ?? 'Ouverture du paiement…') : label}
        </button>
      );
    }
    if (!href) return null;
    return (
      <a
        className={secondary ? styles.actionSecondary : styles.action}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {label}
      </a>
    );
  }
}

const ROW_STATUS: Record<SubscriptionRow['status'], string> = {
  active: 'En cours',
  expired: 'Terminé',
  pending: 'En attente de paiement',
  cancelled: 'Annulé',
  // DEC-168 : période absorbée par une montée de niveau (même durée reprise, rien perdu).
  replaced: 'Remplacée',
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
                    {row.status === 'replaced'
                      ? row.replaced_at
                        ? `Remplacée le ${formatDate(row.replaced_at)}`
                        : ROW_STATUS.replaced
                      : row.starts_at && row.ends_at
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
