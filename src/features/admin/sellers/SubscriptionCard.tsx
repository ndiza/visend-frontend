import { useCallback, useEffect, useState } from 'react';

import { ApiError } from '../../../shared/api/client';
import { formatDate } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { Card, ChoiceGroup, Notice } from '../../../shared/ui';
import { activateSubscription, fetchPlans, fetchSellerSubscriptions } from '../api';
import type { ActivationInput, Plan, SellerSubscriptions } from '../api';
import styles from '../Admin.module.css';
import { ConfirmAction } from '../Confirm';
import { PAYMENT_METHODS, paymentMethodLabel, SUBSCRIPTION_STATES } from '../subscriptionText';
import { cashReference, referenceProblem } from './paymentReference';

/**
 * SC-39 : activer ou prolonger un abonnement à la main, en attendant Bictorys (DEC-71).
 * Le montant est toujours calculé par la plateforme, jamais à l'écran.
 * DEC-168 (comme les abonnements Claude d'Anthropic) : une montée prend effet tout de suite,
 * jusqu'à la même échéance, au prorata de la différence (« Montée immédiate ») ; une descente
 * commence à la fin de la période déjà payée, le niveau actuel gardé jusque-là (« À la
 * suite »). Le montant et les dates viennent du serveur (options), jamais d'un calcul à
 * l'écran.
 */
