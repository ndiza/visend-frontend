import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';

import { fetchMe, logout, nextPathFor } from '../features/auth/api';
import { ApiError } from '../shared/api/client';
import { Button, LogoLink } from '../shared/ui';
import styles from './AdminLayout.module.css';
import { MANAGE } from './adminNav';
import { fetchAdminUnread } from '../features/messages/api';

const NAV = [
  {
    to: '/admin',
    label: 'Accueil',
    end: true,
    d: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1Z',
  },
  {
    to: '/admin/commandes',
    label: 'Commandes',
    end: false,
    d: 'M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9',
  },
  {
    to: '/admin/livraisons',
    label: 'Livraisons',
    end: false,
    d: 'M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  },
  {
    to: '/admin/commissions',
    label: 'Commissions',
    end: false,
    d: 'M12 4c4.4 0 8 1.6 8 3.5S16.4 11 12 11 4 9.4 4 7.5 7.6 4 12 4ZM4 7.5v4.5c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V7.5M4 12v4.5C4 18.4 7.6 20 12 20s8-1.6 8-3.5V12',
  },
  {
    to: '/admin/vendeurs',
    label: 'Vendeurs',
    end: false,
    d: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 11a3 3 0 1 0 0-6M18 20a5.5 5.5 0 0 0-2.5-4.6',
  },
] as const;

/**
 * Écrans principaux et de gestion : un bouton retour vers l'Accueil admin. Les écrans de
 * détail (commande, vendeur, produit…) ont déjà leur propre lien vers leur liste.
 */
const WITH_HOME_BACK = new Set<string>([
  ...NAV.filter((item) => item.to !== '/admin').map((item) => item.to),
  ...MANAGE.map((item) => item.to),
]);

/**
 * Espace admin (DEC-95) : barre en bas sur téléphone, colonne à gauche sur ordinateur.
 * Réservé au rôle admin : l'API refuse de toute façon tout le reste.
 */
export function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const showBack = WITH_HOME_BACK.has(pathname.replace(/\/+$/, ''));
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unread, setUnread] = useState(0);

  // Pastille « Messages » : messages des vendeurs pas encore lus (rafraîchie toutes les 30 s).
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      fetchAdminUnread()
        .then((r) => setUnread(r.unread))
        .catch(() => undefined);
    };
    check();
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [ready, pathname]);

  const load = useCallback(() => {
    fetchMe()
      .then((me) => {
        if (me.role !== 'admin') {
          void navigate(nextPathFor(me), { replace: true });
          return;
        }
        setReady(true);
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 403) {
          void navigate('/connexion', { replace: true });
        } else {
          setFailed(true);
        }
      });
  }, [navigate]);

  useEffect(load, [load]);

  async function onLogout() {
    await logout().catch(() => undefined);
    void navigate('/connexion');
  }

  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <div className={styles.brand}>
          <LogoLink size={32} />
          <span className={styles.tag}>Admin</span>
        </div>
        <nav className={styles.nav} aria-label="Navigation admin">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive ? `${styles.link} ${styles.active}` : styles.link
              }
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d={item.d}
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <nav className={styles.sideFoot} aria-label="Menu de gestion">
          <p className={styles.sideLabel}>Gestion</p>
          {MANAGE.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive ? `${styles.link} ${styles.active}` : styles.link
              }
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d={item.d}
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              <span>{item.label}</span>
              {item.to === '/admin/messages' && unread > 0 && (
                <span className={styles.count} aria-label={`${unread} non lus`}>
                  {unread}
                </span>
              )}
            </NavLink>
          ))}
          <Link to="/" className={styles.logout}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
            <span>Voir le site</span>
          </Link>
          <button type="button" className={styles.logout} onClick={() => void onLogout()}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            <span>Se déconnecter</span>
          </button>
        </nav>
      </aside>
      <main className={styles.main}>
        {/* Téléphone : logo en haut de chaque écran, comme dans l'espace vendeur. */}
        <div className={styles.phoneBrand}>
          <LogoLink size={26} />
          <span className={styles.tag}>Admin</span>
        </div>
        {ready && showBack && (
          <Link to="/admin" className={styles.back} aria-label="Retour à l’accueil">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M19 12H6m5-6-6 6 6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Accueil
          </Link>
        )}
        {ready ? (
          <Outlet />
        ) : failed ? (
          <div className={styles.state}>
            <p>Impossible de charger l’espace admin.</p>
            <Button
              variant="secondary"
              onClick={() => {
                setFailed(false);
                load();
              }}
            >
              Réessayer
            </Button>
          </div>
        ) : (
          <p className={styles.state} role="status">
            Chargement…
          </p>
        )}
      </main>
    </div>
  );
}
