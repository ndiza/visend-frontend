import styles from './Orders.module.css';

/** Couleur d'une étape (présentation seulement) : le libellé vient toujours de l'API. */
const TONE: Record<string, string | undefined> = {
  delivered: styles.toneWait,
  awaiting_seller: styles.toneBad,
  paid: styles.toneGood,
  commission_paid: styles.toneGood,
  cancelled: styles.toneBad,
  delivery_failed: styles.toneBad,
  returned: styles.toneBad,
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return <span className={`${styles.badge} ${TONE[status] ?? styles.toneNeutral}`}>{label}</span>;
}
