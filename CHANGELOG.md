# Changelog — visend-frontend

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versionnement : SemVer.

## [Non publié]

### Ajouté

- Socle React 19 + Vite 8 + TypeScript 6 (mode strict), proxy de développement vers l'API.
- Client HTTP (`apiFetch`) : même origine, en-tête CSRF, conversion du format d'erreur standard.
- `formatXof` : affichage des montants entiers en XOF.
- Design tokens CSS proposés, focus visible, respect de `prefers-reduced-motion`.
- Vitest + Testing Library (12 tests), Prettier, image Docker Nginx non root.
- Configuration ESLint (`eslint.config.js`) : règles recommandées JavaScript et TypeScript avec types, hooks React, React Refresh (Vite), interdiction de `dangerouslySetInnerHTML`, `eqeqeq`, `consistent-type-imports`.

### Corrigé

- `make lint` ne peut plus réussir avec une configuration ESLint vide (faux succès détecté à l'Étape E).
- `money.test.ts` : remplacement d'espaces insécables littéraux par des séquences d'échappement.

### Supprimé

- `src/probe.tsx` : fichier vide laissé par un conteneur pendant la vérification.