export function SubscriptionCard({
  sellerId,
  sellerName = '',
  onChange,
}: {
  sellerId: string;
  sellerName?: string;
  onChange: () => void;
}) {
  const [data, setData] = useState<SellerSubscriptions | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [level, setLevel] = useState('1');
  const [months, setMonths] = useState('1');
  const [start, setStart] = useState<ActivationInput['start']>('now');
  const [method, setMethod] = useState<ActivationInput['method']>('wave');
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();

  const load = useCallback(() => {
    fetchSellerSubscriptions(sellerId)
      .then((result) => {
        setData(result);
        // Relecture du 08/12 (bloquant 3) : le renouvellement du niveau en cours est le cas
        // par défaut, jamais une descente accidentelle vers le Niveau 1.
        setLevel(String(result.current.level ?? 1));
      })
      .catch(() => setData(null));
  }, [sellerId]);

  useEffect(() => {
    load();
    fetchPlans()
      .then(setPlans)
      .catch(() => setPlans([]));
  }, [load]);

  const plan = plans.find((p) => String(p.level) === level);
  const canExtend = data?.current.state === 'active' || data?.current.state === 'grace';
  const option = data?.options?.find((o) => String(o.level) === level);
  // DEC-168 : s'aligne directement sur ce que renvoie le serveur (`option.kind`) — pendant le
  // délai de grâce (DEC-124), l'état est « grace » mais aucune période payée n'est en cours :
  // le serveur renvoie alors `kind: "new"` pour tout niveau, comme pour un vendeur coupé.
  const isUpgrade = option?.kind === 'upgrade';
  const isDowngrade = option?.kind === 'downgrade';
  // Relecture du 12/12 (bloquant 5) : `kind: "renew"` n'existe que pour une période déjà en
  // cours (le serveur refuse « Aujourd'hui » dans ce cas : jours perdus ou double paiement) —
  // seule « À la suite » reste proposée.
  const isSameLevelLive = option?.kind === 'renew';
  // Relecture du 12/12 (bloquant 4) : pendant le délai de grâce, « À la suite » vers un autre
  // niveau casserait (échéance déjà passée) — le serveur l'exige « Aujourd'hui ».
  const inGraceForOtherLevel =
    data?.current.state === 'grace' &&
    data.current.level !== null &&
    Number(level) !== data.current.level;
  const startOptions = [
    ...(isSameLevelLive ? [] : [{ value: 'now' as const, label: 'Aujourd’hui' }]),
    ...(inGraceForOtherLevel ? [] : [{ value: 'after_current' as const, label: 'À la suite' }]),
  ];
  // DEC-168 : une montée commence toujours tout de suite, au prorata ; une descente commence
  // toujours à la fin de la période déjà payée. Rien d'autre n'est proposé pour ces deux cas ;
  // sinon (renouvellement, premier abonnement, reprise après coupure), le choix de l'admin,
  // limité à ce que le serveur accepterait (``startOptions``).
  const effectiveStart: ActivationInput['start'] = isUpgrade
    ? 'upgrade'
    : isDowngrade
      ? 'after_current'
      : startOptions.some((o) => o.value === start)
        ? start
        : (startOptions[0]?.value ?? 'now');

  async function activate(reference = '') {
    setError(undefined);
    setDone(undefined); // relecture du 22/12 (B-8) : jamais le succès et l'échec ensemble
    try {
      const result = await activateSubscription(sellerId, {
        level: Number(level),
        months: Number(months),
        start: effectiveStart,
        method,
        reference,
      });
      setData(result);
      const latest = result.history[0];
      setDone(
        latest
          ? `Abonnement niveau ${latest.level} enregistré : ${formatXof(latest.price_xof)}, jusqu’au ${latest.ends_at ? formatDate(latest.ends_at) : '—'}.`
          : 'Abonnement enregistré.',
      );
      onChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'L’activation n’a pas abouti.');
    }
  }

  return (
    <Card>
      <h2 className={styles.cardTitle}>Abonnement</h2>
      {data && (
        <p className={styles.muted}>
          {data.current.level !== null ? `Niveau ${data.current.level} · ` : ''}
          {SUBSCRIPTION_STATES[data.current.state] ?? data.current.state}
          {data.current.ends_at && ` · jusqu’au ${formatDate(data.current.ends_at)}`}
        </p>
      )}
      {done && <Notice tone="success" title={done} />}
      {error && <Notice tone="danger" title={error} />}

      <div className={styles.fields}>
        <label className={styles.group}>
          <span className={styles.muted}>Niveau</span>
          <select
            className={styles.select}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          >
            {plans.map((p) => (
              <option key={p.level} value={p.level}>
                Niveau {p.level} · {formatXof(p.price_xof)} par mois
              </option>
            ))}
          </select>
        </label>
        {!isUpgrade && (
          <label className={styles.group}>
            <span className={styles.muted}>Durée</span>
            <select
              className={styles.select}
              value={months}
              onChange={(e) => setMonths(e.target.value)}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} mois
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!isUpgrade && !isDowngrade && (
        <ChoiceGroup
          legend="Début"
          name="start"
          value={effectiveStart}
          onChange={setStart}
          options={startOptions}
        />
      )}
      {isUpgrade && option?.ends_at && (
        <Notice tone="warning" title="Montée immédiate">
          Prend effet tout de suite, jusqu’à l’échéance actuelle ({formatDate(option.ends_at)}). Le
          vendeur paie seulement la différence pour le temps restant :{' '}
          {formatXof(option.amount_due_xof)}. La durée choisie ci-dessus ne s’applique pas.
        </Notice>
      )}
      {isDowngrade && option?.starts_at && (
        <Notice tone="warning" title="Descente de niveau">
          Le niveau actuel du vendeur reste actif jusqu’au {formatDate(option.starts_at)} ; le
          Niveau {level} commence ensuite, au prix plein, pour la durée choisie. Rien n’est remplacé
          ni perdu.
        </Notice>
      )}
      {effectiveStart === 'after_current' && !isDowngrade && !canExtend && (
        <p className={styles.late}>
          Aucune période en cours à prolonger : choisissez « Aujourd’hui ».
        </p>
      )}
      <ChoiceGroup
        legend="Payé par"
        name="method"
        value={method}
        onChange={setMethod}
        options={Object.entries(PAYMENT_METHODS).map(([value, label]) => ({
          value: value as ActivationInput['method'],
          label,
        }))}
      />
      <ConfirmAction
        label="Activer ou prolonger"
        question={
          <p>
            {isUpgrade ? (
              <>Montée immédiate au niveau {level}, au prorata de la différence.</>
            ) : (
              <>
                {months} mois au niveau {level}
                {plan ? ` (${formatXof(plan.price_xof)} par mois)` : ''}, début :{' '}
                {isDowngrade
                  ? 'à la fin de la période déjà payée'
                  : effectiveStart === 'now'
                    ? 'aujourd’hui'
                    : 'à la suite de la période en cours'}
                .
              </>
            )}{' '}
            Payé par {PAYMENT_METHODS[method]}. Le montant total est calculé par la plateforme.
          </p>
        }
        reasonLabel="Identifiant de la transaction"
        reasonHint={
          method === 'cash'
            ? 'Référence unique proposée pour ce paiement en espèces (modifiable).'
            : 'Sur le SMS Wave ou Orange Money du paiement, par exemple « MP241228.1530.A12345 ». Pas seulement « wave ».'
        }
        reasonDefault={method === 'cash' && sellerName ? cashReference(sellerName) : ''}
        validateReason={referenceProblem}
        reasonError="Recopiez l’identifiant de la transaction."
        confirmLabel="Oui, enregistrer"
        onConfirm={activate}
      />

      {data && data.history.length > 0 && (
        <>
          <h3 className={styles.groupTitle}>Historique</h3>
          <ol className={styles.journal}>
            {data.history.map((h, i) => (
              <li key={`${h.created_at}-${i}`}>
                <strong>
                  Niveau {h.level} · {formatXof(h.price_xof)}
                </strong>
                <span>
                  {h.status === 'replaced'
                    ? `Remplacée${h.replaced_at ? ` le ${formatDate(h.replaced_at)}` : ''}`
                    : `${h.starts_at ? formatDate(h.starts_at) : '—'} → ${h.ends_at ? formatDate(h.ends_at) : '—'}`}
                </span>
                {h.payments.map((p) => (
                  <small key={p.reference}>
                    {paymentMethodLabel(p.provider)} · réf. {p.reference}
                  </small>
                ))}
              </li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}
