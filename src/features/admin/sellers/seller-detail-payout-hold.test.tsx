import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { mockApi } from '../../../test/api-mock';

// Relecture (C/F, DEC-158) : la fiche vendeur admin montre « en attente de vérification
// jusqu'au … » quand le compte de versement a été modifié il y a moins de 72 h.
const BASE_SELLER = {
  id: 's1',
  full_name: 'Awa Diop',
  phone: '+221770000001',
  legal_status: 'individual',
  status: 'approved',
  review_note: '',
  phone_verified: true,
  documents_submitted: true,
  created_at: '2026-11-17T10:00:00Z',
  ninea: '',
  subscription: { level: null, state: 'none', ends_at: null },
  refusals: {},
};

function renderDetail(payout: Record<string, unknown>) {
  mockApi({
    'GET /auth/me': { status: 200, body: { id: 'a', role: 'admin', username: 'fondateur' } },
    'GET /admin/sellers/s1': { status: 200, body: { ...BASE_SELLER, payout } },
    'GET /admin/sellers/s1/journal': { status: 200, body: [] },
    'GET /admin/plans': { status: 200, body: [] },
    'GET /admin/sellers/s1/subscriptions': {
      status: 200,
      body: {
        current: { level: null, state: 'none', ends_at: null, grace_until: null },
        history: [],
      },
    },
  });
  render(
    <MemoryRouter initialEntries={['/admin/vendeurs/s1']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Fiche vendeur admin : blocage de 72 h sur le compte de versement (DEC-158)', () => {
  it('affiche « en attente de vérification jusqu’au … » quand hold_until est dans le futur', async () => {
    renderDetail({
      wallet: 'wave',
      phone: '+221770000001',
      account_name: 'Awa Diop',
      changed_at: new Date(Date.now() - 24 * 3600e3).toISOString(),
      hold_until: new Date(Date.now() + 48 * 3600e3).toISOString(),
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Awa Diop' })).toBeVisible();
    expect(screen.getByText(/en attente de vérification jusqu’au/i)).toBeVisible();
    expect(screen.getByText('Compte modifié il y a moins de 72 h')).toBeVisible();
    expect(screen.getByText(/Compte modifié le /)).toBeVisible();
  });

  it('ne montre rien quand le compte n’a jamais changé', async () => {
    renderDetail({
      wallet: 'wave',
      phone: '+221770000001',
      account_name: 'Awa Diop',
      changed_at: null,
      hold_until: null,
    });

    await screen.findByRole('heading', { level: 1, name: 'Awa Diop' });
    expect(screen.queryByText(/en attente de vérification/i)).toBeNull();
  });
});
