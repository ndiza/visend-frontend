import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Les écrans enchaînent plusieurs appels d'API simulés : 1 s par défaut rend les tests
// instables quand la machine est chargée.
configure({ asyncUtilTimeout: 3000 });

afterEach(() => {
  cleanup();
});
