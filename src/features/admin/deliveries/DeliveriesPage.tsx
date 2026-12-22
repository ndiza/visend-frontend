import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';

import { formatDayTime } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { Notice } from '../../../shared/ui';
import { usePolling } from '../../orders/usePolling';
import { confirmCash, confirmRefusedReturn, fetchAdminOrders } from '../api';
import type { AdminOrder } from '../api';
import { toDeliver } from '../../orders/orderText';
import styles from '../Admin.module.css';
import { useIsStaff } from '../role';
import { ConfirmAction } from '../Confirm';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

type Lists = { shipping: AdminOrder[]; cash: AdminOrder[]; returns: AdminOrder[] };

/**
 * A4 : livraisons dans Dakar. Colis en route par livreur, espèces à confirmer (retard après
 * 24 h, DEC-47), produits refusés attendus au dépôt (DEC-91). Pensé pour le téléphone.
 */
export function DeliveriesPage() {
  usePageTitle('Livraisons Dakar');
  const isStaff = useIsStaff();
  const [lists, setLists] = useState<Lists | null>(null);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<string>();

  const load = useCallback(() => {
    Promise.all([
      fetchAdminOrders({ zone: 'dakar', status: 'shipping' }),
      fetchAdminOrders({ zone: 'dakar', status: 'delivered' }),
      fetchAdminOrders({ refused_return_pending: 'true' }),
    ])
      .then(([shipping, cash, returns]) => {
        setLists({ shipping: shipping.results, cash: cash.results, returns: returns.results });
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);
  usePolling(load);

  async function cashReceived(order: AdminOrder) {
    const updated = await confirmCash(order.id);
    setDone(
      updated.commission
        ? `Espèces de ${order.customer.name} confirmées. Commission du vendeur due au plus tard le ${formatDayTime(updated.commission.due_at)}.`
        : `Espèces de ${order.customer.name} confirmées.`,
    );
    load();
  }

  async function backAtDepot(order: AdminOrder) {
    await confirmRefusedReturn(order.id);
    setDone(`Produits refusés de ${order.customer.name} remis en stock.`);
    load();
  }

  const byCourier = new Map<string, AdminOrder[]>();
  for (const order of lists?.shipping ?? []) {
    const key = order.carrier.name || 'Sans livreur';
    byCourier.set(key, [...(byCourier.get(key) ?? []), order]);
  }
  const overdue = lists?.cash.filter((o) => o.cash?.overdue).length ?? 0;

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Livraisons Dakar</h1>
        <Link className={styles.textLink} to="/admin/livraisons/hors-dakar">
          Hors de Dakar →
        </Link>
      </div>
      {done && <Notice tone="success" title={done} />}
      {failed && (
        <Notice
          tone="danger"
          title="Impossible de charger les livraisons. Nouvel essai dans 30 s."
        />
      )}
      {!lists ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : (
        <>
          <section className={styles.group} aria-labelledby="cash-title">
            <h2 id="cash-title" className={styles.groupTitle}>
              Espèces à confirmer ({lists.cash.length})
              {overdue > 0 && (
                <span className={styles.late}> · {overdue} en retard de plus de 24 h</span>
              )}
            </h2>
            {lists.cash.length === 0 && <p className={styles.muted}>Rien à confirmer.</p>}
            {lists.cash.map((order) => (
              <div key={order.id} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{order.customer.name}</strong>
                  {order.cash?.overdue ? (
                    <span className={`${styles.pill} ${styles.bad}`}>En retard</span>
                  ) : (
                    <span className={`${styles.pill} ${styles.wait}`}>À remettre</span>
                  )}
                </span>
                <span className={styles.rowMeta}>
                  {order.carrier.name || 'Livreur'} ·{' '}
                  {order.cash ? formatXof(order.cash.amount_xof) : '—'} encaissés le{' '}
                  {order.cash ? formatDayTime(order.cash.collected_at) : '—'}
                </span>
                {isStaff ? (
                  <p className={styles.muted}>Remise à confirmer par l’administrateur.</p>
                ) : (
                  <ConfirmAction
                    label="Espèces reçues"
                    question={
                      <p>
                        Confirmer la remise de {order.cash ? formatXof(order.cash.amount_xof) : ''}{' '}
                        par {order.carrier.name || 'le livreur'} ? Le délai de 24 h pour verser la
                        commission démarre maintenant.
                      </p>
                    }
                    confirmLabel="Oui, espèces reçues"
                    onConfirm={() => cashReceived(order)}
                  />
                )}
              </div>
            ))}
          </section>

          <section className={styles.group} aria-labelledby="road-title">
            <h2 id="road-title" className={styles.groupTitle}>
              Colis en livraison ({lists.shipping.length})
            </h2>
            {lists.shipping.length === 0 && <p className={styles.muted}>Aucun colis en route.</p>}
            {[...byCourier.entries()].map(([courier, orders]) => (
              <div key={courier} className={styles.group}>
                <strong>{courier}</strong>
                {orders.map((order) => (
                  <Link key={order.id} to={`/admin/livraisons/${order.id}`} className={styles.row}>
                    <span className={styles.rowTop}>
                      <strong>{order.customer.name}</strong>
                      <span className={styles.pill}>Saisir le résultat</span>
                    </span>
                    <span className={styles.rowMeta}>
                      {order.customer.address} · {formatXof(order.totals.to_announce_xof)}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </section>

          <section className={styles.group} aria-labelledby="returns-title">
            <h2 id="returns-title" className={styles.groupTitle}>
              Produits refusés attendus au dépôt ({lists.returns.length})
            </h2>
            {lists.returns.length === 0 && <p className={styles.muted}>Aucun retour attendu.</p>}
            {lists.returns.map((order) => (
              <div key={order.id} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{order.customer.name}</strong>
                  <span className={styles.rowMeta}>{order.delivery.city}</span>
                </span>
                <span className={styles.rowMeta}>
                  {order.items
                    .filter((i) => i.quantity_kept !== null && i.quantity_kept < toDeliver(i))
                    .map((i) => `${toDeliver(i) - (i.quantity_kept ?? 0)} × ${i.product_name}`)
                    .join(', ')}
                </span>
                <ConfirmAction
                  label="Revenus au dépôt"
                  variant="secondary"
                  question={
                    <p>
                      Les produits refusés sont-ils physiquement au dépôt ? Ils seront remis en
                      vente.
                    </p>
                  }
                  confirmLabel="Oui, ils sont au dépôt"
                  onConfirm={() => backAtDepot(order)}
                />
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
