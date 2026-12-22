/** Icônes des écrans d'accès (décoratives : le libellé du champ porte le sens). */
const PATHS = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM11 18h2',
  key: 'M14 10a4 4 0 1 1-1.2 2.9L5 20.6 3.4 19l1.4-1.4L3.6 16.4 5 15l1.2 1.2 1.4-1.4-1.2-1.2 3.7-3.7A4 4 0 0 1 14 10Z',
  check: 'M5 12.5 10 17l9-10',
  userPlus: 'M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM3 20a7 7 0 0 1 14 0M19 8v6M16 11h6',
  /* Adresse introuvable (relecture du 22/12) : une boussole plutôt que l'icône « personne ». */
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5.5-5.5 2 2-5.5 5.5-2Z',
} as const;

export type AuthIconName = keyof typeof PATHS;

export function AuthIcon({ name, size = 20 }: { name: AuthIconName; size?: number }) {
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
