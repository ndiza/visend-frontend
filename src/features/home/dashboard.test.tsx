import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });

const PRODUCT = {
  id: 'p1',
  name: 'Montre connectée',
  description: '',
  price_xof: 25_000,
  commission_xof: 5_000,
  stock_available: 9,
  is_available: true,
  media: [],
};

function renderAt(path: string, extra: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: me },
    ...sellerSpace(),
    'GET /seller/products?available=true': {
      status: 200,
      body: { count: 6, next: null, previous: null, results: [PRODUCT] },
    },
    'GET /seller/commissions/timeline?scale=week': {
      status: 200,
      body: { scale: 'week', points: [{ start: '2026-11-16', amount_xof: 3_000, orders: 1 }] },
    },
    ...extra,
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Accueil vendeur en tableau de bord', () => {
  it('montre le graphique des commissions et change d’échelle', async () => {
    const calls = renderAt('/app');
    const chart = await screen.findByRole('region', { name: 'Mes commissions' });
    expect(await within(chart).findByText('gagnées sur 12 mois')).toBeVisible();
    // Total des points renvoyés par l'API, une fois chargés.
    expect(await within(chart).findByText(/^13\s?500 F/)).toBeVisible();

    fireEvent.click(within(chart).getByRole('button', { name: 'Semaine' }));
    expect(await within(chart).findByText('gagnées sur 12 semaines')).toBeVisible();
    expect(within(chart).getByRole('button', { name: 'Semaine' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(calls.map((c) => c.key)).toContain('GET /seller/commissions/timeline?scale=week');
  });

  it('montre le catalogue de son niveau avec un bouton pour vendre', async () => {
    renderAt('/app');
    const section = await screen.findByRole('region', { name: 'Le catalogue pour vous' });
    expect(within(section).getByText('Montre connectée')).toBeVisible();
    expect(within(section).getByRole('link', { name: 'Tout voir (6)' })).toHaveAttribute(
      'href',
      '/app/catalogue',
    );
    expect(
      within(section).getByRole('button', { name: 'Vendre ce produit : Montre connectée' }),
    ).toBeEnabled();
  });

  it('la bannière annonce les produits disponibles et se met en pause', async () => {
    renderAt('/app');
    const banner = await screen.findByRole('region', { name: 'À la une' });
    expect(
      await within(banner).findByText('6 produits disponibles à vendre aujourd’hui'),
    ).toBeVisible();
    const pause = within(banner).getByRole('button', { name: 'Pause' });
    fireEvent.click(pause);
    expect(within(banner).getByRole('button', { name: 'Lecture' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('la barre du haut propose « Nouvelle commande » et le compte, sans retour sur l’Accueil', async () => {
    renderAt('/app');
    const header = await screen.findByRole('banner');
    expect(await within(header).findByRole('link', { name: 'Nouvelle commande' })).toHaveAttribute(
      'href',
      '/app/commandes/nouvelle',
    );
    expect(within(header).getByRole('link', { name: 'Mon compte' })).toHaveAttribute(
      'href',
      '/app/compte',
    );
    expect(within(header).queryByRole('link', { name: /Retour/ })).toBeNull();
  });
});

describe('Bouton retour', () => {
  it.each([
    ['/app/compte', 'Retour à l’accueil', '/app'],
    ['/app/commissions', 'Retour à l’accueil', '/app'],
    ['/app/catalogue', 'Retour à l’accueil', '/app'],
  ])('%s : « %s »', async (path, label, href) => {
    renderAt(path, {
      'GET /seller/payouts': {
        status: 200,
        body: { count: 0, next: null, previous: null, results: [] },
      },
      'GET /seller/commissions': {
        status: 200,
        body: { count: 0, next: null, previous: null, results: [] },
      },
      'GET /seller/products': {
        status: 200,
        body: { count: 0, next: null, previous: null, results: [] },
      },
    });
    const header = await screen.findByRole('banner');
    expect(within(header).getByRole('link', { name: label })).toHaveAttribute('href', href);
  });

  it('ramène de la fiche produit au catalogue', async () => {
    renderAt('/app/catalogue/p1', { 'GET /seller/products/p1': { status: 200, body: PRODUCT } });
    const back = await screen.findByRole('link', { name: 'Retour au catalogue' });
    fireEvent.click(back);
    expect(await screen.findByRole('heading', { name: 'Catalogue' })).toBeVisible();
  });
});
