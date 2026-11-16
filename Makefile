# Commandes du frontend. Tout s'exécute dans un conteneur Node : aucune installation locale requise.
NODE_IMAGE := node:26.13.1-alpine
NODE := docker run --rm -u $(shell id -u):$(shell id -g) -e HOME=/tmp \
	-e npm_config_update_notifier=false -e npm_config_fund=false \
	-v "$(CURDIR)":/app -w /app $(NODE_IMAGE)

.DEFAULT_GOAL := help
.PHONY: help install lint format format-check typecheck test coverage build audit verify image

help: ## Liste les commandes
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

install: ## Installe les dépendances (npm ci, d'après package-lock.json)
	$(NODE) npm ci

lint: ## ESLint (échoue si la configuration ne charge aucune règle, pour éviter un faux succès)
	@$(NODE) sh -c "npx eslint --print-config src/app/App.tsx | grep -q 'no-restricted-syntax'" \
		|| { echo "ERREUR : eslint.config.js ne définit pas les règles attendues (voir README, limites connues)."; exit 1; }
	$(NODE) npm run lint

format: ## Formate le code (Prettier)
	$(NODE) npm run format

format-check: ## Vérifie le formatage
	$(NODE) npm run format:check

typecheck: ## Vérification TypeScript
	$(NODE) npm run typecheck

test: ## Tests unitaires et de composants (Vitest)
	$(NODE) npm test

coverage: ## Tests + couverture (seuil 80 % des lignes)
	$(NODE) npm run coverage

build: ## Build de production dans dist/
	$(NODE) npm run build

audit: ## Vulnérabilités des dépendances de production
	$(NODE) npm audit --omit=dev

verify: lint format-check typecheck coverage build ## Toutes les barrières qualité locales

image: ## Image de production visend-frontend:local
	docker build -t visend-frontend:local .
