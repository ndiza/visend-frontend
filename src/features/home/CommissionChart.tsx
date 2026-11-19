import { formatXof } from '../../shared/lib/money';
import { TimelineChart } from '../charts/TimelineChart';
import { fetchCommissionTimeline } from '../seller/api';

/** « Mon activité » : commissions gagnées par période (montants fournis par l'API). */
export function CommissionChart() {
  return (
    <TimelineChart
      title="Mes commissions"
      totalLabel="gagnées"
      valueLabel="Commissions"
      format={formatXof}
      load={(scale) =>
        fetchCommissionTimeline(scale).then((t) =>
          t.points.map((p) => ({
            start: p.start,
            value: p.amount_xof,
            detail: `${p.orders} commande${p.orders > 1 ? 's' : ''}`,
          })),
        )
      }
    />
  );
}
