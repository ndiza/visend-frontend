import { useState } from 'react';

import { ApiError } from '../../../shared/api/client';
import { Card, Notice } from '../../../shared/ui';
import { toDeliver } from '../../orders/orderText';
import type { AdminOrder, Kept } from '../api';
import styles from '../Admin.module.css';
import { ConfirmAction } from '../Confirm';

/**
 * Produit introuvable avant l'expédition (DEC-99). Les exemplaires indiqués ne seront ni
 * livrés ni facturés ; la commande attend ensuite le choix du vendeur.
 */
export function MissingCard({
  order,
  onConfirm,
}: {
  order: AdminOrder;
  onConfirm: (missing: Kept) => Promise<void>;
}) {
  const [missing, setMissing] = useState<Record<string, number>>({});
  const [error, setError] = useState<string>();
  const lines = order.items
    .map((i) => ({ product_id: i.product_id, quantity: missing[i.product_id] ?? 0 }))
    .filter((l) => l.quantity > 0);
  const names = order.items
    .filter((i) => (missing[i.product_id] ?? 0) > 0)
    .map((i) => `${missing[i.product_id]} × ${i.product_name}`)
    .join(', ');

  async function submit() {
    setError(undefined);
    try {
      await onConfirm(lines);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'L’enregistrement n’a pas abouti.');
    }
  }

  return (
    <Card>
      <h2 className={styles.cardTitle}>Produit manquant ?</h2>
      <p className={styles.muted}>
        Indiquez les exemplaires introuvables au dépôt. Le vendeur est prévenu et choisit : envoyer
        le reste ou tout annuler.
      </p>
      {error && <Notice tone="danger" title={error} />}
      <ul className={styles.keptList}>
        {order.items.map((item) => {
          const value = missing[item.product_id] ?? 0;
          const set = (n: number) => setMissing((m) => ({ ...m, [item.product_id]: n }));
          return (
            <li key={item.product_id}>
              <span className={styles.keptName}>
                <strong>{item.product_name}</strong>
                <small>
                  à livrer : {toDeliver(item)} · manquant : {value}
                </small>
              </span>
              <span className={styles.stepper}>
                <button
                  type="button"
                  disabled={value <= 0}
                  aria-label={`Un de moins manquant : ${item.product_name}`}
                  onClick={() => set(value - 1)}
                >
                  −
                </button>
                <span aria-live="polite">{value}</span>
                <button
                  type="button"
                  disabled={value >= toDeliver(item)}
                  aria-label={`Un de plus manquant : ${item.product_name}`}
                  onClick={() => set(value + 1)}
                >
                  +
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {lines.length > 0 && (
        <ConfirmAction
          label="Signaler le manquant"
          variant="secondary"
          question={
            <p>
              Signaler {names} comme introuvable(s) ? Ces exemplaires sortent définitivement du
              stock et la commande attend le choix du vendeur.
            </p>
          }
          confirmLabel="Oui, signaler"
          onConfirm={submit}
        />
      )}
    </Card>
  );
}
