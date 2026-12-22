import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { formatShortDay } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Button } from '../../shared/ui';
import { fetchOrderCounts } from '../seller/api';
import type { OrderCount } from '../seller/api';
import { subscriptionGate } from '../seller/ordering';
import { useSeller } from '../seller/SellerContext';
import { fetchOrders } from './api';
import type { SellerOrder } from './api';
import styles from './Orders.module.css';
import { itemsSummary, partialMention } from './orderText';
import { StatusBadge } from './status';
import { usePolling } from './usePolling';
import { usePageTitle } from '../../shared/lib/usePageTitle';

/**
 * SC-15 : mes commandes. Filtre par étape, recherche par client, étapes à jour en moins
 * d'une minute (DEC-39) sans bouton « actualiser ».
 */
export function OrdersPage() {
  usePageTitle('Mes commandes');
  const { access } = useSeller();
  const [params, setParams] = useSearchParams();
  const status = params.get('etape') ?? '';
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<SellerOrder[] | null>(null);
  const [counts, setCounts] = useState<OrderCount[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Recharge les pages déjà affichées (rafraîchissement silencieux) ou repart de la première.
  const load = useCallback(
    (pages = 1) => {
      const id = ++request.current;
      const wanted = Array.from({ length: pages }, (_, i) => i + 1);
      Promise.all([
        Promise.all(wanted.map((p) => fetchOrders({ status, search, page: p }))),
        fetchOrderCounts(),
      ])
        .then(([results, summary]) => {
          if (id !== request.current) return;
          setOrders(results.flatMap((r) => r.results));
          setHasMore((results.at(-1)?.next ?? null) !== null);
          setPage(pages);
          setCounts(summary);
          setFailed(false);
        })
        .catch(() => {
          if (id === request.current) setFailed(true);
        });
    },
    [status, search],
  );

  useEffect(() => load(1), [load]);
  const refresh = useCallback(() => load(page), [load, page]);
  usePolling(refresh);

  function chooseStatus(value: string) {
    setOrders(null);
    setParams(value ? { etape: value } : {}, { replace: true });
  }

  const total = counts.reduce((n, c) => n + c.count, 0);

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>Mes commandes</h1>
      </header>

      <label className={styles.search}>
        <span className={styles.visuallyHidden}>Rechercher un client</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          placeholder="Client, téléphone ou code"
          value={query}
          onChange={(e) => {
            setOrders(null);
            setQuery(e.target.value);
          }}
        />
      </label>

      {total > 0 && (
        <div className={styles.chips} role="group" aria-label="Filtrer par étape">
          <button type="button" aria-pressed={status === ''} onClick={() => chooseStatus('')}>
            Toutes <span>{total}</span>
          </button>
          {counts.map((c) => (
            <button
              key={c.status}
              type="button"
              aria-pressed={status === c.status}
              onClick={() => chooseStatus(c.status)}
            >
              {c.label} <span>{c.count}</span>
            </button>
          ))}
        </div>
      )}

      {failed && orders === null ? (
        <div className={styles.state}>
          <p>Impossible de charger vos commandes.</p>
          <Button variant="secondary" onClick={() => load(1)}>
            Réessayer
          </Button>
        </div>
      ) : orders === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : orders.length === 0 ? (
        <div className={styles.state}>
          {search || status ? (
            <>
              <p>Aucune commande ne correspond.</p>
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  chooseStatus('');
                }}
              >
                Tout afficher
              </Button>
            </>
          ) : (
            <>
              <p>Vous n’avez pas encore de commande.</p>
              {access.can_order && (
                <Link to="/app/catalogue" className={styles.textLink}>
                  Choisir un produit à vendre
                </Link>
              )}
              {subscriptionGate(access) && (
                <Link to={subscriptionGate(access) ?? ''} className={styles.textLink}>
                  Choisir un abonnement
                </Link>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          <ul className={styles.list}>
            {orders.map((order) => {
              const partial = partialMention(order.items);
              return (
                <li key={order.id}>
                  <Link to={`/app/commandes/${order.id}`} className={styles.orderCard}>
                    <div className={styles.cardTop}>
                      <strong>{order.customer.name}</strong>
                      <StatusBadge status={order.status} label={order.status_label} />
                    </div>
                    <p className={styles.muted}>
                      {order.code} · {order.delivery.city} · {formatShortDay(order.created_at)}
                    </p>
                    <p className={styles.items}>{itemsSummary(order.items)}</p>
                    {partial && <p className={styles.partial}>{partial}</p>}
                    {/* Relecture du 22/12 (B7) : une commande annulée n'est ni encaissée ni commissionnée. */}
                    {order.status !== 'cancelled' && (
                      <div className={styles.cardMoney}>
                        <span>
                          À encaisser <strong>{formatXof(order.totals.to_announce_xof)}</strong>
                        </span>
                        <span className={styles.commission}>
                          Commission {formatXof(order.totals.expected_commission_xof)}
                        </span>
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          {hasMore && (
            <Button variant="secondary" onClick={() => load(page + 1)}>
              Voir plus de commandes
            </Button>
          )}
        </>
      )}
    </div>
  );
}
