import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatXof } from '../../../shared/lib/money';
import { StatusBadge } from '../../orders/status';
import { fetchAdminOrders } from '../api';
import type { AdminOrder } from '../api';
import styles from '../Admin.module.css';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

/** A5, étape 1 : retrouver la commande pendant l'appel du transporteur (nom ou numéro). */
export function OutsideListPage() {
  usePageTitle('Hors de Dakar');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const request = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const id = ++request.current;
    Promise.all([
      fetchAdminOrders({ zone: 'outside', status: 'shipping', search }),
      fetchAdminOrders({ zone: 'outside', status: 'delivered', search }),
    ])
      .then(([shipping, waiting]) => {
        if (id === request.current) setOrders([...waiting.results, ...shipping.results]);
      })
      .catch(() => {
        if (id === request.current) setOrders([]);
      });
  }, [search]);

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Hors de Dakar</h1>
        <Link className={styles.textLink} to="/admin/livraisons">
          ← Dakar
        </Link>
      </div>
      <input
        className={styles.search}
        type="search"
        aria-label="Rechercher le client"
        placeholder="Nom ou numéro du client"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {orders === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : orders.length === 0 ? (
        <p className={styles.state}>Aucun colis en cours hors de Dakar.</p>
      ) : (
        <ul className={styles.rows}>
          {orders.map((order) => (
            <li key={order.id}>
              <Link to={`/admin/livraisons/hors-dakar/${order.id}`} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{order.customer.name}</strong>
                  <StatusBadge status={order.status} label={order.status_label} />
                </span>
                <span className={styles.rowMeta}>
                  {order.delivery.city} · {order.carrier.name || 'Transporteur'} ·{' '}
                  {formatXof(order.totals.to_announce_xof)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
