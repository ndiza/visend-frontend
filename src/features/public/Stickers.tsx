import type { CSSProperties, ReactNode } from 'react';

import { Icon } from './icons';
import type { IconName } from './icons';
import { useInView } from './useInView';
import styles from './Stickers.module.css';

export type Motion = 'bounce' | 'float' | 'drive' | 'pulse' | 'wiggle' | 'none';

/**
 * Icône « sticker » : pastille verte en relief avec une petite animation en boucle
 * (immobile si l'utilisateur a réduit les animations). Décorative : le texte voisin porte le sens.
 */
export function IconSticker({
  name,
  motion = 'bounce',
  tone = 'green',
  size = 'md',
  delay = 0,
}: {
  name: IconName;
  motion?: Motion | undefined;
  tone?: 'green' | 'soft' | 'gold' | 'light';
  size?: 'sm' | 'md' | 'lg';
  delay?: number;
}) {
  const px = size === 'lg' ? 30 : size === 'sm' ? 18 : 24;
  return (
    <span
      className={`${styles.sticker} ${styles[tone]} ${styles[size]}`}
      style={{ '--delay': `${delay}s` } as CSSProperties}
      aria-hidden="true"
    >
      <span className={styles[motion]}>
        <Icon name={name} size={px} />
      </span>
    </span>
  );
}

/** Carton aux couleurs du groupe (décor « sticker » des images de la marque). */
export function ParcelSticker({
  size = 120,
  className = '',
}: {
  size?: number;
  className?: string | undefined;
}) {
  return (
    <svg
      className={`${styles.parcel} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
    >
      <ellipse cx="60" cy="108" rx="42" ry="6" fill="rgb(17 19 17 / 12%)" />
      <path d="M60 20 102 38v48L60 104 18 86V38Z" fill="#c99a62" />
      <path d="M60 20 102 38 60 56 18 38Z" fill="#e2b984" />
      <path d="M60 56v48L18 86V38Z" fill="#d6a870" />
      <path d="M39 29l42 18v12l-8-3V47L31 32Z" fill="#b98a55" opacity=".55" />
      <path
        d="M26 66c8-9 18-12 30-9"
        stroke="#0b8a5c"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <text
        x="27"
        y="80"
        fontSize="8.5"
        fontWeight="800"
        fill="#1d1f1c"
        transform="skewY(23) translate(0 -14)"
      >
        ACCESS
      </text>
      <text
        x="27"
        y="89"
        fontSize="8.5"
        fontWeight="800"
        fill="#1d1f1c"
        transform="skewY(23) translate(0 -14)"
      >
        DIGITAL
      </text>
    </svg>
  );
}

/** Petits traits « éclat » qui soulignent une icône (décor des images de la marque). */
export function Burst({ className = '' }: { className?: string | undefined }) {
  return (
    <svg
      className={`${styles.burst} ${className}`}
      width="34"
      height="34"
      viewBox="0 0 34 34"
      aria-hidden="true"
    >
      <path
        d="M6 14 2 8M15 8V2M24 13l5-5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Fait apparaître son contenu (montée douce) quand il entre à l'écran. */
export function Reveal({
  children,
  className = '',
  as: Tag = 'div',
  label,
}: {
  children: ReactNode;
  className?: string | undefined;
  as?: 'div' | 'section' | 'ul' | 'ol';
  label?: string | undefined;
}) {
  const [ref, visible] = useInView<HTMLElement>(0.15);
  return (
    <Tag
      ref={ref as never}
      aria-label={label}
      className={`${styles.reveal} ${visible ? styles.revealed : ''} ${className}`}
    >
      {children}
    </Tag>
  );
}
