import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { formatXof } from '../../shared/lib/money';
import { Button } from '../../shared/ui';
import { MANAGE } from '../../layouts/adminNav';
import { logout } from '../auth/api';
import { TimelineChart } from '../charts/TimelineChart';
import { usePolling } from '../orders/usePolling';
import { fetchAdminIndicators, fetchAdminTimeline, fetchAdminTop, fetchWorkQueues } from './api';
import type { AdminIndicators, AdminTimeline, AdminTop, WorkQueues } from './api';
import styles from './Admin.module.css';
import home from './AdminHome.module.css';
import { Indicators } from './Indicators';

type QueueKey = Exclude<keyof WorkQueues, 'commissions_due_xof' | 'awaiting_seller_overdue'>;

/** « À faire » : files de travail, de la plus urgente à la moins urgente. */
const TODO: { key: QueueKey; label: string; to: string }[] = [
  { key: 'orders_to_confirm', label: 'Commandes à confirmer', to: '/admin/commandes?etape=new' },
  { key: 'cash_to_confirm', label: 'Espèces à confirmer (Dakar)', to: '/admin/livraisons' },
  {
    key: 'payments_pending',
    label: 'Paiements attendus hors de Dakar',
    to: '/admin/livraisons/hors-dakar',
  },
  { key: 'commissions_due', label: 'Commissions à verser', to: '/admin/commissions' },
  { key: 'sellers_to_review', label: 'Vendeurs à valider', to: '/admin/vendeurs' },
  {
    key: 'refused_returns_pending',
    label: 'Produits refusés attendus au dépôt',
    to: '/admin/livraisons',
  },
];

/** Commandes en cours, étape par étape (barres). */
const PIPELINE: { key: QueueKey; label: string; to: string }[] = [
  { key: 'orders_to_confirm', label: 'À confirmer', to: '/admin/commandes?etape=new' },
  { key: 'orders_to_prepare', label: 'À préparer', to: '/admin/commandes?etape=confirmed' },
  { key: 'orders_to_ship', label: 'À expédier', to: '/admin/commandes?etape=preparing' },
  { key: 'orders_shipping', label: 'En livraison', to: '/admin/livraisons' },
];

/**
 * A1 : tableau de bord admin (DEC-115), sur le modèle des consoles e-commerce : « À faire »,
 * chiffres du mois, évolution des ventes et des commandes, commandes en cours, produits et
 * vendeurs du mois, puis le détail. Tous les montants viennent de l'API.
 */
