# visend-frontend

Interfaces web de VISEND (Publique, E-commerçant, Administration), construites avec React 19, Vite 8 et TypeScript 6 en mode strict.

> **État :** socle technique uniquement (version 0.1.0). **Aucun écran VISEND n'est développé.** La règle absolue de la mission (§2) impose des maquettes Figma validées avant toute intégration. L'application n'affiche qu'un écran technique provisoire.

## Rôle du dépôt

Ce dépôt porte la présentation, le design system en code et le client d'API. **Aucune règle métier** et **aucun secret** n'y vivent. Voir `../docs/architecture/frontend-architecture.md`.

## Prérequis

Docker. **Aucune installation de Node locale n'est nécessaire** : les commandes tournent dans `node:26.13.1-alpine`. Si vous préférez Node en local, utilisez la version indiquée dans `.nvmrc`.

## Commandes

Ces commandes ont été vérifiées le 16/11/2026, y compris `make verify` avec la configuration ESLint en place. `make lint` échoue volontairement si `eslint.config.js` ne charge pas les règles attendues, pour éviter un faux succès.

| Commande                                          | Effet                                                     |
| ------------------------------------------------- | --------------------------------------------------------- |
| `make install`                                    | `npm ci` à partir de `package-lock.json`                  |
| `make typecheck`                                  | `tsc --noEmit`                                            |
| `make lint` / `make format` / `make format-check` | ESLint et Prettier                                        |
| `make test` / `make coverage`                     | Vitest + Testing Library (seuil de 80 % des lignes)       |
| `make build`                                      | Build de production dans `dist/`                          |
| `make audit`                                      | Vulnérabilités des dépendances de production              |
| `make verify`                                     | lint + format + types + couverture + build                |
| `make image`                                      | Image `visend-frontend:local` (Nginx non root, port 8080) |

Pour lancer toute la plateforme, ou le serveur de développement avec rechargement à chaud, utilisez `../visend-infrastructure`.

## Structure

```text
src/app/          point d'entrée et écran technique provisoire
src/shared/api/   client HTTP (même origine, CSRF, format d'erreur standard)
src/shared/lib/   utilitaires (formatage des montants en XOF)
src/styles/       design tokens (proposition, docs/design/design-system.md)
src/test/         configuration des tests
```

L'organisation cible par fonctionnalité (`features/`, `layouts/`) sera créée avec les premiers écrans validés.

## Variables d'environnement

Voir `.env.example`. **Toute variable `VITE_*` se retrouve dans le JavaScript public** : n'y mettez jamais de secret.

## Limites connues

- `npm audit` signale 7 vulnérabilités **modérées** dans les dépendances **de développement** (minimatch, via typescript-eslint). Les dépendances de production en ont 0. Il faut suivre les mises à jour de typescript-eslint plutôt que forcer une correction cassante.
- `eslint.config.js` est protégé par un hook ECC : Claude Code ne peut pas le modifier directement. Toute évolution est préparée dans un fichier à part, puis mise en place par le fondateur.
