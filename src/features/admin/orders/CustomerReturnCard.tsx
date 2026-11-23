import { useState } from 'react';

import { ApiError } from '../../../shared/api/client';
import { formatXof } from '../../../shared/lib/money';
import { notify } from '../../../shared/ui/notify';
import { Button, Card } from '../../../shared/ui';
import { recordCustomerReturn } from '../api';
import type { AdminOrder } from '../api';
import styles from '../Admin.module.css';

/**
 * DEC-126 : retour client après paiement. L'admin saisit les exemplaires revenus au dépôt ;
 * le serveur remet le stock et annule ou retient la commission. Le remboursement du client se
 * fait hors plateforme, au prix unitaire affiché (aucun calcul d'argent ici).
 */
export function CustomerReturnCard({
  order,
  onDone,
}: {
  order: AdminOrder;
  onDone: (order: AdminOrder) => void;
}) {
  const [open, setOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const returnable = order.items
    .map((i) => ({ ...i, left: (i.quantity_kept ?? 0) - (i.quantity_returned ?? 0) }))
    .filter((i) => i.left > 0);
  if (returnable.length === 0) return null;

  async function submit() {
    const items = Object.entries(quantities)
      .filter(([, q]) => q > 0)
      .map(([product_id, quantity]) => ({ product_id, quantity }));
    if (items.length === 0) return setError('Indiquez au moins un produit rendu.');
    setBusy(true);
    setError(undefined);
    try {
      onDone(await recordCustomerReturn(order.id, items));
      notify('Retour enregistré : stock et commission mis à jour.');
      setOpen(false);
      setQuantities({});
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Enregistrement impossible. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Retour client après paiement
      </Button>
    );
  }

  return (
    <Card>
      <h2 className={styles.cardTitle}>Retour client après paiement</h2>
      <p className={styles.muted}>
        À saisir quand les produits sont revenus au dépôt. La commission de ces produits est
        annulée, ou retenue sur les prochaines si elle est déjà versée.
      </p>
      {returnable.map((item) => (
        <label key={item.product_id} className={styles.selectField}>
          {item.product_name} : {formatXof(item.unit_price_xof)} l’unité (gardés : {item.left})
          <input
            type="number"
            min={0}
            max={item.left}
            inputMode="numeric"
            className={styles.input}
            value={quantities[item.product_id] ?? 0}
            onChange={(e) =>
              setQuantities((q) => ({
                ...q,
                [item.product_id]: Math.max(0, Math.min(item.left, Number(e.target.value) || 0)),
              }))
            }
          />
        </label>
      ))}
      <p className={styles.muted}>Remboursez le client au prix unitaire affiché.</p>
      {error && <p className={styles.late}>{error}</p>}
      <Button aria-busy={busy} onClick={() => void submit()}>
        Enregistrer le retour
      </Button>
      <Button variant="secondary" onClick={() => setOpen(false)}>
        Annuler
      </Button>
    </Card>
  );
}
