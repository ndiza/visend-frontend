import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { Icon } from './icons';
import styles from './Marquee.module.css';

/**
 * Défilement continu (bande d'arguments, carrousel de produits).
 * - S'arrête au survol, au focus clavier et quand on pose le doigt ; repart ensuite.
 * - Bouton Pause / Lecture, pour tout le monde (WCAG 2.2.2).
 * - Les copies du contenu, qui rendent la boucle continue, sont cachées aux lecteurs d'écran.
 *   Il y en a assez pour toujours remplir la largeur visible, même sur un très grand écran.
 * - Immobile et défilable à la main si l'utilisateur a réduit les animations.
 */
export function Marquee({
  label,
  children,
  speed = 40,
}: {
  label: string;
  children: ReactNode;
  /** Durée d'un tour complet, en secondes. */
  speed?: 20 | 30 | 40 | 60;
}) {
  const [paused, setPaused] = useState(false);
  const [touching, setTouching] = useState(false);
  const resume = useRef<number | undefined>(undefined);
  const viewport = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(2);

  // Assez de copies pour couvrir la largeur visible plus un tour : pas de vide en fin de boucle.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const update = () => {
      const group = el.querySelector<HTMLElement>('[data-group]')?.offsetWidth ?? 0;
      if (group > 0) setCopies(Math.max(2, Math.ceil(el.clientWidth / group) + 1));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const onTouchStart = () => {
    window.clearTimeout(resume.current);
    setTouching(true);
  };
  // Après un toucher, on laisse le temps de regarder avant de repartir.
  const onTouchEnd = () => {
    resume.current = window.setTimeout(() => setTouching(false), 2500);
  };

  const classes = [styles.marquee, styles[`speed${speed}`], (paused || touching) && styles.paused]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} role="region" aria-label={label}>
      <div
        ref={viewport}
        className={styles.viewport}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {/* Un tour = une copie : la piste recule de 1/copies de sa longueur. */}
        <div
          className={styles.track}
          style={{ '--marquee-shift': `${-100 / copies}%` } as CSSProperties}
        >
          <div className={styles.group} data-group>
            {children}
          </div>
          {Array.from({ length: copies - 1 }, (_, i) => (
            <div key={i} className={styles.group} aria-hidden="true" inert>
              {children}
            </div>
          ))}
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
