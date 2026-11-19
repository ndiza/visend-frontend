import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { formatDate, formatDayTime } from '../../shared/lib/date';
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
import { MonthCard } from './MonthCard';

type QueueKey = Exclude<keyof WorkQueues, 'commissions_due_xof' | 'awaiting_seller_overdue'>;
type Tone = 'green' | 'blue' | 'violet' | 'amber' | 'teal' | 'rose';

/** « À faire » : files de travail, de la plus urgente à la moins urgente. */
const TODO: { key: QueueKey; label: string; to: string; icon: IconName }[] = [
  {
    key: 'orders_to_confirm',
    label: 'Commandes à confirmer',
    to: '/admin/commandes?etape=new',
    icon: 'box',
  },
  {
    key: 'cash_to_confirm',
    label: 'Espèces à confirmer (Dakar)',
    to: '/admin/livraisons',
    icon: 'cash',
  },
  {
    key: 'payments_pending',
    label: 'Paiements attendus hors de Dakar',
    to: '/admin/livraisons/hors-dakar',
    icon: 'phone',
  },
  {
    key: 'commissions_due',
    label: 'Commissions à verser',
    to: '/admin/commissions',
    icon: 'coins',
  },
  { key: 'sellers_to_review', label: 'Vendeurs à valider', to: '/admin/vendeurs', icon: 'user' },
  {
    key: 'refused_returns_pending',
    label: 'Produits refusés attendus au dépôt',
    to: '/admin/livraisons',
    icon: 'return',
  },
];

/** Commandes en cours, étape par étape. */
const PIPELINE: { key: QueueKey; label: string; to: string }[] = [
  { key: 'orders_to_confirm', label: 'À confirmer', to: '/admin/commandes?etape=new' },
  { key: 'orders_to_prepare', label: 'À préparer', to: '/admin/commandes?etape=confirmed' },
  { key: 'orders_to_ship', label: 'À expédier', to: '/admin/commandes?etape=preparing' },
  { key: 'orders_shipping', label: 'En livraison', to: '/admin/livraisons' },
];

