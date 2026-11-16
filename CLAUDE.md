# CLAUDE.md — visend-frontend

Ce fichier complète le `CLAUDE.md` racine, qu'il faut lire en premier.

## Règles propres au frontend

1. **Pas d'écran sans maquette Figma validée** (MISSION §2). Vérifiez le statut dans `docs/design/ui-components.md §4` avant d'intégrer un écran.
2. **Aucune règle métier côté client.** Visibilité, commissions, statuts et calculs d'argent viennent de l'API. Les gardes de route servent au confort, pas à la sécurité.
3. **Montants :** entiers XOF fournis par l'API, affichés avec `formatXof`. Jamais de calcul financier.
4. **Appels API :** toujours via `shared/api/client.ts` (même origine, CSRF). Jamais de jeton dans `localStorage`.
5. **Sécurité :** `dangerouslySetInnerHTML` est interdit. Aucun secret dans les variables `VITE_*`.
6. **Accessibilité :** WCAG 2.2 AA, libellés visibles, focus visible, un statut n'est jamais signalé par la couleur seule.
7. **Organisation :** par fonctionnalité (`src/features/<domaine>/`). `shared/ui` est réservé au design system.

## Commandes

`make verify` avant de déclarer une tâche terminée. Les commandes tournent dans Docker et le chemin du dépôt contient un espace : gardez les guillemets autour de `$(CURDIR)` dans le Makefile.
