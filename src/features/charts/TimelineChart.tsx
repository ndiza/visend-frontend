import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import styles from './TimelineChart.module.css';

export type TimelineScale = 'day' | 'week' | 'month' | 'year';

/** Un point du graphique : début de période, valeur, et une précision facultative. */
export interface TimelinePoint {
  start: string;
  value: number;
  detail?: string;
}

const SCALES: { value: TimelineScale; label: string; range: string }[] = [
  { value: 'day', label: 'Jour', range: 'sur 30 jours' },
  { value: 'week', label: 'Semaine', range: 'sur 12 semaines' },
  { value: 'month', label: 'Mois', range: 'sur 12 mois' },
  { value: 'year', label: 'Année', range: 'sur 5 ans' },
];

const H = 220;
const PAD = { top: 16, right: 12, bottom: 28, left: 12 };

const MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

/** Libellé court d'une période : « 19/11 », « nov. », « 2026 ». */
function periodLabel(start: string, scale: TimelineScale): string {
  const [y, m, d] = start.split('-');
  if (scale === 'year') return y ?? start;
  if (scale === 'month') return MONTHS[Number(m) - 1] ?? start;
  return `${d}/${m}`;
}

/**
 * Graphique d'évolution commun (vendeur et admin) : courbe en aire, choix Jour / Semaine /
 * Mois / Année, valeur au survol ou au toucher, tableau caché pour les lecteurs d'écran.
 * Les valeurs viennent de l'API ; le composant ne calcule que leur somme pour l'affichage.
 */
export function TimelineChart({
  title,
  load,
  format,
  totalLabel,
  valueLabel,
  actions,
  reloadKey,
}: {
  title: string;
  load: (scale: TimelineScale) => Promise<TimelinePoint[]>;
  format: (value: number) => string;
  /** Texte après le total, par exemple « gagnées » : « … gagnées sur 12 mois ». */
  totalLabel: string;
  /** En-tête de la colonne des valeurs dans le tableau caché. */
  valueLabel: string;
  /** Commandes supplémentaires à côté du choix d'échelle (par exemple Ventes / Commandes). */
  actions?: ReactNode;
  /** Change quand la mesure affichée change, pour recharger. */
  reloadKey?: string;
}) {
  const [scale, setScale] = useState<TimelineScale>('month');
  const [loaded, setLoaded] = useState<{ key: string; points: TimelinePoint[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  // Identifiant sûr pour url(#…) : on retire les caractères spéciaux de useId.
  const gradient = `grad-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const titleId = useId();
  // Le dessin suit la largeur réelle : les textes gardent leur taille sur tous les écrans.
  const plotRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  const key = `${scale}|${reloadKey ?? ''}`;

  useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry?.contentRect.width ?? 640);
      if (width > 0) setW(Math.max(280, width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    load(scale)
      .then((points) => {
        if (!alive) return;
        setLoaded({ key, points });
        setFailed(false);
        setActive(null);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // `load` change à chaque rendu chez l'appelant : on recharge sur la clé seulement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const points = loaded?.key === key ? loaded.points : [];
  const max = Math.max(1, ...points.map((p) => p.value));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (points.length > 1 ? (i / (points.length - 1)) * innerW : innerW / 2);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const line = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(' ');
  const area = points.length
    ? `${line} L${x(points.length - 1).toFixed(1)},${PAD.top + innerH} L${x(0).toFixed(1)},${PAD.top + innerH} Z`
    : '';
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const shown = active !== null ? points[active] : undefined;
  const range = SCALES.find((s) => s.value === scale)?.range ?? '';
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(3, Math.floor(W / 90))));

  return (
    <section className={styles.chart} aria-labelledby={titleId}>
      <div className={styles.head}>
        <div>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <p className={styles.total}>
            {shown ? (
              <>
                <strong>{format(shown.value)}</strong>
                <span>
                  {periodLabel(shown.start, scale)}
                  {shown.detail ? ` · ${shown.detail}` : ''}
                </span>
              </>
            ) : (
              <>
                <strong>{loaded ? format(total) : '…'}</strong>
                <span>
                  {totalLabel} {range}
                </span>
              </>
            )}
          </p>
        </div>
        <div className={styles.controls}>
          {actions}
          <div className={styles.scales} role="group" aria-label="Période du graphique">
            {SCALES.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={scale === s.value}
                className={styles.scale}
                onClick={() => setScale(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {failed ? (
        <p className={styles.muted}>Le graphique n’est pas disponible pour le moment.</p>
      ) : (
        <div ref={plotRef} className={styles.plot} onMouseLeave={() => setActive(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} aria-hidden="true">
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2ec48c" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#2ec48c" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <line
                key={f}
                x1={PAD.left}
                x2={W - PAD.right}
                y1={PAD.top + innerH * (1 - f)}
                y2={PAD.top + innerH * (1 - f)}
                className={styles.grid}
              />
            ))}
            {area && (
              <path key={`a-${key}`} d={area} fill={`url(#${gradient})`} className={styles.area} />
            )}
            {line && <path key={`l-${key}`} d={line} className={styles.line} />}
            {points.map((p, i) => (
              <g key={p.start}>
                {i % labelEvery === 0 || i === points.length - 1 ? (
                  <text x={x(i)} y={H - 8} className={styles.axis} textAnchor="middle">
                    {periodLabel(p.start, scale)}
                  </text>
                ) : null}
                <circle
                  cx={x(i)}
                  cy={y(p.value)}
                  r={active === i ? 6 : 3.5}
                  className={active === i ? styles.dotActive : styles.dot}
                />
                {/* Zone de survol / toucher, une colonne par période. */}
                <rect
                  x={x(i) - innerW / Math.max(points.length, 1) / 2}
                  y={0}
                  width={innerW / Math.max(points.length, 1)}
                  height={H}
                  fill="transparent"
                  onMouseEnter={() => setActive(i)}
                  onTouchStart={() => setActive(i)}
                />
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* Le tableau est enveloppé : un <caption> peut sortir du masquage d'un <table>. */}
      <div className={styles.visuallyHidden}>
        <table>
          <caption>
            {title} {range}
          </caption>
          <thead>
            <tr>
              <th scope="col">Période</th>
              <th scope="col">{valueLabel}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.start}>
                <th scope="row">{periodLabel(p.start, scale)}</th>
                <td>
                  {format(p.value)}
                  {p.detail ? ` (${p.detail})` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
