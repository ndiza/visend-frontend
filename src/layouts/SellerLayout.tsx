import { Suspense, useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import type { MouseEvent } from 'react';

import { fetchMe, logout, nextPathFor } from '../features/auth/api';
import type { Me } from '../features/auth/api';
import { fetchAccess, fetchOrderCounts } from '../features/seller/api';
import type { Access } from '../features/seller/api';
import { SellerContext } from '../features/seller/SellerContext';
import { ApiError } from '../shared/api/client';
import { Button, LogoLink, Spinner } from '../shared/ui';
import { NotificationBell } from '../features/seller/NotificationBell';
import { subscriptionGate } from '../features/seller/ordering';
import { Icon } from '../features/public/icons';
import type { IconName } from '../features/public/icons';
import { whatsappUrl } from '../shared/lib/support';
import { fetchMyUnread } from '../features/messages/api';
import { TrialBanner } from '../features/seller/TrialBanner';
import styles from './SellerLayout.module.css';

const TABS = [
  { to: '/app', label: 'Accueil', icon: 'home', end: true },
  { to: '/app/catalogue', label: 'Catalogue', icon: 'grid', end: false },
  { to: '/app/commandes', label: 'Commandes', icon: 'box', end: false },
  { to: '/app/commissions', label: 'Activité', icon: 'chart', end: false },
  // Onglet du bas : « Compte » (place limitée, cf. test home.test.tsx). Le menu ordinateur et
  // le titre de la page, eux, disent « Mon compte » partout (relecture du 22/12, point 7).
  { to: '/app/compte', label: 'Compte', icon: 'user', end: false },
] as const;

const IN_PROGRESS = ['new', 'confirmed', 'preparing', 'shipping', 'awaiting_seller'];

/** Menu de gauche sur ordinateur, d'après la maquette du fondateur (pages existantes seulement). */
const SIDE_MENU: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/app', label: 'Tableau de bord', icon: 'store', end: true },
  { to: '/app/catalogue', label: 'Produits ADG', icon: 'box' },
  { to: '/app/commandes', label: 'Mes commandes', icon: 'cart' },
  { to: '/app/messages', label: 'Messages', icon: 'chat' },
  { to: '/app/commissions', label: 'Mes ventes et gains', icon: 'wallet' },
  { to: '/app/abonnement', label: 'Mon abonnement', icon: 'crown' },
  { to: '/app/formations', label: 'Ressources (Formation)', icon: 'cap' },
  { to: '/app/compte', label: 'Mon compte', icon: 'settings' },
];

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
  const [inProgress, setInProgress] = useState(0);
  const [unread, setUnread] = useState(0);

  // Réponses de l'équipe ADG pas encore lues (rafraîchi toutes les 30 s et à chaque page).
  useEffect(() => {
    if (!session) return;
    const check = () => {
      fetchMyUnread()
        .then((r) => setUnread(r.unread))
        .catch(() => undefined);
    };
    check();
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [session, pathname]);

  // DEC-175 : une session ouverte avant la confirmation de l'adresse (onglet resté ouvert) est
  // coupée proprement, qu'elle vienne de `/auth/me` (confort) ou d'un appel suivant (sécurité :
  // `IsSeller` refuse déjà tout le reste, voir `apps/core/permissions.py`).
  const sendToLoginForConfirmation = useCallback(
    (email?: string) => {
      void logout()
        .catch(() => undefined)
        .finally(() => {
          void navigate('/connexion', { replace: true, state: { unverified: true, email } });
        });
    },
    [navigate],
  );

  const load = useCallback(() => {
    fetchMe()
      .then(async (me) => {
        const next = nextPathFor(me);
        if (next !== '/app') {
          void navigate(next, { replace: true });
          return;
        }
        if (me.seller?.email_verified === false) {
          sendToLoginForConfirmation(me.email);
          return;
        }
        setSession({ me, access: await fetchAccess() });
        // Pastille « Mes commandes » : commandes encore en cours (confort, sans effet sur l'API).
        fetchOrderCounts()
          .then((counts) =>
            setInProgress(
              counts
                .filter((c) => IN_PROGRESS.includes(c.status))
                .reduce((sum, c) => sum + c.count, 0),
            ),
          )
          .catch(() => setInProgress(0));
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.code === 'email_not_verified') {
          sendToLoginForConfirmation();
        } else if (error instanceof ApiError && error.status === 403) {
          void navigate('/connexion', { replace: true });
        } else {
          setFailed(true);
        }
      });
  }, [navigate, sendToLoginForConfirmation]);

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

  const support = whatsappUrl(undefined, 'Bonjour, j’ai besoin d’aide sur mon espace vendeur.');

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
        <LogoLink size={32} tone="light" className={styles.sideBrand} />
        <nav className={styles.sideNav} aria-label="Menu vendeur">
          {SIDE_MENU.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end ?? false}
              className={({ isActive }) =>
                isActive ? `${styles.sideLink} ${styles.sideActive}` : styles.sideLink
              }
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
              {item.to === '/app/messages' && unread > 0 && (
                <span className={styles.count} aria-label={`${unread} non lus`}>
                  {unread}
                </span>
              )}
              {item.to === '/app/commandes' && inProgress > 0 && (
                <span className={styles.count} aria-label={`${inProgress} en cours`}>
                  {inProgress}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        {support && (
          <div className={styles.helpCard}>
            <strong>Besoin d’aide ?</strong>
            <span>Notre équipe vous accompagne.</span>
            <a href={support} target="_blank" rel="noreferrer" className={styles.helpButton}>
              <Icon name="chat" size={18} /> Contacter ADG
            </a>
          </div>
        )}
      </aside>
      <header className={styles.top}>
        <div className={styles.topInner}>
          <div className={styles.topLeft}>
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
            <span className={styles.spacePill}>
              <Icon name="store" size={18} /> Espace Vendeur
            </span>
          </div>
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
            {session && (
              <Link
                to="/app/messages"
                className={`${styles.site} ${styles.chatLink}`}
                aria-label={unread > 0 ? `Messages, ${unread} non lus` : 'Messages'}
                title="Messages"
              >
                <Icon name="chat" size={20} />
                {unread > 0 && <span className={styles.dot}>{unread}</span>}
              </Link>
            )}
            <Link to="/app/aide" className={styles.site} aria-label="Aide" title="Aide">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.5-11.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7m0 3h.01"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            <Link to="/app/compte" className={styles.profile} aria-label="Mon compte">
              <span className={styles.avatar} aria-hidden="true">
                {(session?.me.seller?.full_name ?? '?').trim().charAt(0).toUpperCase() || '?'}
              </span>
              <span className={styles.profileText} aria-hidden="true">
                <strong>{session?.me.seller?.full_name ?? ''}</strong>
                <small>Vendeur ADG</small>
              </span>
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
            {/* Suspense propre à chaque écran (React.lazy, app/routes.tsx) : seul le contenu
                de la page attend son code, la mise en page (menu, en-tête) reste affichée. */}
            <Suspense fallback={<Spinner page />}>
              <Outlet />
            </Suspense>
          </SellerContext.Provider>
        ) : failed ? (
          <div className={styles.state}>
            <p>Impossible de charger votre espace. Vérifiez votre connexion.</p>
            <Button variant="secondary" onClick={retry}>
              Réessayer
            </Button>
          </div>
        ) : (
          <Spinner />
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
