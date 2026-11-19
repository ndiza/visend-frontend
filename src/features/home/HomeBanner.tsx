import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import styles from './HomeBanner.module.css';

export interface Slide {
  id: string;
  eyebrow: string;
  title: string;
  action?: ReactNode;
  tone?: 'green' | 'warm' | 'blue';
}

const DELAY_MS = 5000;

/**
 * Bannière qui défile en haut de l'accueil vendeur. Les diapositives sont construites à partir
 * des données du vendeur (catalogue, commissions, abonnement) : aucune annonce n'est écrite
 * en dur côté serveur. S'arrête au survol, au focus et avec le bouton Pause (WCAG 2.2.2) ;
 * fixe si l'utilisateur a réduit les animations.
 */
export function HomeBanner({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;
  const current = count ? index % count : 0;

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (count < 2 || paused || hold || reduced) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), DELAY_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, hold]);

  if (!count) return null;
  const go = (i: number) => setIndex((i + count) % count);

  return (
    <section
      className={styles.banner}
      aria-roledescription="carrousel"
      aria-label="À la une"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start === null || end === undefined || Math.abs(end - start) < 40) return;
        go(current + (end < start ? 1 : -1));
      }}
    >
      <div className={styles.track}>
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className={`${styles.slide} ${styles[slide.tone ?? 'green']} ${i === current ? styles.current : ''}`}
            role="group"
            aria-roledescription="diapositive"
            aria-label={`${i + 1} sur ${count}`}
            aria-hidden={i !== current}
            inert={i !== current}
          >
            <span className={styles.eyebrow}>{slide.eyebrow}</span>
            <p className={styles.title}>{slide.title}</p>
            {slide.action}
            <span className={styles.orb} aria-hidden="true" />
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className={styles.controls}>
          <div className={styles.dots}>
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                className={styles.dot}
                aria-current={i === current}
                aria-label={`Afficher la diapositive ${i + 1}`}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className={styles.pause}
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? 'Lecture' : 'Pause'}
          </button>
        </div>
      )}
    </section>
  );
}
