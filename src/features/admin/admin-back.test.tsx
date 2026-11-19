import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };

function renderAt(path: string) {
  mockApi({ 'GET /auth/me': { status: 200, body: ADMIN } });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Admin : bouton retour', () => {
  it.each(['/admin/journal', '/admin/reglages', '/admin/produits', '/admin/vendeurs'])(
    '%s propose de revenir à l’accueil admin',
    async (path) => {
      renderAt(path);
      expect(await screen.findByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute(
        'href',
        '/admin',
      );
    },
  );

  it('pas de retour sur l’accueil admin', async () => {
    renderAt('/admin');
    await screen.findByRole('navigation', { name: 'Navigation admin' });
    expect(screen.queryByRole('link', { name: 'Retour à l’accueil' })).toBeNull();
  });
});
