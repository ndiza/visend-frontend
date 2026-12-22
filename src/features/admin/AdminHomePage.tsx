import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { formatDate, formatDayTime } from '../../shared/lib/date';
import { formatXof, formatXofParts } from '../../shared/lib/money';
import { Button } from '../../shared/ui';
import { fetchMe, logout } from '../auth/api';
import dash from '../home/Dashboard.module.css';
import { IconSticker, ParcelSticker } from '../public/Stickers';
import type { IconName as PublicIconName } from '../public/icons';
import { TimelineChart } from '../charts/TimelineChart';
import { usePolling } from '../orders/usePolling';
import { fetchAdminIndicators, fetchAdminTimeline, fetchAdminTop, fetchWorkQueues } from './api';
import type { AdminIndicators, AdminTimeline, AdminTop, WorkQueues } from './api';
import styles from './Admin.module.css';
import home from './AdminHome.module.css';
import { MonthCard } from './MonthCard';
import { useIsStaff } from './role';
import { StaffHomePage } from './StaffHomePage';
import { usePageTitle } from '../../shared/lib/usePageTitle';

type QueueKey = Exclude<
  keyof WorkQueues,
  'commissions_due_xof' | 'awaiting_seller_overdue' | 'pending_appeals'
>;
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
  { key: 'disputes_open', label: 'Litiges à traiter', to: '/admin/litiges', icon: 'alert' },
];

/** Couleurs des rayons dans l'anneau (même ordre que la liste). */
/*
 * Relecture du 22/12 : la charte « Halo » n'a qu'un accent (vert) et interdit bleu, violet,
 * rose et orange comme couleurs de marque. Gamme verte et neutre, assez distincte pour
 * plusieurs séries (PROPOSITION du 20/11, reprise faute de décision contraire du fondateur).
 */
const DONUT = ['#0b8a5c', '#2ec48c', '#08704b', '#7ee2b4', '#8f958f', '#b9beb8', '#3b403c'];

/**
 * A1 : tableau de bord admin (DEC-115, allégé à la demande du fondateur) : chiffres clés en
 * couleur avec tendance, graphique et ventes par catégorie, puis À faire, stock bas,
 * abonnements qui expirent et taux de refus ; le détail financier du mois est replié.
 * Tous les montants viennent de l'API.
 */
export function AdminHomePage() {
  usePageTitle('Tableau de bord');
  // DEC-156 : un employé a son propre accueil, sans aucun chiffre financier.
  return useIsStaff() ? <StaffHomePage /> : <AdminDashboard />;
}

