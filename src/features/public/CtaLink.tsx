import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ArrowIcon } from '../../shared/ui';
import styles from './PublicLayout.module.css';

/** Bouton principal « Halo » : pilule noire avec une flèche dans un cercle blanc (DEC-93). */
export function CtaLink({
  to,
  children,
  variant = 'dark',
}: {
  to: string;
  children: ReactNode;
  variant?: 'dark' | 'light';
}) {
  return (
    <Link to={to} className={variant === 'dark' ? styles.cta : styles.ctaLight}>
      <span>{children}</span>
      <span className={styles.ctaArrow} aria-hidden="true">
        <ArrowIcon />
      </span>
    </Link>
  );
}
