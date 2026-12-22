import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';

import { Button } from '../../shared/ui';
import { fetchMe } from '../auth/api';
import dash from '../home/Dashboard.module.css';
import { usePolling } from '../orders/usePolling';
import { IconSticker, ParcelSticker } from '../public/Stickers';
import type { IconName } from '../public/icons';
import { fetchWorkQueues } from './api';
import type { WorkQueues } from './api';
import styles from './Admin.module.css';
import home from './AdminHome.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';

/** Travail d'un employé (DEC-156) : des nombres de tâches, jamais de montant. */
type TaskKey = Exclude<keyof WorkQueues, 'commissions_due_xof' | 'pending_appeals'>;
const TASKS: { key: TaskKey; label: string; to: string; icon: IconName }[] = [
  {
    key: 'orders_to_confirm',
    label: 'Commandes à confirmer',
    to: '/admin/commandes?etape=new',
    icon: 'cart',
  },
  {
    key: 'orders_to_prepare',
    label: 'Commandes à préparer',
    to: '/admin/commandes?etape=confirmed',
    icon: 'box',
  },
  {
    key: 'orders_to_ship',
    label: 'Colis à expédier',
    to: '/admin/commandes?etape=preparing',
    icon: 'truck',
  },
  {
    key: 'orders_shipping',
    label: 'Livraisons à saisir',
    to: '/admin/livraisons',
    icon: 'pin',
  },
  {
    key: 'refused_returns_pending',
    label: 'Produits refusés attendus au dépôt',
    to: '/admin/livraisons',
    icon: 'warehouse',
  },
  { key: 'disputes_open', label: 'Litiges à traiter', to: '/admin/litiges', icon: 'shield' },
];

export function StaffHomePage() {
  usePageTitle('Espace équipe');
  const [name, setName] = useState('');
  const [queues, setQueues] = useState<Partial<WorkQueues> | null>(null);
  const [failed, setFailed] = useState(false);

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
  }, []);

  useEffect(load, [load]);
  usePolling(load);

  const todo = queues ? TASKS.filter((t) => (queues[t.key] ?? 0) > 0) : [];

  return (
    <div className={`${styles.page} ${home.page}`}>
      <section className={dash.hero} aria-labelledby="hello">
        <div>
          <h1 id="hello" className={dash.hello}>
            Bonjour <span className={dash.name}>{name}</span> !{' '}
            <span className={dash.wave} aria-hidden="true">
              👋
            </span>
          </h1>
          <p className={dash.heroLead}>Bienvenue dans votre espace de travail ADG.</p>
          <p className={dash.heroText}>Voici les tâches qui vous attendent aujourd’hui.</p>
        </div>
        <ParcelSticker size={120} className={dash.heroArt} />
      </section>

      {failed && !queues ? (
        <div className={styles.state}>
          <p>Impossible de charger vos tâches.</p>
          <Button variant="secondary" onClick={load}>
            Réessayer
          </Button>
        </div>
      ) : !queues ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : (
        <section aria-labelledby="todo">
          <h2 id="todo" className={dash.sectionTitle}>
            À faire
          </h2>
          {todo.length === 0 ? (
            <p className={styles.muted}>Tout est à jour. Aucune tâche en attente.</p>
          ) : (
            <ul className={dash.actions}>
              {todo.map((t) => (
                <li key={t.key}>
                  <Link to={t.to} className={dash.action}>
                    <IconSticker name={t.icon} motion="none" tone="soft" />
                    <strong>{queues[t.key]}</strong>
                    <span>{t.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
