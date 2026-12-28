import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { mockApi } from '../../../test/api-mock';

// Retour du fondateur (28/12/2026) : « Actif » en haut de la fiche laissait croire qu'un
// compte validé sans abonnement payé était abonné. L'état du compte et celui de l'abonnement
// sont désormais affichés séparément.
const PAYOUT = { wallet: '', phone: '', account_name: '', changed_at: null, hold_until: null };

function renderDetail(subscription: {
  level: number | null;
  state: string;
  ends_at: string | null;
}) {
  mockApi({
    'GET /auth/me': { status: 200, body: { id: 'a', role: 'admin', username: 'fondateur' } },
    'GET /admin/sellers/s1': {
      status: 200,
      body: {
        id: 's1',
        full_name: 'Awa Diop',
        phone: '+221770000001',
        legal_status: 'individual',
        status: 'approved',
        review_note: '',
        phone_verified: true,
        documents_submitted: false,
        created_at: '2026-12-27T10:00:00Z',
        ninea: '',
        payout: PAYOUT,
        subscription,
        refusals: {},
      },
    },
    'GET /admin/sellers/s1/journal': { status: 200, body: [] },
    'GET /admin/plans': { status: 200, body: [] },
    'GET /admin/sellers/s1/subscriptions': {
      status: 200,
      body: { current: { ...subscription, grace_until: null }, history: [] },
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

describe('Fiche vendeur admin : état du compte et état de l’abonnement séparés', () => {
  it('un compte validé sans abonnement affiche « Compte validé » et « Sans abonnement »', async () => {
    renderDetail({ level: null, state: 'none', ends_at: null });

    expect(await screen.findByText('Compte validé')).toBeVisible();
    expect(screen.getByText('Sans abonnement')).toBeVisible();
    expect(screen.queryByText('Actif')).toBeNull();
  });

  it('un compte abonné affiche « Abonnement actif »', async () => {
    renderDetail({ level: 1, state: 'active', ends_at: '2027-01-27T10:00:00Z' });

    expect(await screen.findByText('Compte validé')).toBeVisible();
    expect(screen.getByText('Abonnement actif')).toBeVisible();
  });
});
