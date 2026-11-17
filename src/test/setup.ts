import '@testing-library/jest-dom/vitest';
import { cleanup, configure, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeAll } from 'vitest';

// Délai d'attente des requêtes findBy*. Il ne doit mesurer que l'application : le démarrage
// à froid est absorbé par l'échauffement ci-dessous.
configure({ asyncUtilTimeout: 3000 });

/**
 * Échauffement, une fois par fichier de test (Vitest isole chaque fichier).
 *
 * Cause mesurée de l'instabilité : le premier rendu d'un fichier coûtait environ 0,8 s à froid
 * (premier rendu React dans jsdom ~300 ms, première Response simulée ~270 ms, première
 * recherche par rôle ~250 ms), jusqu'à 4 s avec la couverture et 4 fichiers en parallèle.
 * Ce coût était imputé au délai du premier test. On le paie ici, hors de tout test.
 */
beforeAll(async () => {
  render(
    createElement(
      'main',
      null,
      createElement('h1', null, 'Échauffement'),
      createElement('label', { htmlFor: 'w' }, 'Champ'),
      createElement('input', { id: 'w' }),
      createElement('a', { href: '#x' }, 'Lien'),
      createElement('button', { type: 'button' }, 'Bouton'),
    ),
  );
  screen.getByRole('heading', { level: 1, name: 'Échauffement' });
  screen.getByRole('button', { name: 'Bouton' });
  screen.getByLabelText('Champ');
  await new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  }).json();
  cleanup();
});

afterEach(() => {
  cleanup();
});
