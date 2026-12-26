import type { CSSProperties } from 'react';

import styles from './Spinner.module.css';

type SpinnerProps = {
  /** Texte lu par les lecteurs d'écran (et affiché si `visibleLabel`). */
  label?: string;
  /** Affiche le texte à côté du cercle, en plus de l'exposer aux lecteurs d'écran. */
  visibleLabel?: boolean;
  /** Centre le cercle dans la zone de l'écran chargée à la demande (`React.lazy`). */
  page?: boolean;
  /** Diamètre du cercle, en pixels. */
  size?: number;
  className?: string;
};

/**
 * Indicateur de chargement : cercle sobre aux couleurs de la marque, accessible
 * (`role="status"`, texte pour les lecteurs d'écran) et sans mouvement si
 * `prefers-reduced-motion` est activé (règle globale, `styles/tokens.css`).
 */
export function Spinner({
  label = 'Chargement…',
  visibleLabel = false,
  page = false,
  size,
  className,
}: SpinnerProps) {
  return (
    <div
      role="status"
      className={[styles.wrap, page && styles.page, className].filter(Boolean).join(' ')}
    >
      <span
        className={styles.circle}
        aria-hidden="true"
        style={size ? ({ '--spinner-size': `${size}px` } as CSSProperties) : undefined}
      />
      <span className={visibleLabel ? styles.label : styles.srOnly}>{label}</span>
    </div>
  );
}