export function AdminHomePage() {
  const navigate = useNavigate();
  const [queues, setQueues] = useState<WorkQueues | null>(null);
  const [indicators, setIndicators] = useState<AdminIndicators | null>(null);
  const [months, setMonths] = useState<AdminTimeline['points'] | null>(null);
  const [top, setTop] = useState<AdminTop | null>(null);
  const [metric, setMetric] = useState<'sales' | 'orders'>('sales');
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchWorkQueues()
      .then((q) => {
        setQueues(q);
        setFailed(false);
      })
      .catch(() => setFailed(true));
    fetchAdminIndicators()
      .then(setIndicators)
      .catch(() => undefined); // les files de travail restent affichées
    fetchAdminTimeline('month')
      .then((t) => setMonths(t.points))
      .catch(() => setMonths(null));
    fetchAdminTop()
      .then(setTop)
      .catch(() => setTop(null));
  }, []);

  useEffect(load, [load]);
  usePolling(load);

  const thisMonth = months?.at(-1);
  const lastMonth = months?.at(-2);
  const todo = queues ? TODO.filter((t) => queues[t.key] > 0) : [];
  const pipelineMax = queues ? Math.max(1, ...PIPELINE.map((p) => queues[p.key])) : 1;
  const topMax = Math.max(1, ...(top?.products.map((p) => p.sales_xof) ?? []));
  const today = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <div className={`${styles.page} ${home.page}`}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>Tableau de bord</h1>
          <p className={styles.muted}>{today}</p>
        </div>
        {/* Téléphone seulement : sur ordinateur, ces liens sont dans le menu de gauche. */}
        <button
          type="button"
          className={`${styles.textLink} ${home.phoneOnly}`}
          onClick={() => void logout().finally(() => void navigate('/connexion'))}
        >
          Se déconnecter
        </button>
      </div>

      <nav className={`${styles.chips} ${home.phoneOnly}`} aria-label="Gestion">
        {MANAGE.map((item) => (
          <Link key={item.to} to={item.to} className={home.manageLink}>
            {item.label}
          </Link>
        ))}
      </nav>

      {failed && !queues ? (
        <div className={styles.state}>
          <p>Impossible de charger le tableau de bord.</p>
          <Button variant="secondary" onClick={load}>
            Réessayer
          </Button>
        </div>
      ) : !queues ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : (
        <>
          {queues.cash_overdue > 0 && (
            <Link to="/admin/livraisons" className={`${styles.tile} ${styles.tileAlert}`}>
              <strong className={styles.late}>{queues.cash_overdue}</strong>
              <span className={styles.late}>Remise d’espèces en retard de plus de 24 h</span>
            </Link>
          )}

          <section className={home.todo} aria-labelledby="todo-title">
            <div className={home.sectionHead}>
              <h2 id="todo-title">À faire</h2>
              <span className={styles.muted}>
                {todo.length === 0
                  ? 'Tout est à jour.'
                  : `${todo.length} tâche${todo.length > 1 ? 's' : ''} en attente`}
              </span>
            </div>
            {todo.length > 0 && (
              <ul className={home.todoList}>
                {todo.map((t) => (
                  <li key={t.key}>
                    <Link to={t.to} className={home.todoItem}>
                      <strong>{queues[t.key]}</strong>
                      <span>{t.label}</span>
                      {t.key === 'commissions_due' && (
                        <small>{formatXof(queues.commissions_due_xof)}</small>
                      )}
                      <span className={home.go} aria-hidden="true">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <ul className={home.kpis} aria-label="Chiffres du mois">
            <li className={`${home.kpi} ${home.kpiStrong}`}>
              <span>Ventes de produits payées</span>
              <strong>{indicators ? formatXof(indicators.month.sales_xof) : '…'}</strong>
              {lastMonth && <small>Mois dernier : {formatXof(lastMonth.sales_xof)}</small>}
            </li>
            <li className={home.kpi}>
              <span>Commandes passées</span>
              <strong>{thisMonth ? thisMonth.orders : '…'}</strong>
              {lastMonth && <small>Mois dernier : {lastMonth.orders}</small>}
            </li>
            <li className={home.kpi}>
              <span>Marge du mois</span>
              <strong>
                {indicators
                  ? indicators.month.margin_xof === null
                    ? 'Prix d’achat manquant'
                    : formatXof(indicators.month.margin_xof)
                  : '…'}
              </strong>
            </li>
            <li className={home.kpi}>
              <span>Abonnements encaissés</span>
              <strong>{indicators ? formatXof(indicators.month.subscriptions_xof) : '…'}</strong>
            </li>
          </ul>

          <div className={home.grid}>
            <TimelineChart
              title={metric === 'sales' ? 'Ventes de produits payées' : 'Commandes passées'}
              totalLabel={metric === 'sales' ? 'encaissées' : 'commandes'}
              valueLabel={metric === 'sales' ? 'Ventes' : 'Commandes'}
              reloadKey={metric}
              format={metric === 'sales' ? formatXof : (v) => String(v)}
              load={(scale) =>
                fetchAdminTimeline(scale).then((t) =>
                  t.points.map((p) =>
                    metric === 'sales'
                      ? {
                          start: p.start,
                          value: p.sales_xof,
                          detail: `${p.paid_orders} commande${p.paid_orders > 1 ? 's' : ''} payée${p.paid_orders > 1 ? 's' : ''}`,
                        }
                      : { start: p.start, value: p.orders },
                  ),
                )
              }
              actions={
                <div className={home.metric} role="group" aria-label="Mesure">
                  <button
                    type="button"
                    aria-pressed={metric === 'sales'}
                    onClick={() => setMetric('sales')}
                  >
                    Ventes
                  </button>
                  <button
                    type="button"
                    aria-pressed={metric === 'orders'}
                    onClick={() => setMetric('orders')}
                  >
                    Commandes
                  </button>
                </div>
              }
            />

            <section className={home.card} aria-labelledby="pipeline-title">
              <h2 id="pipeline-title" className={home.cardTitle}>
                Commandes en cours
              </h2>
              <ul className={home.bars}>
                {PIPELINE.map((p) => (
                  <li key={p.key}>
                    <Link to={p.to}>
                      <span className={home.barLabel}>
                        <span>{p.label}</span>
                        <strong>{queues[p.key]}</strong>
                      </span>
                      <Bar percent={Math.round((queues[p.key] / pipelineMax) * 100)} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className={home.duo}>
            <section className={home.card} aria-labelledby="top-products">
              <h2 id="top-products" className={home.cardTitle}>
                Produits les plus vendus ce mois-ci
              </h2>
              {!top || top.products.length === 0 ? (
                <p className={styles.muted}>Aucune vente payée ce mois-ci.</p>
              ) : (
                <ol className={home.ranking}>
                  {top.products.map((p) => (
                    <li key={p.id}>
                      <Link to={`/admin/produits/${p.id}`} className={home.rankName}>
                        {p.name}
                      </Link>
                      <span className={home.rankValue}>
                        {formatXof(p.sales_xof)} · {p.units} vendu{p.units > 1 ? 's' : ''}
                      </span>
                      <Bar percent={Math.round((p.sales_xof / topMax) * 100)} />
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className={home.card} aria-labelledby="top-sellers">
              <h2 id="top-sellers" className={home.cardTitle}>
                Meilleurs vendeurs ce mois-ci
              </h2>
              {!top || top.sellers.length === 0 ? (
                <p className={styles.muted}>Aucune vente payée ce mois-ci.</p>
              ) : (
                <ol className={home.ranking}>
                  {top.sellers.map((s) => (
                    <li key={s.id}>
                      <Link to={`/admin/vendeurs/${s.id}`} className={home.rankName}>
                        {s.name}
                      </Link>
                      <span className={home.rankValue}>
                        {formatXof(s.sales_xof)} · {s.orders} commande{s.orders > 1 ? 's' : ''} ·
                        commission {formatXof(s.commissions_xof)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {indicators && <Indicators data={indicators} />}
        </>
      )}
    </div>
  );
}

/** Barre de proportion en SVG (la politique de sécurité interdit les styles en ligne). */
function Bar({ percent }: { percent: number }) {
  const width = Math.max(percent, percent > 0 ? 3 : 0);
  return (
    <svg className={home.bar} viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
      <rect className={home.barTrack} x="0" y="0" width="100" height="8" rx="4" />
      <rect className={home.barFill} x="0" y="0" width={width} height="8" rx="4" />
    </svg>
  );
}
