import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { usePageTitle } from '../shared/lib/usePageTitle';
import { LogoLink } from '../shared/ui';
import { AuthIcon } from './AuthIcon';
import type { AuthIconName } from './AuthIcon';
import styles from './AuthLayout.module.css';

type Props = {
  title: string;
  subtitle?: string;
  /** Icône de la bulle posée en haut de la carte. */
  icon?: AuthIconName;
  children?: ReactNode;
};

/**
 * Écrans d'accès (DEC-116) : carte de verre centrée, bulle avec icône en haut, gouttes de
 * verre qui flottent autour, bouton retour vers l'accueil public. Vert Access Digital Groupe (DEC-112).
 */
export function AuthLayout({ title, subtitle, icon = 'user', children }: Props) {
  usePageTitle(title);
  return (
    <main className={styles.page}>
      <Link to="/" className={styles.home}>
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
      {/* Gouttes de verre décoratives. */}
      <span className={`${styles.drop} ${styles.d1}`} aria-hidden="true" />
      <span className={`${styles.drop} ${styles.d2}`} aria-hidden="true" />
      <span className={`${styles.drop} ${styles.d3}`} aria-hidden="true" />
      <span className={`${styles.drop} ${styles.d4}`} aria-hidden="true" />
      <span className={`${styles.drop} ${styles.d5}`} aria-hidden="true" />
      <span className={`${styles.blob} ${styles.b1}`} aria-hidden="true" />
      <span className={`${styles.blob} ${styles.b2}`} aria-hidden="true" />

      <div className={styles.card}>
        <span className={styles.bubble} aria-hidden="true">
          <AuthIcon name={icon} size={34} />
        </span>
        <div className={styles.brand}>
          <LogoLink size={26} />
        </div>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        <div className={styles.body}>{children}</div>
      </div>
    </main>
  );
}
