# Changelog — visend-frontend

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versionnement : SemVer.

## [Non publié]

### Ajouté

- Commissions : « Mes commissions » (vendeur) et « Commissions à verser » (admin, 5ᵉ onglet). Plus aucun onglet « bientôt » côté vendeur.
- Espace admin : accueil (files de travail), vendeurs (CNI sur confirmation, comparaison des noms, valider / refuser / suspendre / réactiver), file des commandes et détail (étapes renvoyées par le serveur), livraisons Dakar (somme rapportée tapée et vérifiée, espèces reçues, retards, retours au dépôt), saisie hors Dakar au téléphone (produits gardés, numéros de réception, paiement tapé et vérifié, message au transporteur), réglages ; historique avec auteur, date, montants et références.
- Mes commandes (SC-15) : liste avec client, étape, ville, produits, montants, mention de livraison partielle ; filtre par étape (pilules avec compteurs), recherche par client, « Voir plus » ; rafraîchissement toutes les 30 s (étapes à jour en moins d'une minute).
- Détail d'une commande (SC-16) : commission et échéance, attente d'encaissement, produits gardés ou refusés, client, historique daté, annulation avec confirmation.
- Nouvelle commande (SC-14) en 3 étapes : produits (quantités, ajout depuis la liste, ruptures signalées), client final (champs obligatoires et facultatifs, villes avec gratuité à Dakar ou transport), récapitulatif (total à annoncer, mode de paiement, commission attendue, rappel d'annulation). Montants issus du devis de l'API ; envoi avec clé d'idempotence (pas de doublon après une coupure).

### Corrigé

- Tests instables : échauffement une fois par fichier (`src/test/setup.ts`) ; le démarrage à froid n'est plus imputé au délai du premier test.
- Build : les polices ne sont plus intégrées en `data:` (bloquées par la CSP de production).

- Fiche produit (SC-13) : galerie avec vignettes, prix, commission, stock, description, vidéos chargées seulement à la demande avec leur taille (aperçu par la première photo), médias à télécharger pour les partager, « Vendre ce produit » toujours visible, cas « pas disponible » et rupture.
- Messages WhatsApp « Renouveler » et « Monter de niveau » préremplis avec le nom, le numéro et le niveau (DEC-94).
- Catalogue vendeur (SC-12) : cartes produit (image, prix, commission mise en avant, stock exact, « Indisponible »), recherche, filtre « En stock », « Voir plus », incitation à monter de niveau (DEC-83), ventes bloquées avec explication (abonnement expiré, compte en vérification). « Vendre ce produit » ouvre la future Nouvelle commande.
- Identité « Halo » (DEC-93) : couleurs, police Plus Jakarta Sans hébergée (`@fontsource-variable/plus-jakarta-sans` 5.3.0), logo et favicon, boutons à flèche, animations (coupées si « réduire les animations »). Appliquée aux écrans d'accès.
- Espace vendeur : barre de 5 onglets (DEC-82), écran Accueil (SC-11 : bannières de compte et d'abonnement, niveau et échéance, commissions, commandes par étape), onglet Compte avec déconnexion. Les autres onglets affichent « Cet écran arrive bientôt ».
- Écrans d'accès SC-02 à SC-05 (exception DEC-86, sans maquette Figma) : inscription, code SMS (essais restants, renvoi après 60 s), CNI et compte Wave / Orange Money (contrôle du format et du poids avant envoi), connexion. Page d'attente provisoire après l'envoi des pièces.
- Retours du fondateur du 17/11/2026 (DEC-88 à DEC-90) : aucun code interne affiché ; aide sous le nom ; « Mot de passe oublié » renvoie vers WhatsApp (`VITE_SUPPORT_WHATSAPP`) ; préfixe +221 et clavier numérique ; bouton œil ; mot de passe de 8 caractères minimum ; bouton principal toujours actif, avec ce qui manque affiché sous chaque champ ; case des conditions obligatoire et page « Conditions d'utilisation » (texte à venir).
- Choix de la photo de CNI en français, avec aperçu ; numéros affichés au format 77 000 00 01 ; un test vérifie qu'aucun code interne n'apparaît à l'écran (41 tests).
- `Dockerfile` : argument de build `VITE_SUPPORT_WHATSAPP`.
- React Router 8.5.1 ; composants de base noir et blanc (`shared/ui`) en attendant PD-39.
- `apiFetch` accepte les envois de fichiers (`FormData`).
- 19 tests des écrans (29 au total).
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

- Écran technique provisoire et son test.
- `src/probe.tsx` : fichier vide laissé par un conteneur pendant la vérification.
