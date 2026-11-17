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

## Tester les écrans d'accès (SC-02 à SC-05)

1. Démarrer : `cd ../visend-infrastructure && make dev-up`, puis ouvrir <http://localhost:5173>.
2. Format téléphone : outils de développement du navigateur (F12), puis mode appareil (Ctrl+Maj+M).
3. Sur un vrai téléphone (même Wi-Fi) : `http://<IP de l'ordinateur>:5173`. L'IP s'obtient avec `hostname -I` (premier nombre). Django refuse par défaut une adresse inconnue (erreur 400). Il faut l'autoriser dans `visend-infrastructure/.env` :
   `DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,<IP>` et ajouter `,http://<IP>:5173` à `DJANGO_CSRF_TRUSTED_ORIGINS`, puis relancer `make dev-up`. L'IP change avec le réseau Wi-Fi.
4. Lien WhatsApp de « Mot de passe oublié » : `VITE_SUPPORT_WHATSAPP=221XXXXXXXXX` dans `visend-frontend/.env.local` (non versionné). Sans réglage, le texte s'affiche sans lien.
5. Code SMS en local : il n'est pas envoyé, il s'affiche dans les logs du backend :
   `docker compose -f compose.yml -f compose.dev.yml logs backend | grep "code de confirmation"`.

## Variables d'environnement

Voir `.env.example`. **Toute variable `VITE_*` se retrouve dans le JavaScript public** : n'y mettez jamais de secret.

## Limites connues

- `npm audit` signale 7 vulnérabilités **modérées** dans les dépendances **de développement** (minimatch, via typescript-eslint). Les dépendances de production en ont 0. Il faut suivre les mises à jour de typescript-eslint plutôt que forcer une correction cassante.
- Pas de test visuel automatisé : Chrome n'est pas installé sur la machine de développement.
- « Mot de passe oublié » n'est pas encore actif (DEC-87, attend le prestataire SMS, PD-45).
- `eslint.config.js` est protégé par un hook ECC : Claude Code ne peut pas le modifier directement. Toute évolution est préparée dans un fichier à part, puis mise en place par le fondateur.
