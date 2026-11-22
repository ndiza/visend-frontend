import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { formatDayTime } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { fetchNotifications } from './api';
import type { SellerNotification } from './api';
import styles from './NotificationBell.module.css';

const SEEN_KEY = 'access-digital:notifications:seen';

/** Dernier événement vu, mémorisé sur cet appareil seulement (simple confort). */
function readSeen(): number {
  try {
    return Number(window.localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeSeen(id: number) {
  try {
    window.localStorage.setItem(SEEN_KEY, String(id));
  } catch {
    // Stockage indisponible (navigation privée) : la pastille reviendra, sans gravité.
  }
}

/**
 * Cloche de notifications (comme les autres SaaS) : commandes, versements, abonnement.
 * Les événements viennent du journal côté serveur ; rien n'est déduit ici.
 */
export function NotificationBell() {
  const [items, setItems] = useState<SellerNotification[] | null>(null);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(readSeen);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    fetchNotifications()
      .then(setItems)
      .catch(() => setItems([]));
  }, [pathname]);

  // Fermer au clic à côté ou avec Échap.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unread = (items ?? []).filter((n) => n.id > seen).length;

  function toggle() {
    const next = !open;
    setOpen(next);
    const newest = items?.[0]?.id;
    if (next && newest && newest > seen) {
      setSeen(newest);
      writeSeen(newest);
    }
  }

  return (
    <div className={styles.root} ref={root}>
      <button
        type="button"
        className={styles.bell}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={unread ? `Notifications, ${unread} nouvelles` : 'Notifications'}
        onClick={toggle}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Zm4 10a2 2 0 0 0 4 0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unread > 0 && (
          <span className={styles.badge} aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div id={panelId} className={styles.panel} role="region" aria-label="Notifications">
          <p className={styles.panelTitle}>Notifications</p>
          {items && items.length === 0 && (
            <p className={styles.empty}>
              Rien pour le moment. Vos commandes et versements apparaîtront ici.
            </p>
          )}
          <ul className={styles.list}>
            {(items ?? []).map((n) => (
              <li key={n.id}>
                <Link to={n.link} className={styles.item} onClick={() => setOpen(false)}>
                  <span className={`${styles.dot} ${styles[n.kind]}`} aria-hidden="true" />
                  <span className={styles.text}>
                    <strong>
                      {n.title}
                      {n.amount_xof !== null && ` : ${formatXof(n.amount_xof)}`}
                    </strong>
                    <span>{formatDayTime(n.created_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
