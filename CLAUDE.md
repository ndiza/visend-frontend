# CLAUDE.md — visend-frontend

Ce fichier complète le `CLAUDE.md` racine, qu'il faut lire en premier.

## Règles propres au frontend

1. **Écrans (DEC-92)** : plus besoin de maquette Figma. Structure tirée des wireframes v1 et de `docs/design/screen-inventory.md`, style tiré de `docs/design/inspirations/`. Chaque écran est validé par le fondateur dans son navigateur, en format téléphone. Aucun code interne (DEC-xx, PD-xx…) affiché à l'utilisateur.
2. **Aucune règle métier côté client.** Visibilité, commissions, statuts et calculs d'argent viennent de l'API. Les gardes de route servent au confort, pas à la sécurité.
3. **Montants :** entiers XOF fournis par l'API, affichés avec `formatXof`. Jamais de calcul financier.
4. **Appels API :** toujours via `shared/api/client.ts` (même origine, CSRF). Jamais de jeton dans `localStorage`.
5. **Sécurité :** `dangerouslySetInnerHTML` est interdit. Aucun secret dans les variables `VITE_*`.
6. **Accessibilité :** WCAG 2.2 AA, libellés visibles, focus visible, un statut n'est jamais signalé par la couleur seule.
7. **Organisation :** par fonctionnalité (`src/features/<domaine>/`). `shared/ui` est réservé au design system.

## Commandes

`make verify` avant de déclarer une tâche terminée. Les commandes tournent dans Docker et le chemin du dépôt contient un espace : gardez les guillemets autour de `$(CURDIR)` dans le Makefile.
