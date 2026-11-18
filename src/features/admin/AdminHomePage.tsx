import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button } from '../../shared/ui';
import { logout } from '../auth/api';
import { MANAGE } from '../../layouts/adminNav';
import { usePolling } from '../orders/usePolling';
import { fetchWorkQueues } from './api';
import type { WorkQueues } from './api';
import styles from './Admin.module.css';
import { Indicators } from './Indicators';
import { formatXof } from '../../shared/lib/money';

const TILES: {
  key: Exclude<keyof WorkQueues, 'commissions_due_xof' | 'awaiting_seller_overdue'>;
  label: string;
  to: string;
}[] = [
  { key: 'sellers_to_review', label: 'Vendeurs à valider', to: '/admin/vendeurs' },
  { key: 'orders_to_confirm', label: 'Commandes à confirmer', to: '/admin/commandes?etape=new' },
  {
    key: 'orders_to_prepare',
    label: 'Commandes à préparer',
    to: '/admin/commandes?etape=confirmed',
  },
  { key: 'orders_to_ship', label: 'Colis à expédier', to: '/admin/commandes?etape=preparing' },
  { key: 'orders_shipping', label: 'Colis en livraison', to: '/admin/livraisons' },
  { key: 'cash_to_confirm', label: 'Espèces à confirmer (Dakar)', to: '/admin/livraisons' },
  {
    key: 'payments_pending',
    label: 'Paiements attendus hors de Dakar',
    to: '/admin/livraisons/hors-dakar',
  },
  {
    key: 'refused_returns_pending',
    label: 'Produits refusés attendus au dépôt',
    to: '/admin/livraisons',
  },
  { key: 'commissions_due', label: 'Commissions à verser', to: '/admin/commissions' },
];

/** A1 : files de travail du jour, chacune avec son compteur et un lien (SC-30). */
export function AdminHomePage() {
  const navigate = useNavigate();
  const [queues, setQueues] = useState<WorkQueues | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchWorkQueues()
      .then((q) => {
        setQueues(q);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);
  usePolling(load);

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Aujourd’hui</h1>
        <span className={styles.tools}>
          <Link className={styles.textLink} to="/admin/reglages">
            Réglages
          </Link>
          <button
            type="button"
            className={styles.textLink}
            onClick={() => void logout().finally(() => void navigate('/connexion'))}
          >
            Se déconnecter
          </button>
        </span>
      </div>
      {failed && !queues ? (
        <div className={styles.state}>
          <p>Impossible de charger les files de travail.</p>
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
          <nav className={styles.chips} aria-label="Gestion">
            {MANAGE.map((item) => (
              <Link key={item.to} to={item.to} className={styles.textLink}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className={styles.tiles}>
            {TILES.map((tile) => (
              <Link key={tile.key} to={tile.to} className={styles.tile}>
                <strong>{queues[tile.key]}</strong>
                <span>{tile.label}</span>
                {tile.key === 'commissions_due' && queues.commissions_due > 0 && (
                  <span className={styles.muted}>{formatXof(queues.commissions_due_xof)}</span>
                )}
              </Link>
            ))}
          </div>
          <Indicators />
        </>
      )}
    </div>
  );
}
