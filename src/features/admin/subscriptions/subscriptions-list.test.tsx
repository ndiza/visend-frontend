import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { mockApi } from '../../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };

const row = (overrides: Record<string, unknown> = {}) => ({
  seller_id: 's1',
  full_name: 'Awa Diop',
  phone: '+221770000001',
  seller_status: 'approved',
  level: 2,
  state: 'active',
  ends_at: '2026-12-12T10:00:00Z',
  grace_until: '2026-12-15T10:00:00Z',
  paid_until: '2026-12-12T10:00:00Z',
  last_payment: {
    amount_xof: 14_900,
    provider: 'manual-wave',
    reference: 'WV-123',
    paid_at: '2026-11-12T10:00:00Z',
  },
  ...overrides,
});

function renderAt(routes: Record<string, unknown>) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    ...(routes as Record<string, never>),
  });
  render(
    <MemoryRouter initialEntries={['/admin/abonnements']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Liste des abonnements (admin)', () => {
  it('montre niveau, échéance, état et dernier paiement de chaque vendeur', async () => {
    renderAt({
      'GET /admin/subscriptions': {
        status: 200,
        body: [
          row(),
          row({
            seller_id: 's2',
            full_name: 'Binta Ndiaye',
            level: 1,
            state: 'expired',
            ends_at: '2026-11-01T10:00:00Z',
            last_payment: null,
            seller_status: 'suspended',
          }),
        ],
      },
    });
    expect(await screen.findByText('Awa Diop')).toBeVisible();
    expect(text()).toContain('Niveau 2 · Échéance le');
    expect(text()).toMatch(/Dernier paiement : 14\s?900 F.* · Wave · .* · réf\. WV-123/);
    expect(text()).toContain('Expiré le');
    expect(text()).toContain('vendeur suspendu');
    expect(screen.getByText('Awa Diop').closest('a')).toHaveAttribute('href', '/admin/vendeurs/s1');
  });

  it('filtre par état', async () => {
    const calls = renderAt({
      'GET /admin/subscriptions': { status: 200, body: [row()] },
      'GET /admin/subscriptions?state=grace': { status: 200, body: [] },
    });
    await screen.findByText('Awa Diop');
    fireEvent.click(screen.getByRole('button', { name: 'En grâce' }));
    expect(await screen.findByText('Aucun vendeur dans cette liste.')).toBeVisible();
    expect(calls.map((c) => c.key)).toContain('GET /admin/subscriptions?state=grace');
  });

  it('recherche par nom (sans accents), téléphone ou référence', async () => {
    renderAt({
      'GET /admin/subscriptions': {
        status: 200,
        body: [
          row(),
          row({
            seller_id: 's2',
            full_name: 'Maty Thiam',
            phone: '+221763620475',
            last_payment: null,
          }),
          row({ seller_id: 's3', full_name: 'Élhadje Dembélé', phone: '+221701112233' }),
        ],
      },
    });
    await screen.findByText('Awa Diop');
    const search = screen.getByRole('searchbox', { name: 'Rechercher un abonnement' });

    fireEvent.change(search, { target: { value: 'maty' } });
    expect(screen.getByText('Maty Thiam')).toBeVisible();
    expect(screen.queryByText('Awa Diop')).toBeNull();

    fireEvent.change(search, { target: { value: 'dembele' } });
    expect(screen.getByText('Élhadje Dembélé')).toBeVisible();

    fireEvent.change(search, { target: { value: '76 362' } });
    expect(screen.getByText('Maty Thiam')).toBeVisible();
    expect(screen.queryByText('Élhadje Dembélé')).toBeNull();

    fireEvent.change(search, { target: { value: 'wv-123' } });
    expect(screen.getByText('Awa Diop')).toBeVisible();
    expect(screen.queryByText('Maty Thiam')).toBeNull();

    fireEvent.change(search, { target: { value: 'personne' } });
    expect(screen.getByText('Aucun vendeur ne correspond à cette recherche.')).toBeVisible();
  });

  it('est accessible depuis la gestion', async () => {
    renderAt({ 'GET /admin/subscriptions': { status: 200, body: [] } });
    expect(await screen.findByRole('heading', { name: 'Abonnements' })).toBeVisible();
  });
});
