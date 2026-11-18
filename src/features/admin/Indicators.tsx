import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';

import { formatDate, formatDayTime } from '../../shared/lib/date';
import { Card } from '../../shared/ui';
import { usePolling } from '../orders/usePolling';
import { fetchAdminIndicators } from './api';
import type { AdminIndicators } from './api';
import styles from './Admin.module.css';
import { MonthCard } from './MonthCard';

/**
 * Indicateurs de l'accueil admin. Les commandes en attente du choix du vendeur depuis plus
 * de 24 h servent à le relancer : l'admin ne choisit pas à sa place.
 */
export function Indicators() {
  const [data, setData] = useState<AdminIndicators | null>(null);

  const load = useCallback(() => {
    fetchAdminIndicators()
      .then(setData)
      .catch(() => undefined); // les files de travail restent affichées
  }, []);

  useEffect(load, [load]);
  usePolling(load);

  if (!data) return null;
  return (
    <>
      {data.awaiting_seller.length > 0 && (
        <Card className={styles.tileAlert}>
          <h2 className={`${styles.cardTitle} ${styles.late}`}>
            Vendeur à relancer : produit manquant sans réponse depuis plus de 24 h
          </h2>
          <ul className={styles.rows}>
            {data.awaiting_seller.map((o) => (
              <li key={o.id} className={styles.row}>
                <span className={styles.rowTop}>
                  <Link className={styles.textLink} to={`/admin/commandes/${o.id}`}>
                    {o.code} · {o.customer_name}
                  </Link>
                  <Link className={styles.textLink} to={`/admin/vendeurs/${o.seller_id}`}>
                    {o.seller}
                  </Link>
                </span>
                <span className={styles.rowMeta}>
                  En attente depuis le {formatDayTime(o.since)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className={styles.detail}>
        <MonthCard month={data.month} />

        <Card>
          <h2 className={styles.cardTitle}>Commandes du jour</h2>
          {data.today_by_status.length === 0 ? (
            <p className={styles.muted}>Aucune commande aujourd’hui.</p>
          ) : (
            <dl className={styles.facts}>
              {data.today_by_status.map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.count}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <Card>
          <h2 className={styles.cardTitle}>Abonnements qui expirent dans 3 jours</h2>
          {data.subscriptions_expiring.length === 0 ? (
            <p className={styles.muted}>Aucun.</p>
          ) : (
            <dl className={styles.facts}>
              {data.subscriptions_expiring.map((s) => (
                <div key={s.seller_id}>
                  <dt>
                    <Link className={styles.textLink} to={`/admin/vendeurs/${s.seller_id}`}>
                      {s.full_name}
                    </Link>{' '}
                    · niveau {s.level}
                  </dt>
                  <dd>{formatDate(s.ends_at)}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <Card>
          <h2 className={styles.cardTitle}>Stock bas (au plus {data.low_stock_threshold})</h2>
          {data.low_stock.length === 0 ? (
            <p className={styles.muted}>Aucun produit publié sous le seuil.</p>
          ) : (
            <dl className={styles.facts}>
              {data.low_stock.map((p) => (
                <div key={p.id}>
                  <dt>
                    <Link className={styles.textLink} to={`/admin/produits/${p.id}`}>
                      {p.name}
                    </Link>
                  </dt>
                  <dd className={p.stock_available === 0 ? styles.late : undefined}>
                    {p.stock_available === 0 ? 'Rupture' : `${p.stock_available} en stock`}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <Card>
          <h2 className={styles.cardTitle}>Taux de refus par vendeur</h2>
          {data.refusal_rates.length === 0 ? (
            <p className={styles.muted}>Aucune livraison tentée pour l’instant.</p>
          ) : (
            <dl className={styles.facts}>
              {data.refusal_rates.map((r) => (
                <div key={r.seller_id}>
                  <dt>
                    <Link className={styles.textLink} to={`/admin/vendeurs/${r.seller_id}`}>
                      {r.full_name}
                    </Link>
                  </dt>
                  <dd>
                    {r.refusal_rate_percent} % ({r.orders_refused} sur {r.orders_attempted})
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      </div>
    </>
  );
}