function AdminDashboard() {
  const navigate = useNavigate();
  const [queues, setQueues] = useState<WorkQueues | null>(null);
  const [indicators, setIndicators] = useState<AdminIndicators | null>(null);
  const [months, setMonths] = useState<AdminTimeline['points'] | null>(null);
  const [top, setTop] = useState<AdminTop | null>(null);
  const [metric, setMetric] = useState<'sales' | 'orders'>('sales');
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    fetchMe()
      .then((me) => setName(me.full_name || me.username))
      .catch(() => undefined);
  }, []);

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
  // DEC-163 (A-10) : absent de la réponse pour l'employé (déjà filtré côté serveur).
  const pendingAppeals = queues?.pending_appeals ?? [];
  const today = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  // B7 : nombre et unité (« F CFA ») séparés, pour que le retour à la ligne se fasse entre les
  // deux sur un petit écran, jamais au milieu du nombre ou de l'unité.
  const salesParts = indicators ? formatXofParts(indicators.month.sales_xof) : null;
  const marginParts =
    indicators && indicators.month.margin_xof !== null
      ? formatXofParts(indicators.month.margin_xof)
      : null;
  const commissionsParts = queues ? formatXofParts(queues.commissions_due_xof) : null;

  return (
    <div className={`${styles.page} ${home.page}`}>
      {/* Accueil comme l'espace vendeur : carte « Bonjour » et le chiffre le plus urgent. */}
      <section className={dash.hero} aria-labelledby="hello">
        <div>
          <h1 id="hello" className={dash.hello}>
            Bonjour <span className={dash.name}>{name}</span> !{' '}
            <span className={dash.wave} aria-hidden="true">
              👋
            </span>
          </h1>
          <p className={dash.heroLead}>Bienvenue dans l’espace admin ADG.</p>
          <p className={dash.heroText}>
            Tableau de bord du {today} : commandes, livraisons, vendeurs et commissions.
          </p>
          {queues &&
            (queues.cash_to_confirm > 0 ? (
              <Link to="/admin/livraisons" className={dash.due}>
                Espèces à confirmer <strong>{queues.cash_to_confirm}</strong>
              </Link>
            ) : (
              <Link to="/admin/commissions" className={dash.due}>
                Commissions à verser <strong>{formatXof(queues.commissions_due_xof)}</strong>
              </Link>
            ))}
        </div>
        <ParcelSticker size={120} className={dash.heroArt} />
      </section>

      {/* Téléphone seulement : sur ordinateur, la déconnexion est dans le menu de gauche. */}
      <button
        type="button"
        className={`${styles.textLink} ${home.phoneOnly} ${home.logout}`}
        onClick={() => void logout().finally(() => void navigate('/connexion'))}
      >
        Se déconnecter
      </button>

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
              value={salesParts ? salesParts.amount : '…'}
              unit={salesParts?.unit}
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
              value={!indicators ? '…' : marginParts ? marginParts.amount : 'Prix d’achat manquant'}
              unit={marginParts?.unit}
            />
            <Kpi
              tone="teal"
              icon="coins"
              label="Commissions à verser"
              value={
                commissionsParts ? commissionsParts.amount : formatXof(queues.commissions_due_xof)
              }
              unit={commissionsParts?.unit}
              compare={`${queues.commissions_due} vendeur${queues.commissions_due > 1 ? 's' : ''}`}
              to="/admin/commissions"
            />
            <Kpi
              tone="blue"
              icon="box"
              label="Produits au catalogue"
              value={indicators ? String(indicators.products_total) : '…'}
              compare={indicators ? `${indicators.products_published} publiés` : undefined}
              to="/admin/stock-categories"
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
                <Donut
                  items={top.categories.map((c) => ({
                    name: c.name,
                    value: c.sales_xof,
                    detail: formatXof(c.sales_xof),
                  }))}
                />
              )}
            </Panel>
          </div>

          {/* 3. Analyse : où en sont les commandes, les vendeurs, ce qui se vend */}
          {indicators && (
            <div className={home.row2}>
              <Panel title="Commandes du jour" hint="Par étape">
                <BarList
                  empty="Aucune commande aujourd’hui."
                  items={indicators.today_by_status.map((row) => ({
                    label: row.label,
                    value: row.count,
                    display: String(row.count),
                  }))}
                />
              </Panel>
              <Panel title="Vendeurs par abonnement" hint="Aujourd’hui">
                {indicators.seller_mix.length === 0 ? (
                  <p className={styles.muted}>Aucun vendeur pour l’instant.</p>
                ) : (
                  <Donut
                    items={indicators.seller_mix.map((m) => ({
                      name: m.label,
                      value: m.count,
                      detail: `${m.count} vendeur${m.count > 1 ? 's' : ''}`,
                    }))}
                  />
                )}
              </Panel>
            </div>
          )}
          {top && (
            <div className={home.row2}>
              <Panel title="Produits les plus vendus" hint="Ce mois-ci">
                <BarList
                  empty="Aucune vente payée ce mois-ci."
                  items={top.products.map((p) => ({
                    label: p.name,
                    value: p.sales_xof,
                    display: formatXof(p.sales_xof),
                    sub: `${p.units} unité${p.units > 1 ? 's' : ''}`,
                    to: `/admin/produits/${p.id}`,
                  }))}
                />
              </Panel>
              <Panel title="Meilleurs vendeurs" hint="Ce mois-ci">
                <BarList
                  empty="Aucune vente payée ce mois-ci."
                  items={top.sellers.map((v) => ({
                    label: v.name,
                    value: v.sales_xof,
                    display: formatXof(v.sales_xof),
                    sub: `${v.orders} commande${v.orders > 1 ? 's' : ''} · commissions ${formatXof(v.commissions_xof)}`,
                    to: `/admin/vendeurs/${v.id}`,
                  }))}
                />
              </Panel>
            </div>
          )}

          {/* 4. Travail et suivi */}
          <div className={home.row4}>
            <Panel
              title="À faire"
              hint={
                todo.length === 0 && pendingAppeals.length === 0
                  ? 'Tout est à jour'
                  : `${todo.length + pendingAppeals.length} tâche${todo.length + pendingAppeals.length > 1 ? 's' : ''}`
              }
            >
              {todo.length === 0 && pendingAppeals.length === 0 ? (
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
                  {pendingAppeals.map((a) => (
                    <li key={a.seller_id}>
                      <Link to={`/admin/vendeurs/${a.seller_id}`} className={home.todoItem}>
                        <span className={home.todoIcon}>
                          <Icon name="alert" />
                        </span>
                        <span className={home.todoLabel}>
                          Contestation de <strong>{a.full_name}</strong>
                          {a.overdue ? ' · en retard' : ''}
                          <br />
                          <small>Réponse au plus tard le {formatDate(a.respond_by)}</small>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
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

            {indicators && (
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
            )}

            {indicators && (
              <Panel title="Taux de refus" hint="Par vendeur">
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
            )}
          </div>

          {/* 5. Détail financier : obligatoire (DEC-105, DEC-109), replié pour alléger. */}
          {indicators && (
            <details className={home.details}>
              <summary>
                <span>Détail financier du mois</span>
                <small>Ventes, abonnements, transport, retours, retenues, marge</small>
              </summary>
              <MonthCard month={indicators.month} />
            </details>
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
  unit,
  compare,
  trend,
  to,
}: {
  tone: Tone;
  icon: IconName;
  label: string;
  value: string;
  unit?: string | undefined;
  compare?: string | undefined;
  trend?: number[] | undefined;
  to?: string;
}) {
  const body = (
    <>
      <span className={home.kpiHead}>
        <span>{label}</span>
        <IconSticker name={KPI_ICONS[icon] ?? 'chart'} size="sm" motion="none" tone="soft" />
      </span>
      {/* B7 : l'unité est un élément à part (espace normal avant), pour que le retour à la
          ligne se fasse entre le nombre et l'unité, jamais au milieu de l'un ou de l'autre. */}
      <strong>
        {value}
        {unit && ' '}
        {unit && <span className={home.kpiUnit}>{unit}</span>}
      </strong>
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

/** Icônes des chiffres clés : les mêmes que l'espace vendeur. */
const KPI_ICONS: Partial<Record<IconName, PublicIconName>> = {
  cash: 'wallet',
  box: 'box',
  chart: 'chart',
  coins: 'coins',
};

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
type Slice = { name: string; value: number; detail: string };

/** Anneau multicolore : parts en pourcentage, légende avec la valeur affichée. */
function Donut({ items }: { items: Slice[] }) {
  const total = items.reduce((sum, c) => sum + c.value, 0) || 1;
  const radius = 15.9155; // circonférence de 100 : les longueurs sont des pourcentages
  const parts = items.map((c) => (c.value / total) * 100);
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
            <strong>{Math.round((c.value / total) * 100)} %</strong>
            <small>{c.detail}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Bar = { label: string; value: number; display: string; sub?: string; to?: string };

/** Barres horizontales multicolores : le texte porte toujours la valeur (jamais la couleur seule). */
function BarList({ items, empty }: { items: Bar[]; empty: string }) {
  if (items.length === 0) return <p className={home.allGood}>{empty}</p>;
  const max = Math.max(...items.map((b) => b.value), 1);
  return (
    <ul className={home.bars}>
      {items.map((bar, i) => (
        <li key={bar.label}>
          <div className={home.barHead}>
            {bar.to ? <Link to={bar.to}>{bar.label}</Link> : <span>{bar.label}</span>}
            <strong>{bar.display}</strong>
          </div>
          <div className={home.barTrack} aria-hidden="true">
            <span
              style={{
                width: `${Math.max((bar.value / max) * 100, 3)}%`,
                background: DONUT[i % DONUT.length],
              }}
            />
          </div>
          {bar.sub && <small className={home.barSub}>{bar.sub}</small>}
        </li>
      ))}
    </ul>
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
