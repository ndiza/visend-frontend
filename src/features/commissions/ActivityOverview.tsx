import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { Card } from '../../shared/ui';
import { CommissionChart } from '../home/CommissionChart';
import home from '../home/HomePage.module.css';
import { fetchOrderCounts, fetchSellerIndicators } from '../seller/api';
import type { OrderCount, SellerIndicators } from '../seller/api';

const percent = (value: number | null, delivered: number, attempted: number, none: string) =>
  value === null ? none : `${value} % (${delivered} sur ${attempted})`;

/**
 * Haut de « Mon activité » (DEC-114) : chiffres clés du vendeur, graphique de ses commissions
 * (jour, semaine, mois, année) et commandes par étape. Les montants viennent de l'API.
 */
export function ActivityOverview() {
  const [stats, setStats] = useState<SellerIndicators | null>(null);
  const [orders, setOrders] = useState<OrderCount[] | null>(null);

  useEffect(() => {
    fetchSellerIndicators()
      .then(setStats)
      .catch(() => setStats(null));
    fetchOrderCounts()
      .then(setOrders)
      .catch(() => setOrders([]));
  }, []);

  const totalOrders = orders?.reduce((sum, o) => sum + o.count, 0) ?? 0;
  const days = stats?.subscription_days_left ?? 0;

  return (
    <>
      <ul className={home.kpis} aria-label="Chiffres clés">
        <li className={`${home.kpi} ${home.kpiStrong}`}>
          <span>Commandes ce mois-ci</span>
          <strong>{stats ? stats.orders_this_month : '…'}</strong>
        </li>
        <li className={home.kpi}>
          <span>Livraisons réussies (30 j)</span>
          <strong>
            {stats
              ? stats.last_30_days_success_percent === null
                ? '—'
                : `${stats.last_30_days_success_percent} %`
              : '…'}
          </strong>
        </li>
        <li className={home.kpi}>
          <span>Livraisons réussies (total)</span>
          <strong>
            {stats
              ? stats.delivery_success_percent === null
                ? '—'
                : `${stats.delivery_success_percent} %`
              : '…'}
          </strong>
        </li>
        <li className={home.kpi}>
          <span>Abonnement</span>
          <strong>
            {stats
              ? days > 0
                ? `${days} jour${days > 1 ? 's' : ''} restant${days > 1 ? 's' : ''}`
                : '—'
              : '…'}
          </strong>
        </li>
      </ul>

      <div className={home.activityGrid}>
        <CommissionChart />
        <div className={home.side}>
          {stats && (
            <Card>
              <span className={home.eyebrow}>Mes livraisons</span>
              <dl className={home.moneyRows}>
                <div>
                  <dt>Livraisons réussies (30 derniers jours)</dt>
                  <dd>
                    {percent(
                      stats.last_30_days_success_percent,
                      stats.last_30_days_delivered,
                      stats.last_30_days_attempted,
                      'Pas de livraison',
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Livraisons réussies (depuis le début)</dt>
                  <dd>
                    {percent(
                      stats.delivery_success_percent,
                      stats.orders_delivered,
                      stats.orders_attempted,
                      'Pas encore de livraison',
                    )}
                  </dd>
                </div>
              </dl>
            </Card>
          )}

          <section className={home.orders} aria-labelledby="orders-title">
            <div className={home.sectionHead}>
              <h2 id="orders-title">Mes commandes</h2>
              {totalOrders > 0 && <Link to="/app/commandes">Tout voir</Link>}
            </div>
            {orders === null ? (
              <p className={home.muted} role="status">
                Chargement…
              </p>
            ) : orders.length === 0 ? (
              <Card>
                <p className={home.empty}>Aucune commande pour le moment.</p>
              </Card>
            ) : (
              <ul className={home.steps}>
                {orders.map((step) => (
                  <li key={step.status}>
                    <Link to={`/app/commandes?etape=${step.status}`}>
                      <span>{step.label}</span>
                      <span className={home.count}>{step.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
