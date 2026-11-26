import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import type { MouseEvent } from 'react';

import { fetchMe, nextPathFor } from '../features/auth/api';
import type { Me } from '../features/auth/api';
import { fetchAccess } from '../features/seller/api';
import type { Access } from '../features/seller/api';
import { SellerContext } from '../features/seller/SellerContext';
import { ApiError } from '../shared/api/client';
import { Button, LogoLink } from '../shared/ui';
import { NotificationBell } from '../features/seller/NotificationBell';
import { subscriptionGate } from '../features/seller/ordering';
import { TrialBanner } from '../features/seller/TrialBanner';
import styles from './SellerLayout.module.css';

const TABS = [
  { to: '/app', label: 'Accueil', icon: 'home', end: true },
  { to: '/app/catalogue', label: 'Catalogue', icon: 'grid', end: false },
  { to: '/app/commandes', label: 'Commandes', icon: 'box', end: false },
  { to: '/app/commissions', label: 'Activité', icon: 'chart', end: false },
  { to: '/app/compte', label: 'Compte', icon: 'user', end: false },
] as const;

/** Où mène le bouton retour de la barre du haut, selon l'écran. Aucun retour sur l'Accueil. */
function backFor(pathname: string): { to: string; label: string } | null {
  const path = pathname.replace(/\/+$/, '');
  if (path === '/app') return null;
  if (/^\/app\/catalogue\/[^/]+$/.test(path))
    return { to: '/app/catalogue', label: 'Retour au catalogue' };
  if (path === '/app/commandes/nouvelle') return { to: '/app/catalogue', label: 'Retour' };
  if (/^\/app\/commandes\/[^/]+$/.test(path))
    return { to: '/app/commandes', label: 'Retour à mes commandes' };
  return { to: '/app', label: 'Retour à l’accueil' };
}

/**
 * Espace vendeur. Barre du haut sur tous les écrans : retour, « Nouvelle commande », compte.
 * Téléphone : 5 onglets en bas avec l'Accueil en premier (DEC-82). Ordinateur : menu à gauche.
 * Les redirections sont un confort : l'API refuse de toute façon ce qui n'est pas permis.
 */
export function SellerLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const back = backFor(pathname);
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

  // Retour : la page précédente s'il y en a une dans l'application, sinon l'écran parent.
  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (index > 0) {
      event.preventDefault();
      void navigate(-1);
    }
  }

  const tabs = TABS.map((tab) => (
    <NavLink
      key={tab.to}
      to={tab.to}
      end={tab.end}
      className={({ isActive }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab)}
    >
      <TabIcon name={tab.icon} />
      <span>{tab.label}</span>
    </NavLink>
  ));

  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <LogoLink size={32} className={styles.sideBrand} />
      </aside>
      <header className={styles.top}>
        <div className={styles.topInner}>
          {back ? (
            <Link to={back.to} onClick={goBack} className={styles.back} aria-label={back.label}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M19 12H6m5-6-6 6 6 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Retour</span>
            </Link>
          ) : (
            <LogoLink size={30} className={styles.topLogo} />
          )}
          <div className={styles.topActions}>
            {session &&
              (session.access.can_order || subscriptionGate(session.access)) &&
              pathname !== '/app/commandes/nouvelle' && (
                <Link
                  to={subscriptionGate(session.access) ?? '/app/commandes/nouvelle'}
                  className={styles.newOrder}
                >
                  <span aria-hidden="true">+</span>
                  <span>Nouvelle commande</span>
                </Link>
              )}
            <Link
              to="/"
              className={styles.site}
              aria-label="Voir le site Access Digital Groupe"
              title="Voir le site"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            {session && <NotificationBell />}
            <Link to="/app/compte" className={styles.avatar} aria-label="Mon compte">
              {(session?.me.seller?.full_name ?? '?').trim().charAt(0).toUpperCase() || '?'}
            </Link>
          </div>
        </div>
      </header>
      <main className={styles.main}>
        {session ? (
          <SellerContext.Provider
            value={{
              ...session,
              updateMe: (me) => setSession((current) => (current ? { ...current, me } : current)),
              refreshAccess: async () => {
                const access = await fetchAccess();
                setSession((current) => (current ? { ...current, access } : current));
              },
            }}
          >
            <TrialBanner access={session.access} />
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
        {tabs}
      </nav>
    </div>
  );
}

function TabIcon({ name }: { name: (typeof TABS)[number]['icon'] }) {
  const paths: Record<typeof name, string> = {
    home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1Z',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    box: 'M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9',
    chart: 'M4 20V5m0 15h16M8 16v-5m4 5V8m4 8v-3m4 3v-9',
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
