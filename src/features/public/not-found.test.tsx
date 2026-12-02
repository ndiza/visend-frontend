import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { messageFor } from '../../shared/ui/notify';
import { mockApi, seller } from '../../test/api-mock';

function renderAt(path: string, routes: Record<string, unknown>) {
  mockApi(routes as Record<string, never>);
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Adresse inconnue', () => {
  it('un admin connecté voit « Page introuvable » et un lien vers son espace', async () => {
    renderAt('/admin/nimporte-quoi', {
      'GET /auth/me': { status: 200, body: { id: 'a', role: 'admin', username: 'fondateur' } },
    });
    expect(await screen.findByRole('link', { name: 'Aller à l’espace admin' })).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
  });

  it('un vendeur connecté retourne à son espace', async () => {
    renderAt('/app/n-existe-pas', { 'GET /auth/me': { status: 200, body: seller() } });
    expect(await screen.findByRole('link', { name: 'Aller à mon espace' })).toHaveAttribute(
      'href',
      '/app',
    );
  });

  it('un visiteur est invité à se connecter', async () => {
    renderAt('/ancienne-page', { 'GET /auth/me': { status: 403 } });
    expect(await screen.findByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/connexion',
    );
  });
});

describe('Notifications', () => {
  it('un calcul de prix n’affiche pas « Commande mise à jour »', () => {
    expect(messageFor('POST', '/admin/orders/o1/delivery-quote')).toBeNull();
    expect(messageFor('POST', '/seller/orders/quote')).toBeNull();
    expect(messageFor('POST', '/admin/orders/o1/delivery')).toBe('Commande mise à jour.');
    expect(messageFor('POST', '/seller/orders')).toMatch(/^Commande envoyée/);
  });

  it('pas de doublon sur les écrans qui confirment déjà eux-mêmes', () => {
    expect(messageFor('POST', '/seller/messages')).toBeNull();
    expect(messageFor('POST', '/admin/conversations/s1/messages')).toBeNull();
    expect(messageFor('POST', '/admin/announcements')).toBeNull();
    expect(messageFor('PATCH', '/admin/training-links/3')).toBeNull();
  });
});
