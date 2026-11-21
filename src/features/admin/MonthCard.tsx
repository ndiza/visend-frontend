import { formatXof } from '../../shared/lib/money';
import { Card } from '../../shared/ui';
import type { AdminIndicators } from './api';
import styles from './Admin.module.css';

/**
 * Chiffre d'affaires du mois en 3 montants séparés, sans total, et marge. Le transport est
 * reversé au transporteur : ce n'est pas un revenu d’Access Digital Groupe. Une marge n'est jamais affichée
 * si un prix d'achat manque.
 */
export function MonthCard({ month }: { month: AdminIndicators['month'] }) {
  return (
    <Card>
      <h2 className={styles.cardTitle}>Ce mois-ci</h2>
      <dl className={styles.facts}>
        <div>
          <dt>Ventes de produits payées</dt>
          <dd>{formatXof(month.sales_xof)}</dd>
        </div>
        <div>
          <dt>Abonnements</dt>
          <dd>{formatXof(month.subscriptions_xof)}</dd>
        </div>
        <div>
          <dt>Transport encaissé (reversé aux transporteurs)</dt>
          <dd>{formatXof(month.transport_xof)}</dd>
        </div>
        <div>
          <dt>Marge sur les produits livrés et payés</dt>
          <dd className={month.margin_xof === null ? styles.late : undefined}>
            {month.margin_xof === null ? 'Prix d’achat manquant' : formatXof(month.margin_xof)}
          </dd>
        </div>
        <div>
          <dt>Frais de retour payés par Access Digital Groupe</dt>
          <dd>{formatXof(month.return_costs_xof)}</dd>
        </div>
        <div>
          <dt>Retenues récupérées sur les vendeurs</dt>
          <dd>{formatXof(month.deductions_recovered_xof)}</dd>
        </div>
      </dl>
      {month.missing_purchase_price.length > 0 && (
        <p className={styles.muted}>
          Prix d’achat à saisir : {month.missing_purchase_price.join(', ')}.
        </p>
      )}
    </Card>
  );
}
