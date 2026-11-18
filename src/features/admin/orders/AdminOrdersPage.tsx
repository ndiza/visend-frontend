import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { formatShortDay } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { Button } from '../../../shared/ui';
import { StatusBadge } from '../../orders/status';
import { fetchAdminOrders } from '../api';
import type { AdminOrder } from '../api';
import styles from '../Admin.module.css';

const STEPS = [
  { value: 'new', label: 'À confirmer' },
  { value: 'confirmed', label: 'À préparer' },
  { value: 'preparing', label: 'À expédier' },
  { value: 'shipping', label: 'En livraison' },
  { value: 'delivered', label: 'Livrées' },
  { value: '', label: 'Toutes' },
] as const;

/** A3 : file des commandes, les plus anciennes d'abord (filtres étape, zone, recherche). */
export function AdminOrdersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('etape') ?? 'new';
  const zone = (params.get('zone') ?? '') as '' | 'dakar' | 'outside';
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [count, setCount] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const id = ++request.current;
    fetchAdminOrders({ status, zone, search })
      .then((page) => {
        if (id !== request.current) return;
        setOrders(page.results);
        setCount(page.count);
        setFailed(false);
      })
      .catch(() => {
        if (id === request.current) setFailed(true);
      });
  }, [status, zone, search, attempt]);

  function set(key: string, value: string) {
    setOrders(null);
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'etape' && !value) next.set('etape', '');
    setParams(next, { replace: true });
  }

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Commandes</h1>
        {orders && (
          <span className={styles.muted}>
            {count} commande{count > 1 ? 's' : ''}
          </span>
        )}
      </div>
      <div className={styles.tools}>
        <input
          className={styles.search}
          type="search"
          aria-label="Rechercher une commande"
          placeholder="Code, client, téléphone ou vendeur"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className={styles.select}
          aria-label="Zone"
          value={zone}
          onChange={(e) => set('zone', e.target.value)}
        >
          <option value="">Toutes les zones</option>
          <option value="dakar">Dakar</option>
          <option value="outside">Hors de Dakar</option>
        </select>
      </div>
      <div className={styles.chips} role="group" aria-label="Filtrer par étape">
        {STEPS.map((step) => (
          <button
            key={step.value || 'all'}
            type="button"
            aria-pressed={status === step.value}
            onClick={() => set('etape', step.value)}
          >
            {step.label}
          </button>
        ))}
      </div>

      {failed ? (
        <div className={styles.state}>
          <p>Impossible de charger les commandes.</p>
          <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Réessayer
          </Button>
        </div>
      ) : orders === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : orders.length === 0 ? (
        <p className={styles.state}>Aucune commande dans cette file.</p>
      ) : (
        <ul className={styles.rows}>
          {orders.map((order) => (
            <li key={order.id}>
              <Link to={`/admin/commandes/${order.id}`} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{order.customer.name}</strong>
                  <StatusBadge status={order.status} label={order.status_label} />
                </span>
                <span className={styles.rowMeta}>
                  {order.code} · {order.delivery.city} · vendeur {order.seller.full_name}
                </span>
                <span className={styles.rowMeta}>
                  {formatXof(order.totals.to_announce_xof)} · {formatShortDay(order.created_at)}
                </span>
                {order.cash?.overdue && <span className={styles.late}>Espèces en retard</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
