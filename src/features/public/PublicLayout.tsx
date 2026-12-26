import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

import { Logo, LogoLink, Spinner } from '../../shared/ui';
import { fetchMe, nextPathFor } from '../auth/api';
import { FOOTER_FAQ, LEGAL_NAV, NAV, SOCIAL_LINKS, TAGLINE } from './content';
import { CtaLink } from './CtaLink';
import { supportLink } from './links';
import styles from './PublicLayout.module.css';

/**
 * Gabarit des pages publiques : en-tête avec menu (replié sur téléphone), pied de page
 * avec les liens légaux, et bouton « S'inscrire » fixe en bas sur téléphone.
 * Une personne déjà connectée garde sa session et voit « Mon espace » (DEC-116).
 */
export function PublicLayout() {
  const { pathname, hash } = useLocation();
  // Le menu est lié à la page où il a été ouvert : changer de page le referme.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const setMenuOpen = (open: boolean) => setMenuPath(open ? pathname : null);
  const support = supportLink();
  const [space, setSpace] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchMe()
      .then((me) => alive && setSpace(nextPathFor(me)))
      .catch(() => undefined); // visiteur non connecté : rien à faire
    return () => {
      alive = false;
    };
  }, []);

  // Nouvelle page : on repart du haut, ou de la section demandée (« /tarifs#livraison »).
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView?.();
    else document.documentElement.scrollTop = 0;
  }, [pathname, hash]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuPath(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink;

  return (
    <div className={styles.shell}>
      <a href="#contenu" className={styles.skip}>
        Aller au contenu
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand} aria-label="Access Digital Groupe, accueil">
            <Logo size={32} />
          </Link>

          <nav className={styles.desktopNav} aria-label="Pages">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className={styles.headerActions}>
            {space ? (
              <Link to={space} className={styles.signup}>
                Mon espace
              </Link>
            ) : (
              <>
                <Link to="/connexion" className={styles.login}>
                  Se connecter
                </Link>
                <Link to="/inscription" className={styles.signup}>
                  S’inscrire
                </Link>
              </>
            )}
            <button
              type="button"
              className={styles.menuButton}
              aria-expanded={menuOpen}
              aria-controls="menu-public"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <span className={styles.visuallyHidden}>
                {menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              </span>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                {menuOpen ? (
                  <path
                    d="M6 6l12 12M18 6 6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M4 7h16M4 12h16M4 17h16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="menu-public" className={styles.mobileNav} aria-label="Menu">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
            <Link to={space ?? '/connexion'} className={styles.navLink}>
              {space ? 'Mon espace' : 'Se connecter'}
            </Link>
          </nav>
        )}
      </header>

      <main id="contenu" className={styles.main}>
        {/* Suspense propre à chaque page publique secondaire (React.lazy, app/routes.tsx) :
            l'accueil (chargé sans attente) n'est jamais concerné. */}
        <Suspense fallback={<Spinner page />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <LogoLink size={32} tone="light" />
            <p>{TAGLINE}</p>
            {support && (
              <a href={support} className={styles.footerWhatsapp} target="_blank" rel="noreferrer">
                Contact & assistance sur WhatsApp
              </a>
            )}
            <div className={styles.socials}>
              <h2>Suivez-nous</h2>
              <ul>
                {SOCIAL_LINKS.map((social) => (
                  <li key={social.network}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.label}
                    >
                      <SocialIcon network={social.network} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <nav className={styles.footerCol} aria-label="Questions fréquentes">
            <h2>Questions fréquentes</h2>
            {FOOTER_FAQ.map((item) => (
              <Link key={item.to} to={item.to}>
                {item.label}
              </Link>
            ))}
          </nav>
          <nav className={styles.footerCol} aria-label="Espace vendeur">
            <h2>Espace vendeur</h2>
            {space ? (
              <Link to={space}>Mon espace</Link>
            ) : (
              <>
                <Link to="/inscription">S’inscrire</Link>
                <Link to="/connexion">Se connecter</Link>
              </>
            )}
          </nav>
          <nav className={styles.footerCol} aria-label="Informations légales">
            <h2>Légal</h2>
            {LEGAL_NAV.map((item) => (
              <Link key={item.to} to={item.to}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className={styles.copyright}>
          © {new Date().getFullYear()} Access Digital Groupe · Sénégal
        </p>
      </footer>

      <div className={styles.stickyBar}>
        {space ? (
          <CtaLink to={space}>Mon espace</CtaLink>
        ) : (
          <CtaLink to="/inscription">S’inscrire</CtaLink>
        )}
      </div>
    </div>
  );
}

/** Logos des réseaux sociaux (décoratifs : le lien porte le nom du réseau). */
function SocialIcon({ network }: { network: 'tiktok' }) {
  const paths = {
    tiktok:
      'M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.3 7.3 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6Z',
  };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[network]} fill="currentColor" />
    </svg>
  );
}
