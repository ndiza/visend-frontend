import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const QUEUES = {
  sellers_to_review: 1,
  orders_to_confirm: 3,
  orders_to_prepare: 2,
  orders_to_ship: 0,
  orders_shipping: 4,
  cash_to_confirm: 0,
  cash_overdue: 0,
  payments_pending: 0,
  refused_returns_pending: 0,
  commissions_due: 2,
  commissions_due_xof: 9_500,
  awaiting_seller_overdue: 0,
};
const INDICATORS = {
  today_by_status: [],
  awaiting_seller: [],
  low_stock_threshold: 5,
  low_stock: [],
  month: {
    sales_xof: 137_000,
    subscriptions_xof: 29_800,
    transport_xof: 5_000,
    margin_xof: 41_000,
    return_costs_xof: 0,
    deductions_recovered_xof: 0,
    missing_purchase_price: [],
  },
  refusal_rates: [],
  subscriptions_expiring: [],
};
const TIMELINE = {
  scale: 'month',
  points: [
    { start: '2026-10-01', orders: 6, paid_orders: 4, sales_xof: 98_000 },
    { start: '2026-11-01', orders: 9, paid_orders: 5, sales_xof: 137_000 },
  ],
};
const TOP = {
  products: [
    { id: 'p1', name: 'Montre connectée', units: 4, sales_xof: 100_000 },
    { id: 'p2', name: 'Lampe', units: 2, sales_xof: 18_000 },
  ],
  sellers: [
    { id: 's1', name: 'Démo Vendeur', orders: 3, sales_xof: 118_000, commissions_xof: 24_000 },
  ],
  categories: [
    { name: 'Téléphones & Accessoires', sales_xof: 100_000 },
    { name: 'Autres', sales_xof: 18_000 },
  ],
};

function renderDashboard() {
  mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    'GET /admin/dashboard': { status: 200, body: QUEUES },
    'GET /admin/indicators': { status: 200, body: INDICATORS },
    'GET /admin/stats/timeline?scale=month': { status: 200, body: TIMELINE },
    'GET /admin/stats/top': { status: 200, body: TOP },
  });
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Tableau de bord admin', () => {
  it('« À faire » ne montre que les files qui ont du travail, avec un lien', async () => {
    renderDashboard();
    const todo = await screen.findByRole('region', { name: 'À faire' });
    expect(within(todo).getByText('3 tâches')).toBeVisible();
    expect(within(todo).getByRole('link', { name: /Commandes à confirmer\s*3/ })).toHaveAttribute(
      'href',
      '/admin/commandes?etape=new',
    );
    expect(within(todo).getByRole('link', { name: /Commissions à verser/ })).toBeVisible();
    expect(within(todo).queryByText('Espèces à confirmer (Dakar)')).toBeNull(); // 0 : masqué
  });

  it('chiffres du mois avec le mois dernier pour comparer, sans total des revenus', async () => {
    renderDashboard();
    const kpis = await screen.findByRole('list', { name: 'Chiffres du mois' });
    const text = (kpis.textContent ?? '').replace(/\s+/g, ' ');
    await vi.waitFor(() => expect(kpis.textContent).toMatch(/137\s?000/));
    expect(text).toMatch(/Mois dernier : 98\s?000/);
    expect(kpis.textContent).toMatch(/Commandes passées9/);
    expect(kpis.textContent).toMatch(/41\s?000/);
    expect(kpis.textContent).not.toMatch(/166\s?800/); // ventes + abonnements jamais additionnés
  });

  it('montre les commandes en cours, les produits et les vendeurs du mois', async () => {
    renderDashboard();
    const pipeline = await screen.findByRole('region', { name: 'Commandes en cours' });
    expect(within(pipeline).getByRole('link', { name: /En livraison\s*4/ })).toBeVisible();
    const products = await screen.findByRole('region', {
      name: 'Produits les plus vendus',
    });
    expect(await within(products).findByRole('link', { name: 'Montre connectée' })).toHaveAttribute(
      'href',
      '/admin/produits/p1',
    );
    const sellers = screen.getByRole('region', { name: 'Meilleurs vendeurs' });
    expect(within(sellers).getByRole('link', { name: /^Démo Vendeur/ })).toHaveAttribute(
      'href',
      '/admin/vendeurs/s1',
    );
  });

  it('le graphique propose les ventes et les commandes', async () => {
    renderDashboard();
    expect(await screen.findByRole('region', { name: 'Ventes de produits payées' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Commandes' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('montre les ventes par catégorie avec leur part', async () => {
    renderDashboard();
    const donut = await screen.findByRole('region', { name: 'Ventes par catégorie' });
    expect(await within(donut).findByText('Téléphones & Accessoires')).toBeVisible();
    expect(within(donut).getByText('85 %')).toBeVisible();
  });
});