/** Couleurs des rayons dans l'anneau (même ordre que la liste). */
const DONUT = ['#0b8a5c', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b'];

/**
 * A1 : tableau de bord admin (DEC-115), organisé comme les consoles de gestion : chiffres
 * clés en couleur avec tendance, graphique et ventes par catégorie, puis le travail du jour,
 * puis les classements en tableaux. Tous les montants viennent de l'API.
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
      .catch(() => undefined);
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
  const sellerMax = Math.max(1, ...(top?.sellers.map((s) => s.sales_xof) ?? []));
  const today = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className={`${styles.page} ${home.page}`}>
      <div className={home.top}>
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
          {(queues.cash_overdue > 0 || (indicators?.awaiting_seller.length ?? 0) > 0) && (
            <div className={home.alerts}>
              {queues.cash_overdue > 0 && (
                <Link to="/admin/livraisons" className={home.alert}>
                  <Icon name="alert" />
                  <strong>{queues.cash_overdue}</strong> remise
                  {queues.cash_overdue > 1 ? 's' : ''} d’espèces en retard de plus de 24 h
                </Link>
              )}
              {indicators?.awaiting_seller.map((o) => (
                <Link key={o.id} to={`/admin/commandes/${o.id}`} className={home.alert}>
                  <Icon name="alert" />
                  Relancer {o.seller} : {o.code}, produit manquant sans réponse depuis le{' '}
                  {formatDayTime(o.since)}
                </Link>
              ))}
            </div>
          )}

          {/* 1. Chiffres clés */}
          <ul className={home.kpis} aria-label="Chiffres du mois">
            <Kpi
              tone="green"
              icon="cash"
              label="Ventes de produits payées"
              value={indicators ? formatXof(indicators.month.sales_xof) : '…'}
              compare={lastMonth ? `Mois dernier : ${formatXof(lastMonth.sales_xof)}` : undefined}
              trend={months?.map((m) => m.sales_xof)}
            />
            <Kpi
              tone="blue"
              icon="box"
              label="Commandes passées"
              value={thisMonth ? String(thisMonth.orders) : '…'}
              compare={lastMonth ? `Mois dernier : ${lastMonth.orders}` : undefined}
              trend={months?.map((m) => m.orders)}
            />
            <Kpi
              tone="violet"
              icon="chart"
              label="Marge du mois"
              value={
                indicators
                  ? indicators.month.margin_xof === null
                    ? 'Prix d’achat manquant'
                    : formatXof(indicators.month.margin_xof)
                  : '…'
              }
            />
            <Kpi
              tone="amber"
              icon="star"
              label="Abonnements encaissés"
              value={indicators ? formatXof(indicators.month.subscriptions_xof) : '…'}
            />
            <Kpi
              tone="teal"
              icon="coins"
              label="Commissions à verser"
              value={formatXof(queues.commissions_due_xof)}
              compare={`${queues.commissions_due} vendeur${queues.commissions_due > 1 ? 's' : ''}`}
              to="/admin/commissions"
            />
          </ul>

          {/* 2. Évolution et catégories */}
          <div className={home.rowWide}>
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
            <Panel title="Ventes par catégorie" hint="Ce mois-ci">
              {!top || top.categories.length === 0 ? (
                <p className={styles.muted}>Aucune vente payée ce mois-ci.</p>
              ) : (
                <Donut items={top.categories} />
              )}
            </Panel>
          </div>

          {/* 3. Travail du jour */}
          <div className={home.row3}>
            <Panel
              title="À faire"
              hint={
                todo.length === 0
                  ? 'Tout est à jour'
                  : `${todo.length} tâche${todo.length > 1 ? 's' : ''}`
              }
            >
              {todo.length === 0 ? (
                <p className={home.allGood}>
                  <Icon name="check" /> Aucune action en attente.
                </p>
              ) : (
                <ul className={home.todoList}>
                  {todo.map((t) => (
                    <li key={t.key}>
                      <Link to={t.to} className={home.todoItem}>
                        <span className={home.todoIcon}>
                          <Icon name={t.icon} />
                        </span>
                        <span className={home.todoLabel}>{t.label}</span>
                        <strong>{queues[t.key]}</strong>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Commandes en cours" hint="Toutes les commandes ouvertes">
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
            </Panel>

            {indicators && <MonthCard month={indicators.month} />}
          </div>

          {/* 4. Classements et stock */}
          <div className={home.row3}>
            <Panel title="Produits les plus vendus" hint="Ce mois-ci">
              {!top || top.products.length === 0 ? (
                <p className={styles.muted}>Aucune vente payée ce mois-ci.</p>
              ) : (
                <table className={home.table}>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Produit</th>
                      <th scope="col">Vendus</th>
                      <th scope="col">Ventes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.products.map((p, i) => (
                      <tr key={p.id}>
                        <td>{i + 1}</td>
                        <td>
                          <Link to={`/admin/produits/${p.id}`}>{p.name}</Link>
                        </td>
                        <td>{p.units}</td>
                        <td>{formatXof(p.sales_xof)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>

            <Panel
              title="Stock bas"
              hint={indicators ? `Seuil : ${indicators.low_stock_threshold}` : undefined}
              tone={indicators && indicators.low_stock.length > 0 ? 'rose' : undefined}
            >
              {!indicators || indicators.low_stock.length === 0 ? (
                <p className={home.allGood}>
                  <Icon name="check" /> Aucun produit sous le seuil.
                </p>
              ) : (
                <table className={home.table}>
                  <thead>
                    <tr>
                      <th scope="col">Produit</th>
                      <th scope="col">Stock</th>
                      <th scope="col">État</th>
                    </tr>
                  </thead>
                  <tbody>
                    {indicators.low_stock.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <Link to={`/admin/produits/${p.id}`}>{p.name}</Link>
                        </td>
                        <td>{p.stock_available}</td>
                        <td>
                          <span
                            className={
                              p.stock_available === 0 ? home.statusCritical : home.statusLow
                            }
                          >
                            {p.stock_available === 0 ? 'Rupture' : 'Bas'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>

            <Panel title="Meilleurs vendeurs" hint="Ce mois-ci">
              {!top || top.sellers.length === 0 ? (
                <p className={styles.muted}>Aucune vente payée ce mois-ci.</p>
              ) : (
                <ul className={home.bars}>
                  {top.sellers.map((s) => (
                    <li key={s.id}>
                      <Link to={`/admin/vendeurs/${s.id}`}>
                        <span className={home.barLabel}>
                          <span>{s.name}</span>
                          <strong>{formatXof(s.sales_xof)}</strong>
                        </span>
                        <Bar percent={Math.round((s.sales_xof / sellerMax) * 100)} />
                        <small className={home.barNote}>
                          {s.orders} commande{s.orders > 1 ? 's' : ''} · commission{' '}
                          {formatXof(s.commissions_xof)}
                        </small>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          {/* 5. Suivi */}
          {indicators && (
            <div className={home.row3}>
              <Panel title="Commandes du jour" hint="Par étape">
                {indicators.today_by_status.length === 0 ? (
                  <p className={styles.muted}>Aucune commande aujourd’hui.</p>
                ) : (
                  <ul className={home.pills}>
                    {indicators.today_by_status.map((r) => (
                      <li key={r.label}>
                        {r.label} <strong>{r.count}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Abonnements qui expirent" hint="Dans 3 jours">
                {indicators.subscriptions_expiring.length === 0 ? (
                  <p className={home.allGood}>
                    <Icon name="check" /> Aucun.
                  </p>
                ) : (
                  <table className={home.table}>
                    <tbody>
                      {indicators.subscriptions_expiring.map((s) => (
                        <tr key={s.seller_id}>
                          <td>
                            <Link to={`/admin/vendeurs/${s.seller_id}`}>{s.full_name}</Link>
                          </td>
                          <td>Niveau {s.level}</td>
                          <td>{formatDate(s.ends_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Panel>
              <Panel title="Taux de refus par vendeur" hint="Colis refusés">
                {indicators.refusal_rates.length === 0 ? (
                  <p className={styles.muted}>Aucune livraison tentée pour l’instant.</p>
                ) : (
                  <table className={home.table}>
                    <tbody>
                      {indicators.refusal_rates.map((r) => (
                        <tr key={r.seller_id}>
                          <td>
                            <Link to={`/admin/vendeurs/${r.seller_id}`}>{r.full_name}</Link>
                          </td>
                          <td>
                            <strong>{r.refusal_rate_percent} %</strong>
                          </td>
                          <td>
                            {r.orders_refused} sur {r.orders_attempted}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Panel>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Panel({
  title,
  hint,
  tone,
  children,
}: {
  title: string;
  hint?: string | undefined;
  tone?: Tone | undefined;
  children: ReactNode;
}) {
  const id = `panel-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section className={`${home.panel} ${tone ? home[tone] : ''}`} aria-labelledby={id}>
      <div className={home.panelHead}>
        <h2 id={id}>{title}</h2>
        {hint && <span>{hint}</span>}
      </div>
      {children}
    </section>
  );
}

/** Carte de chiffre : icône de couleur, valeur, comparaison et mini-courbe des 12 mois. */
function Kpi({
  tone,
  icon,
  label,
  value,
  compare,
  trend,
  to,
}: {
  tone: Tone;
  icon: IconName;
  label: string;
  value: string;
  compare?: string | undefined;
  trend?: number[] | undefined;
  to?: string;
}) {
  const body = (
    <>
      <span className={home.kpiHead}>
        <span>{label}</span>
        <span className={home.kpiIcon}>
          <Icon name={icon} />
        </span>
      </span>
      <strong>{value}</strong>
      {compare && <small>{compare}</small>}
      {trend && trend.length > 1 && <Sparkline values={trend} />}
    </>
  );
  return (
    <li className={`${home.kpi} ${home[tone]}`}>
      {to ? (
        <Link to={to} className={home.kpiLink}>
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const points = values
    .map(
      (v, i) =>
        `${((i / (values.length - 1)) * 100).toFixed(1)},${(28 - (v / max) * 26).toFixed(1)}`,
    )
    .join(' ');
  return (
    <svg className={home.spark} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" />
    </svg>
  );
}

/** Anneau des ventes par catégorie, avec la légende en montants et en parts. */
function Donut({ items }: { items: AdminTop['categories'] }) {
  const total = items.reduce((sum, c) => sum + c.sales_xof, 0) || 1;
  const radius = 15.9155; // circonférence de 100 : les longueurs sont des pourcentages
  const parts = items.map((c) => (c.sales_xof / total) * 100);
  // Chaque part commence là où la précédente s'arrête, en partant du haut (25).
  const offsets = parts.map((_, i) => 25 - parts.slice(0, i).reduce((sum, p) => sum + p, 0));
  return (
    <div className={home.donut}>
      <svg viewBox="0 0 42 42" aria-hidden="true">
        <circle
          cx="21"
          cy="21"
          r={radius}
          fill="none"
          className={home.donutTrack}
          strokeWidth="6"
        />
        {items.map((c, i) => (
          <circle
            key={c.name}
            cx="21"
            cy="21"
            r={radius}
            fill="none"
            stroke={DONUT[i % DONUT.length]}
            strokeWidth="6"
            strokeDasharray={`${parts[i] ?? 0} ${100 - (parts[i] ?? 0)}`}
            strokeDashoffset={offsets[i] ?? 25}
          />
        ))}
      </svg>
      <ul className={home.legend}>
        {items.map((c, i) => (
          <li key={c.name}>
            <svg width="10" height="10" aria-hidden="true">
              <circle cx="5" cy="5" r="5" fill={DONUT[i % DONUT.length]} />
            </svg>
            <span>{c.name}</span>
            <strong>{Math.round((c.sales_xof / total) * 100)} %</strong>
            <small>{formatXof(c.sales_xof)}</small>
          </li>
        ))}
      </ul>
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

type IconName =
  'box' | 'cash' | 'phone' | 'coins' | 'user' | 'return' | 'chart' | 'star' | 'alert' | 'check';

const ICONS: Record<IconName, string> = {
  box: 'M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9',
  cash: 'M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 10v.01M18 14v.01',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM11 18h2',
  coins:
    'M12 4c4.4 0 8 1.6 8 3.5S16.4 11 12 11 4 9.4 4 7.5 7.6 4 12 4ZM4 7.5v4.5c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V7.5M4 12v4.5C4 18.4 7.6 20 12 20s8-1.6 8-3.5V12',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0',
  return: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
  chart: 'M4 20V5m0 15h16M8 16v-5m4 5V8m4 8v-3m4 3v-9',
  star: 'm12 4 2.4 5 5.6.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.6-.8z',
  alert: 'M12 4 2.5 20h19zM12 10v4M12 17v.01',
  check: 'M5 12.5 10 17l9-10',
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={ICONS[name]}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
