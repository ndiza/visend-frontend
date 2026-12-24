import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

import { formatXof } from '../../shared/lib/money';
import { Icon } from './icons';
import type { IconName } from './icons';
import { useInView } from './useInView';
import styles from './AccessSection.module.css';

/**
 * Identité « Access Digital » (DEC-117) : l'arc du logo, les trois accès que donne la
 * plateforme et quelques faits chiffrés. Aucun chiffre inventé : tout vient des règles
 * confirmées (aucun frais par commande, commission en 24 h, retours pris en charge
 * les 3 premiers mois) ou de l'API (nombre de niveaux).
 */

/** Arc du logo, tracé à l'apparition (souligne un mot du titre). */
export function BrandArc() {
  return (
    <svg className={styles.arc} viewBox="0 0 300 24" aria-hidden="true">
      <path d="M4 18 C 90 2, 210 2, 296 14" pathLength={1} />
    </svg>
  );
}

/** Grille de points « digitale » derrière le titre de l'accueil (décor). */
export function HeroGrid() {
  return <div className={styles.heroGrid} aria-hidden="true" />;
}

/** Petite étiquette de marque au-dessus du titre de l'accueil. */
export function BrandTag() {
  return (
    <span className={styles.tag}>
      <span className={styles.tagDot} aria-hidden="true" />
      Access Digital Groupe · Sénégal
    </span>
  );
}

const PILLARS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'bag',
    title: 'Accès aux produits',
    text: 'Photos et vidéos prêtes, selon votre niveau. Rien à acheter.',
  },
  {
    icon: 'users',
    title: 'Accès à vos clients',
    text: 'Vous partagez sur WhatsApp. Nous livrons et encaissons.',
  },
  {
    icon: 'wallet',
    title: 'Accès à vos gains',
    text: 'Sur Wave ou Orange Money, 24 h après l’encaissement.',
  },
];

/** Section « Votre accès au commerce digital » : trois accès, qui apparaissent l'un après l'autre. */
export function AccessPillars() {
  const [ref, visible] = useInView<HTMLElement>();
  return (
    <section
      ref={ref}
      className={`${styles.access} ${visible ? styles.visible : ''}`}
      aria-labelledby="access"
    >
      <div className={styles.grid} aria-hidden="true" />
      <div className={styles.head}>
        <span className={styles.kicker}>Access Digital</span>
        <h2 id="access" className={styles.title}>
          Votre accès au <span className={styles.accent}>commerce digital</span>
          <BrandArc />
        </h2>
      </div>
      <ol className={styles.pillars}>
        {PILLARS.map((pillar, i) => (
          <li key={pillar.title} className={styles.pillar} style={{ '--i': i } as CSSProperties}>
            <span className={styles.index} aria-hidden="true">
              0{i + 1}
            </span>
            <span className={styles.icon}>
              <Icon name={pillar.icon} />
            </span>
            <h3>{pillar.title}</h3>
            <p>{pillar.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Nombre qui monte de 0 à sa valeur à l'apparition (immobile si animations réduites). */
function CountUp({ value, run }: { value: number; run: boolean }) {
  // Avancement de l'animation (0 → 1), mis à jour seulement par la boucle d'animation.
  const [progress, setProgress] = useState<number | null>(null);
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    if (!run || reduced || value === 0) return;
    let frame = 0;
    // Le départ est l'heure de la première image. `performance.now()` pris ici peut être plus
    // récent que l'heure que le navigateur passe aux images suivantes (onglet en arrière-plan,
    // téléphone lent) : l'avancement devenait négatif et la page affichait « -25 » ou « -31 ».
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(Math.max((now - start) / 1100, 0), 1);
      setProgress(t);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, value]);
  const shown = progress === null ? value : Math.round(value * (1 - (1 - progress) ** 3));
  return <>{shown}</>;
}

/**
 * Bande de faits chiffrés. `levels` vient de l'API (nombre de niveaux d'abonnement).
 * DEC-160 : « 24 h » n'apparaît jamais seul (promesse complète, après l'encaissement).
 * DEC-173 : aucune exception à afficher pour « 0 F CFA de frais par commande » : Access
 * Digital Groupe paie tous les retours, tout le temps.
 */
export function FactsBand({ levels }: { levels: number | null }) {
  const [ref, visible] = useInView<HTMLDivElement>();
  const counted = [
    ...(levels ? [{ value: levels, unit: '', label: 'niveaux d’abonnement' }] : []),
    { value: 5, unit: ' jours', label: 'de rappel avant l’échéance de votre abonnement' },
  ];
  return (
    <div ref={ref} className={`${styles.facts} ${visible ? styles.visible : ''}`}>
      <div className={styles.fact}>
        <strong>{formatXof(0)}</strong>
        <span>de frais par commande</span>
        <p className={styles.factNote}>hors abonnement mensuel.</p>
      </div>
      <div className={styles.fact}>
        <span>Commission versée sous 24 h après l’encaissement</span>
      </div>
      {counted.map((fact) => (
        <div key={fact.label} className={styles.fact}>
          <strong>
            <CountUp value={fact.value} run={visible} />
            {fact.unit}
          </strong>
          <span>{fact.label}</span>
        </div>
      ))}
    </div>
  );
}
