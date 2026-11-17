import type { OrderItem } from '../orders/api';
import styles from './Admin.module.css';

type Props = {
  items: OrderItem[];
  kept: Record<string, number>;
  onChange: (productId: string, quantity: number) => void;
};

/** Quantité gardée par le client, ligne par ligne (DEC-43). Grands boutons pour le téléphone. */
export function KeptEditor({ items, kept, onChange }: Props) {
  return (
    <ul className={styles.keptList}>
      {items.map((item) => {
        const value = kept[item.product_id] ?? item.quantity;
        return (
          <li key={item.product_id}>
            <span className={styles.keptName}>
              <strong>{item.product_name}</strong>
              <small>
                commandé : {item.quantity} · gardé : {value}
                {value === 0 ? ' (refusé)' : ''}
              </small>
            </span>
            <span className={styles.stepper}>
              <button
                type="button"
                disabled={value <= 0}
                aria-label={`Un de moins gardé : ${item.product_name}`}
                onClick={() => onChange(item.product_id, value - 1)}
              >
                −
              </button>
              <span aria-live="polite">{value}</span>
              <button
                type="button"
                disabled={value >= item.quantity}
                aria-label={`Un de plus gardé : ${item.product_name}`}
                onClick={() => onChange(item.product_id, value + 1)}
              >
                +
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
