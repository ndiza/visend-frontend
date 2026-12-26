import { Suspense, useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';

import { fetchMe, logout, nextPathFor } from '../features/auth/api';
import type { Me } from '../features/auth/api';
import { fetchAdminUnread } from '../features/messages/api';
import { Icon } from '../features/public/icons';
import { ApiError } from '../shared/api/client';
import { Button, LinkButton, LogoLink, Spinner } from '../shared/ui';
import extra from './AdminLayout.module.css';
import { MANAGE } from './adminNav';
import { staffCanOpen, TeamRoleContext } from '../features/admin/role';
import styles from './SellerLayout.module.css';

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

/** DEC-156 : onglets d'un employé (pas de Commissions ni de Vendeurs). */
const STAFF_NAV = [
  NAV[0],
  NAV[1],
  NAV[2],
  {
    to: '/admin/produits',
    label: 'Produits',
    end: false,
    d: 'M4 7.5 12 4l8 3.5v9L12 20l-8-3.5zM4 7.5l8 3.5 8-3.5M12 11v9',
  },
  { to: '/admin/messages', label: 'Messages', end: false, d: 'M4 5h16v11H9l-5 4V5Z' },
] as const;

/**
 * Écrans principaux et de gestion : un bouton retour vers l'Accueil admin. Les écrans de
 * détail (commande, vendeur, produit…) ont déjà leur propre lien vers leur liste.
 */
const WITH_HOME_BACK = new Set<string>([
  ...NAV.filter((item) => item.to !== '/admin').map((item) => item.to),
  ...MANAGE.map((item) => item.to),
]);

function NavIcon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={d}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Espace admin (DEC-95), avec le même design que l'espace vendeur : barre du haut en verre,
 * menu vert à gauche sur ordinateur, 5 onglets en bas sur téléphone.
 * Réservé au rôle admin : l'API refuse de toute façon tout le reste.
 */
export function AdminLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const showBack = WITH_HOME_BACK.has(pathname.replace(/\/+$/, ''));
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [unread, setUnread] = useState(0);
  const ready = me !== null;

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
      .then((current) => {
        if (current.role !== 'admin' && current.role !== 'staff') {
          void navigate(nextPathFor(current), { replace: true });
          return;
        }
        setMe(current);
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

  const staff = me?.role === 'staff';
  const name = me?.full_name || me?.username || '';
  // Rien tant que le rôle n'est pas connu : un employé ne voit jamais, même un instant, les
  // onglets réservés à l'admin.
  const nav = !me ? [] : staff ? STAFF_NAV : NAV;
  const manage = !me ? [] : staff ? MANAGE.filter((item) => staffCanOpen(item.to)) : MANAGE;

  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <LogoLink size={32} tone="light" className={styles.sideBrand} />
        {ready && (
          <>
            <nav className={styles.sideNav} aria-label="Menu admin">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    isActive ? `${styles.sideLink} ${styles.sideActive}` : styles.sideLink
                  }
                >
                  <NavIcon d={item.d} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            <nav className={styles.sideNav} aria-label="Menu de gestion">
              <p className={extra.sideLabel}>Gestion</p>
              {manage.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    isActive ? `${styles.sideLink} ${styles.sideActive}` : styles.sideLink
                  }
                >
                  <NavIcon d={item.d} />
                  <span>{item.label}</span>
                  {item.to === '/admin/messages' && unread > 0 && (
                    <span className={styles.count} aria-label={`${unread} non lus`}>
                      {unread}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </>
        )}
        <div className={`${styles.sideNav} ${extra.sideFoot}`}>
          <Link to="/" className={styles.sideLink}>
            <NavIcon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
            <span>Voir le site</span>
          </Link>
          <button
            type="button"
            className={`${styles.sideLink} ${extra.sideButton}`}
            onClick={() => void onLogout()}
          >
            <NavIcon d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>
      <header className={styles.top}>
        <div className={styles.topInner}>
          <div className={styles.topLeft}>
            {ready && showBack ? (
              <Link to="/admin" className={styles.back} aria-label="Retour à l’accueil">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M19 12H6m5-6-6 6 6 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Accueil</span>
              </Link>
            ) : (
              <LogoLink size={30} className={styles.topLogo} />
            )}
            <span className={styles.spacePill}>
              <Icon name="shield" size={18} /> {staff ? 'Espace équipe' : 'Espace Admin'}
            </span>
          </div>
          <div className={styles.topActions}>
            <Link
              to="/"
              className={styles.site}
              aria-label="Voir le site Access Digital Groupe"
              title="Voir le site"
            >
              <NavIcon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
            </Link>
            {ready && (
              <Link
                to="/admin/messages"
                className={`${styles.site} ${styles.chatLink}`}
                aria-label={unread > 0 ? `Messages, ${unread} non lus` : 'Messages'}
                title="Messages"
              >
                <Icon name="chat" size={20} />
                {unread > 0 && <span className={styles.dot}>{unread}</span>}
              </Link>
            )}
            <span className={styles.profile}>
              <span className={styles.avatar} aria-hidden="true">
                {name.trim().charAt(0).toUpperCase() || 'A'}
              </span>
              <span className={styles.profileText}>
                <strong>{name}</strong>
                <small>{staff ? 'Employé' : 'Administrateur'}</small>
              </span>
            </span>
          </div>
        </div>
      </header>
      <main className={styles.main}>
        {ready ? (
          <TeamRoleContext.Provider value={staff ? 'staff' : 'admin'}>
            {staff && !staffCanOpen(pathname) ? (
              <div className={extra.denied}>
                <span className={extra.deniedIcon} aria-hidden="true">
                  <Icon name="shield" size={28} />
                </span>
                <h1 className={extra.deniedTitle}>Accès réservé à l’administrateur</h1>
                <p className={extra.deniedText}>Cet écran est réservé à l’administrateur.</p>
                <LinkButton to="/admin">Retour à l’accueil</LinkButton>
              </div>
            ) : (
              // Suspense propre à chaque écran admin (React.lazy, app/routes.tsx) : seul le
              // contenu de la page attend son code, la mise en page (menu, en-tête) reste affichée.
              <Suspense fallback={<Spinner page />}>
                <Outlet />
              </Suspense>
            )}
            {pathname.replace(/\/+$/, '') === '/admin' && (
              <nav className={extra.quickManage} aria-label="Gestion rapide">
                <p className={extra.sideLabel}>Gestion</p>
                <div className={extra.quickManageGrid}>
                  {manage.map((item) => (
                    <Link key={item.to} to={item.to} className={extra.quickManageItem}>
                      <NavIcon d={item.d} />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </nav>
            )}
          </TeamRoleContext.Provider>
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
          <Spinner />
        )}
      </main>
      <nav className={styles.tabs} aria-label="Navigation admin">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab)}
          >
            <NavIcon d={item.d} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
