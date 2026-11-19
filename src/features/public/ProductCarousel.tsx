import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';

import { Icon } from './icons';
import styles from './ProductCarousel.module.css';

/** Pixels parcourus par seconde en lecture automatique. */
const SPEED = 40;
/** Délai sans geste avant que le défilement automatique reprenne. */
const RESUME_AFTER_MS = 3000;
/** Au-delà de ce déplacement, un glisser à la souris n'est plus un clic. */
const DRAG_THRESHOLD = 6;

/**
 * Carrousel des produits publics :
 * - défile seul, en boucle ;
 * - se pousse au doigt, se fait glisser à la souris, avance ou recule avec les flèches ;
 * - s'arrête au survol, au focus, à chaque geste, et reprend 3 s après le dernier ;
 * - bouton Pause / Lecture (WCAG 2.2.2) ; pas de lecture automatique si animations réduites.
 * La 2e copie, qui rend la boucle continue, est cachée aux lecteurs d'écran.
 */
export function ProductCarousel({ label, children }: { label: string; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const hovered = useRef(false);
  const focused = useRef(false);
  const idleUntil = useRef(0);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const holdAutoplay = () => {
    idleUntil.current = performance.now() + RESUME_AFTER_MS;
  };

  /** Garde la position dans la 1re moitié : la 2e est la copie qui boucle. */
  const wrap = () => {
    const el = scroller.current;
    if (!el) return;
    const half = el.scrollWidth / 2;
    if (half <= 0) return;
    if (el.scrollLeft >= half) el.scrollLeft -= half;
    else if (el.scrollLeft <= 0) el.scrollLeft += half;
  };

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const idle =
        !pausedRef.current &&
        !hovered.current &&
        !focused.current &&
        !drag.current &&
        now >= idleUntil.current;
      if (idle && el.scrollWidth > el.clientWidth) {
        // scrollLeft est arrondi par le navigateur : on cumule les fractions de pixel.
        carry += (SPEED * dt) / 1000;
        const step = Math.floor(carry);
        if (step > 0) {
          carry -= step;
          el.scrollLeft += step;
          wrap();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const step = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    holdAutoplay();
    const card = el.querySelector<HTMLElement>('[data-card]');
    const distance = (card?.offsetWidth ?? 240) + 12;
    if (direction < 0 && el.scrollLeft < distance) el.scrollLeft += el.scrollWidth / 2;
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  // Glisser à la souris (au doigt, le défilement natif suffit).
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    holdAutoplay();
    if (e.pointerType !== 'mouse' || !scroller.current) return;
    drag.current = { x: e.clientX, left: scroller.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = scroller.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > DRAG_THRESHOLD) d.moved = true;
    if (d.moved) {
      el.scrollLeft = d.left - dx;
      wrap();
    }
  };
  const endDrag = () => {
    holdAutoplay();
    // On laisse passer l'événement click avant d'oublier le glisser.
    window.setTimeout(() => {
      drag.current = null;
    }, 0);
  };

  return (
    <div
      className={styles.carousel}
      role="region"
      aria-roledescription="carrousel"
      aria-label={label}
    >
      <div
        ref={scroller}
        className={styles.scroller}
        onScroll={wrap}
        onDragStart={(e) => e.preventDefault()}
        onWheel={holdAutoplay}
        onTouchStart={holdAutoplay}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') hovered.current = true;
        }}
        onPointerLeave={() => {
          hovered.current = false;
          if (drag.current) endDrag();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          holdAutoplay();
        }}
        onClickCapture={(e) => {
          // Un glisser ne doit pas ouvrir la carte sous la souris.
          if (drag.current?.moved) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        <div className={styles.track}>
          <div className={styles.group}>{children}</div>
          <div className={styles.group} aria-hidden="true" inert>
            {children}
          </div>
        </div>
      </div>

      <div className={styles.controls}>
        <button type="button" className={styles.control} onClick={() => step(-1)}>
          <Icon name="arrowLeft" size={20} />
          <span className={styles.visuallyHidden}>Produit précédent</span>
        </button>
        <button
          type="button"
          className={styles.control}
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
        >
          <Icon name={paused ? 'play' : 'pause'} size={16} />
          <span className={styles.visuallyHidden}>
            {paused ? `Relancer le défilement : ${label}` : `Mettre en pause : ${label}`}
          </span>
        </button>
        <button type="button" className={styles.control} onClick={() => step(1)}>
          <Icon name="arrowRight" size={20} />
          <span className={styles.visuallyHidden}>Produit suivant</span>
        </button>
      </div>
    </div>
  );
}
