import type { ReactNode } from 'react';

import { Logo } from '../shared/ui';
import styles from './AuthLayout.module.css';

type Props = { title: string; subtitle?: string; children?: ReactNode };

/** Mise en page des écrans d'accès : mobile d'abord, une colonne, halo vert (DEC-93). */
export function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <main className={styles.page}>
      <div className={styles.halo} aria-hidden="true" />
      <div className={styles.column}>
        <Logo />
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {children}
      </div>
    </main>
  );
}
