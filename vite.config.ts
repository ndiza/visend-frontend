/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En développement, Vite relaie /api et /healthz vers le backend : même origine, donc
// cookie de session et CSRF fonctionnent comme en production (ADR-0006).
const apiProxyTarget = process.env.VITE_DEV_API_PROXY ?? 'http://localhost:8000';

export default defineConfig({
  plugins: [react()],
  build: {
    // Polices toujours en fichiers séparés : la CSP de production (font-src 'self') bloque
    // les polices intégrées en « data: ». Les autres petits fichiers suivent la règle de Vite.
    assetsInlineLimit: (file) =>
      file.endsWith('.woff2') || file.endsWith('.woff') ? false : undefined,
  },
  server: {
    host: true,
    port: 5173,
    // Le rapport de couverture (make verify) s'écrit dans coverage/ : sans cette exclusion,
    // chaque lancement des tests rechargeait en boucle les pages ouvertes dans le navigateur.
    watch: { ignored: ['**/coverage/**'] },
    proxy: {
      '/api': { target: apiProxyTarget, changeOrigin: false },
      '/healthz': { target: apiProxyTarget, changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Parcours complets (rendu de toute l'application) : 5 s par défaut est trop juste quand la
    // couverture est mesurée sur une machine chargée. Chaque attente garde sa limite de 6 s
    // (asyncUtilTimeout, src/test/setup.ts).
    testTimeout: 30_000,
    // B9 : sur une machine chargée (peu de mémoire/CPU libres), trop de fichiers de test en
    // parallèle fait gonfler le temps de rendu jsdom au point de dépasser le délai d'attente,
    // de façon intermittente (flaky). On limite la concurrence pour rendre la suite stable,
    // au prix d'une durée totale un peu plus longue.
    pool: 'threads',
    maxWorkers: 1,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/**/*.test.{ts,tsx}', 'src/test/**', 'src/vite-env.d.ts'],
      thresholds: { lines: 80 },
    },
  },
});
