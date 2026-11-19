/** Petites icônes des pages publiques (SVG, décoratives : le texte voisin porte le sens). */
const PATHS = {
  box: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Zm0 0 9 4.5m0 0 9-4.5M12 12v9',
  truck:
    'M2 6h11v10H2zM13 10h4l4 3.5V16h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4.5l3 2',
  tag: 'M3 12V4h8l10 10-8 8L3 12Zm5-4.5h.01',
  check: 'M5 12.5 10 17l9-10',
  phone:
    'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z',
  shield: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Zm-3.5 9 2.5 2.5 4.5-5',
  chat: 'M4 5h16v11H9l-5 4V5Z',
  coins:
    'M8 8c0-1.7 2.7-3 6-3s6 1.3 6 3-2.7 3-6 3-6-1.3-6-3Zm0 0v4c0 1.7 2.7 3 6 3s6-1.3 6-3V8M4 12c0-1.7 2.7-3 6-3M4 12v4c0 1.7 2.7 3 6 3 1.5 0 2.8-.3 3.9-.7',
  chart: 'M4 20V4m0 16h16M8 16v-4m4 4V9m4 7v-6m4 6V6',
  bag: 'M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
  pause: 'M9 5v14M15 5v14',
  arrowLeft: 'M19 12H6m5-6-6 6 6 6',
  arrowRight: 'M5 12h13m-5-6 6 6-6 6',
  play: 'M7 5v14l12-7L7 5Z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={PATHS[name]}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
