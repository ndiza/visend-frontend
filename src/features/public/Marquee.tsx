import { useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { Icon } from './icons';
import styles from './Marquee.module.css';

/**
 * Défilement continu (bande d'arguments, carrousel de produits).
 * - S'arrête au survol, au focus clavier et quand on pose le doigt ; repart ensuite.
 * - Bouton Pause / Lecture, pour tout le monde (WCAG 2.2.2).
 * - La 2e copie du contenu, qui rend la boucle continue, est cachée aux lecteurs d'écran.
 * - Immobile et défilable à la main si l'utilisateur a réduit les animations.
 */
export function Marquee({
  label,
  children,
  speed = 40,
  tone = 'light',
}: {
  label: string;
  children: ReactNode;
  /** Durée d'un tour complet, en secondes. */
  speed?: 20 | 30 | 40 | 60;
  tone?: 'light' | 'dark';
}) {
  const [paused, setPaused] = useState(false);
  const [touching, setTouching] = useState(false);
  const resume = useRef<number | undefined>(undefined);

  const onTouchStart = () => {
    window.clearTimeout(resume.current);
    setTouching(true);
  };
  // Après un toucher, on laisse le temps de regarder avant de repartir.
  const onTouchEnd = () => {
    resume.current = window.setTimeout(() => setTouching(false), 2500);
  };

  const classes = [
    styles.marquee,
    styles[`speed${speed}`],
    tone === 'dark' && styles.dark,
    (paused || touching) && styles.paused,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} role="region" aria-label={label}>
      <div className={styles.viewport} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className={styles.track}>
          <div className={styles.group}>{children}</div>
          <div className={styles.group} aria-hidden="true" inert>
            {children}
          </div>
        </div>
      </div>
      <button
        type="button"
        className={styles.toggle}
        aria-pressed={paused}
        onClick={() => setPaused((p) => !p)}
      >
        <Icon name={paused ? 'play' : 'pause'} size={16} />
        <span className={styles.visuallyHidden}>
          {paused ? `Relancer le défilement : ${label}` : `Mettre en pause : ${label}`}
        </span>
      </button>
    </div>
  );
}
