import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

// Plan de test B7 (montants coupés sur l'accueil admin).
//
// Limite connue : jsdom ne met pas en page le CSS réel (pas de moteur de rendu visuel), donc ce
// test vérifie seulement la présence intégrale du texte dans le DOM, pas l'absence de rognage
// visuel (qui reste une vérification manuelle, B7-03 et B7-04). Si ce test passe déjà avant
// correctif, c'est attendu : la coupure du montant est un effet purement visuel (overflow:
// hidden du cadre .kpi combiné à un nombre sans espace insécable pour couper), invisible à un
// simple test de présence dans le DOM.
const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const QUEUES = {
  sellers_to_review: 0,
  orders_to_confirm: 0,
  orders_to_prepare: 0,
  orders_to_ship: 0,
  orders_shipping: 0,
  cash_to_confirm: 0,
  cash_overdue: 0,
  payments_pending: 0,
  refused_returns_pending: 0,
  commissions_due: 0,
  commissions_due_xof: 0,
  awaiting_seller_overdue: 0,
};

function indicatorsWith(salesXof: number) {
  return {
    today_by_status: [],
    awaiting_seller: [],
    low_stock_threshold: 5,
    low_stock: [],
    month: {
      sales_xof: salesXof,
      subscriptions_xof: 0,
      transport_xof: 0,
      margin_xof: 0,
      return_costs_xof: 0,
      deductions_recovered_xof: 0,
      missing_purchase_price: [],
    },
    products_total: 10,
    products_published: 8,
    refusal_rates: [],
    subscriptions_expiring: [],
    seller_mix: [],
  };
}

const TIMELINE = { scale: 'month', points: [] };
const TOP = { products: [], sellers: [], categories: [] };

function renderHome(salesXof: number) {
  mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    'GET /admin/dashboard': { status: 200, body: QUEUES },
    'GET /admin/indicators': { status: 200, body: indicatorsWith(salesXof) },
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

describe('Accueil admin : montants non coupés (B7)', () => {
  it('B7-01 : un montant à 8 chiffres (12 450 000) est présent en entier dans le DOM', async () => {
    renderHome(12_450_000);
    const kpis = await screen.findByRole('list', { name: 'Chiffres du mois' });
    const text = (kpis.textContent ?? '').replace(/\s/g, '');
    expect(text).toContain('12450000');
  });

  it("B7-02 : un très grand montant (99 999 999) et l'unité F CFA sont présents en entier", async () => {
    renderHome(99_999_999);
    const kpis = await screen.findByRole('list', { name: 'Chiffres du mois' });
    const text = (kpis.textContent ?? '').replace(/\s/g, '');
    expect(text).toContain('99999999');
    expect(kpis.textContent ?? '').toMatch(/F\s?CFA/);
  });

  it(
    'B7-05 : l’unité (F CFA) est dans un élément séparé du nombre, pour que le retour à la ' +
      'ligne se fasse entre eux, jamais au milieu du nombre ou de l’unité',
    async () => {
      renderHome(12_450_000);
      const kpis = await screen.findByRole('list', { name: 'Chiffres du mois' });
      const unitSpans = within(kpis).getAllByText(/F\s?CFA/, { selector: 'span' });
      expect(unitSpans.length).toBeGreaterThan(0);
      // L'unité est seule dans son élément : le nombre est un nœud de texte distinct, avant.
      expect(unitSpans[0]?.textContent).not.toMatch(/\d/);
      expect(unitSpans[0]?.parentElement?.tagName).toBe('STRONG');
    },
  );
});
