import type { ReactNode } from 'react';

import styles from './AuthLayout.module.css';

type Props = { title: string; subtitle?: string; children?: ReactNode };

/** Mise en page des écrans d'accès (SC-02 à SC-05) : mobile d'abord, une colonne. */
export function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <p className={styles.brand}>VISEND</p>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {children}
      </div>
    </main>
  );
}
