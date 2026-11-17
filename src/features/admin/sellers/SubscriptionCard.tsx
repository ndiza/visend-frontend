import { useCallback, useEffect, useState } from 'react';

import { ApiError } from '../../../shared/api/client';
import { formatDate } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { Card, ChoiceGroup, Notice } from '../../../shared/ui';
import { activateSubscription, fetchPlans, fetchSellerSubscriptions } from '../api';
import type { ActivationInput, Plan, SellerSubscriptions } from '../api';
import styles from '../Admin.module.css';
import { ConfirmAction } from '../Confirm';

const STATES: Record<string, string> = {
  active: 'Actif',
  grace: 'Période de grâce',
  expired: 'Expiré',
  none: 'Aucun abonnement',
};
const METHODS: Record<ActivationInput['method'], string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  cash: 'Espèces',
};

/**
 * SC-39 : activer ou prolonger un abonnement à la main, en attendant Bictorys (DEC-71).
 * Le montant (prix du niveau × mois) est calculé par la plateforme, jamais à l'écran.
 */
export function SubscriptionCard({
  sellerId,
  onChange,
}: {
  sellerId: string;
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
      .then(setData)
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

  async function activate(reference = '') {
    setError(undefined);
    try {
      const result = await activateSubscription(sellerId, {
        level: Number(level),
        months: Number(months),
        start,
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
          {STATES[data.current.state] ?? data.current.state}
          {data.current.ends_at && ` · jusqu’au ${formatDate(data.current.ends_at)}`}
        </p>
      )}
      {done && <Notice tone="success" title={done} />}
      {error && <Notice tone="danger" title={error} />}

      <div className={styles.tools}>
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
      </div>
      <ChoiceGroup
        legend="Début"
        name="start"
        value={start}
        onChange={setStart}
        options={[
          { value: 'now', label: 'Aujourd’hui' },
          { value: 'after_current', label: 'À la suite' },
        ]}
      />
      {start === 'after_current' && !canExtend && (
        <p className={styles.late}>
          Aucune période en cours à prolonger : choisissez « Aujourd’hui ».
        </p>
      )}
      <ChoiceGroup
        legend="Payé par"
        name="method"
        value={method}
        onChange={setMethod}
        options={Object.entries(METHODS).map(([value, label]) => ({
          value: value as ActivationInput['method'],
          label,
        }))}
      />
      <ConfirmAction
        label="Activer ou prolonger"
        question={
          <p>
            {months} mois au niveau {level}
            {plan ? ` (${formatXof(plan.price_xof)} par mois)` : ''}, payé par {METHODS[method]},
            début : {start === 'now' ? 'aujourd’hui' : 'à la suite de la période en cours'}. Le
            montant total est calculé par la plateforme.
          </p>
        }
        reasonLabel="Référence du paiement"
        reasonError="Recopiez la référence du paiement."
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
                  {h.starts_at ? formatDate(h.starts_at) : '—'} →{' '}
                  {h.ends_at ? formatDate(h.ends_at) : '—'}
                </span>
                {h.payments.map((p) => (
                  <small key={p.reference}>
                    {p.provider.replace('manual-', '').replace('_', ' ')} · réf. {p.reference}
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
