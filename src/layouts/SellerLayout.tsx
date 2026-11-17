import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';

import { fetchMe, nextPathFor } from '../features/auth/api';
import type { Me } from '../features/auth/api';
import { fetchAccess } from '../features/seller/api';
import type { Access } from '../features/seller/api';
import { SellerContext } from '../features/seller/SellerContext';
import { ApiError } from '../shared/api/client';
import { Button, Logo } from '../shared/ui';
import styles from './SellerLayout.module.css';

const TABS = [
  { to: '/app', label: 'Accueil', icon: 'home', end: true },
  { to: '/app/catalogue', label: 'Catalogue', icon: 'grid', end: false },
  { to: '/app/commandes', label: 'Commandes', icon: 'box', end: false },
  { to: '/app/commissions', label: 'Commissions', icon: 'coins', end: false },
  { to: '/app/compte', label: 'Compte', icon: 'user', end: false },
] as const;

/**
 * Espace vendeur : mobile d'abord, 5 onglets en bas avec l'Accueil en premier (DEC-82).
 * Les redirections sont un confort : l'API refuse de toute façon ce qui n'est pas permis.
 */
export function SellerLayout() {
  const navigate = useNavigate();
  const [session, setSession] = useState<{ me: Me; access: Access } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchMe()
      .then(async (me) => {
        const next = nextPathFor(me);
        if (next !== '/app') {
          void navigate(next, { replace: true });
          return;
        }
        setSession({ me, access: await fetchAccess() });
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

  function retry() {
    setFailed(false);
    load();
  }

  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <Logo size={34} />
      </header>
      <main className={styles.main}>
        {session ? (
          <SellerContext.Provider value={session}>
            <Outlet />
          </SellerContext.Provider>
        ) : failed ? (
          <div className={styles.state}>
            <p>Impossible de charger votre espace. Vérifiez votre connexion.</p>
            <Button variant="secondary" onClick={retry}>
              Réessayer
            </Button>
          </div>
        ) : (
          <p className={styles.state} role="status">
            Chargement…
          </p>
        )}
      </main>
      <nav className={styles.tabs} aria-label="Navigation principale">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab)}
          >
            <TabIcon name={tab.icon} />
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function TabIcon({ name }: { name: (typeof TABS)[number]['icon'] }) {
  const paths: Record<typeof name, string> = {
    home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1Z',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    box: 'M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9',
    coins:
      'M12 4c4.4 0 8 1.6 8 3.5S16.4 11 12 11 4 9.4 4 7.5 7.6 4 12 4ZM4 7.5v4.5c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V7.5M4 12v4.5C4 18.4 7.6 20 12 20s8-1.6 8-3.5V12',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0',
  };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={paths[name]}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
