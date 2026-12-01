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
    'GET /seller/catalog/sections': {
      status: 200,
      body: [
        {
          category: { id: 'c1', name: 'High-Tech & Audio' },
          count: 14,
          products: [
            { ...PRODUCT, media: [{ id: 'm1', kind: 'video', download_url: '/v', size_bytes: 1 }] },
          ],
        },
        { category: null, count: 1, products: [{ ...PRODUCT, id: 'p2', name: 'Lampe LED' }] },
      ],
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

describe('Produits ADG rangés par catégorie, tableau de bord', () => {
  it('range les produits de son niveau par catégorie, « Autres » en dernier', async () => {
    renderAt('/app/catalogue');
    const audio = await screen.findByRole('region', { name: 'High-Tech & Audio' });
    expect(within(audio).getByText('Montre connectée')).toBeVisible();
    expect(within(audio).getByText('Vidéo')).toBeVisible();
    expect(within(audio).getByRole('link', { name: 'Tout voir (14)' })).toHaveAttribute(
      'href',
      '/app/catalogue?categorie=c1',
    );
    const others = screen.getByRole('region', { name: 'Autres' });
    expect(within(others).getByText('Lampe LED')).toBeVisible();
    // Raccourcis vers chaque rayon.
    const nav = screen.getByRole('navigation', { name: 'Catégories' });
    expect(within(nav).getByRole('link', { name: /High-Tech & Audio/ })).toHaveAttribute(
      'href',
      '#rayon-c1',
    );
  });

  it('chaque produit a son bouton « Commander »', async () => {
    renderAt('/app/catalogue');
    fireEvent.click(await screen.findByRole('button', { name: 'Commander : Montre connectée' }));
    expect(await screen.findByRole('heading', { name: 'Nouvelle commande' })).toBeVisible();
  });

  it('tableau de bord : chiffres du mois, actions rapides, abonnement et catalogue', async () => {
    renderAt('/app', {
      'GET /seller/indicators': {
        status: 200,
        body: {
          ...(sellerSpace()['GET /seller/indicators'].body as object),
          orders_this_month: 12,
          sales_this_month_xof: 240_000,
          commission_this_month_xof: 92_000,
          orders_trend_percent: 33,
          sales_trend_percent: -5,
        },
      },
    });

    const kpis = await screen.findByRole('list', { name: 'Chiffres du mois' });
    const t = () => (kpis.textContent ?? '').replace(/\s+/g, ' ');
    await within(kpis).findByText('12');
    expect(t()).toMatch(/Chiffre d’affaires ?240\s000\sF\sCFA/);
    expect(t()).toMatch(/Bénéfice estimé ?92\s000\sF\sCFA/);
    expect(t()).toMatch(/↑ \+33 % par rapport au mois dernier/);
    expect(t()).toMatch(/↓ -5 % par rapport au mois dernier/);
    expect(t()).toMatch(/Produits disponibles ?15/);
    expect(screen.getByRole('link', { name: /Créer une commande/ })).toHaveAttribute(
      'href',
      '/app/commandes/nouvelle',
    );
    expect(screen.getByRole('link', { name: /Se former/ })).toHaveAttribute(
      'href',
      '/app/formations',
    );
    expect(screen.getByRole('link', { name: /Voir mon abonnement/ })).toHaveAttribute(
      'href',
      '/app/abonnement',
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

describe('Mon activité', () => {
  it('montre le graphique des commissions et change d’échelle', async () => {
    const calls = renderAt('/app/commissions');
    const chart = await screen.findByRole('region', { name: 'Mes commissions' });
    expect(await within(chart).findByText(/^13\s?500 F/)).toBeVisible();
    expect(within(chart).getByText('gagnées sur 12 mois')).toBeVisible();

    fireEvent.click(within(chart).getByRole('button', { name: 'Semaine' }));
    expect(await within(chart).findByText('gagnées sur 12 semaines')).toBeVisible();
    expect(within(chart).getByRole('button', { name: 'Semaine' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(calls.map((c) => c.key)).toContain('GET /seller/commissions/timeline?scale=week');
  });

  it('montre les chiffres clés du vendeur', async () => {
    renderAt('/app/commissions');
    const kpis = await screen.findByRole('list', { name: 'Chiffres clés' });
    expect(within(kpis).getByText('Commandes ce mois-ci')).toBeVisible();
    expect(within(kpis).getByText('Livraisons réussies (30 j)')).toBeVisible();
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
