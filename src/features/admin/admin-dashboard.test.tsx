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
  seller_mix: [
    { key: 'trial', label: 'Essai gratuit', count: 3 },
    { key: 'level_2', label: 'Niveau 2', count: 1 },
  ],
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

  it('analyse en graphiques ; détail financier replié', async () => {
    renderDashboard();
    await screen.findByRole('region', { name: 'À faire' });
    // DEC-123 : analyse en graphiques multicolores (remplace l'allègement précédent).
    for (const name of [
      'Commandes du jour',
      'Vendeurs par abonnement',
      'Produits les plus vendus',
      'Meilleurs vendeurs',
    ]) {
      expect(screen.getByRole('region', { name })).toBeVisible();
    }
    expect(screen.queryByRole('region', { name: 'Commandes en cours' })).toBeNull();
    const mix = screen.getByRole('region', { name: 'Vendeurs par abonnement' });
    expect(mix.textContent).toMatch(/Essai gratuit.*75 %.*3 vendeurs/);
    const details = screen.getByText('Détail financier du mois').closest('details');
    expect(details).not.toHaveAttribute('open');
    // Les montants exigés (transport, retours, retenues) restent disponibles une fois ouvert.
    expect(details?.textContent).toMatch(/Livraisons encaissées/);
    expect(screen.getByRole('region', { name: 'Stock bas' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Taux de refus' })).toBeVisible();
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

// Lot L4 (DEC-163) : bloc « contestations » de l'accueil « À faire », admin seulement (A-10).
// `AdminDashboard`/`StaffHomePage` ne lisent pas encore `pending_appeals` : ces tests échouent
// tant que le lot L4 n'est pas codé.
const PENDING_APPEALS = [
  {
    seller_id: 's1',
    full_name: 'Awa Diop',
    created_at: '2026-12-10T10:00:00Z',
    respond_by: '2026-12-17T10:00:00Z',
    overdue: false,
  },
  {
    seller_id: 's2',
    full_name: 'Moussa Ba',
    created_at: '2026-12-01T10:00:00Z',
    respond_by: '2026-12-08T10:00:00Z',
    overdue: true,
  },
];

describe('L4-F-22 : accueil admin « À faire », bloc contestations', () => {
  it('liste chaque contestation avec le nom du vendeur et la date limite', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/dashboard': {
        status: 200,
        body: { ...QUEUES, pending_appeals: PENDING_APPEALS },
      },
      'GET /admin/indicators': { status: 200, body: INDICATORS },
      'GET /admin/stats/timeline?scale=month': { status: 200, body: TIMELINE },
      'GET /admin/stats/top': { status: 200, body: TOP },
    });
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const todo = await screen.findByRole('region', { name: 'À faire' });
    expect(within(todo).getByText('Awa Diop')).toBeVisible();
    expect(within(todo).getByText('Moussa Ba')).toBeVisible();
  });
});

describe('L4-F-23 : absence du bloc pour un employé', () => {
  it('aucun bloc « contestations » sur l’accueil employé', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: { id: 'u1', role: 'staff', username: 'employe' } },
      'GET /admin/dashboard': {
        status: 200,
        body: {
          orders_to_confirm: 1,
          orders_to_prepare: 0,
          orders_to_ship: 0,
          orders_shipping: 0,
          refused_returns_pending: 0,
          disputes_open: 0,
        },
      },
    });
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /Bonjour/ });
    expect(screen.queryByText(/[Cc]ontestation/)).toBeNull();
  });
});
