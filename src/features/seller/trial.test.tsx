import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const TRIAL = { subscription_state: 'trial', level: 1, ends_at: null, can_upgrade: true };
const TRIAL_USED = {
  subscription_state: 'none',
  level: null,
  ends_at: null,
  can_order: false,
  reason: 'trial_used',
  can_upgrade: false,
};

function renderAt(path: string, access: Record<string, unknown>) {
  mockApi({
    'GET /auth/me': {
      status: 200,
      body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
    },
    'GET /public/home': {
      status: 200,
      body: { plans: [{ level: 1, price_xof: 9_900 }], products: [] },
    },
    'GET /seller/subscriptions': { status: 200, body: [] },
    ...sellerSpace({ access }),
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Essai gratuit (DEC-119)', () => {
  it('signale l’essai sur tout l’espace vendeur', async () => {
    renderAt('/app/commandes', TRIAL);

    expect(await screen.findByText('Essai gratuit')).toBeVisible();
    expect(screen.getByText(/première vente/)).toBeVisible();
  });

  it('après la vente d’essai, « Nouvelle commande » mène aux abonnements', async () => {
    renderAt('/app/commandes', TRIAL_USED);

    const link = await screen.findByRole('link', { name: /Nouvelle commande/ });
    expect(link).toHaveAttribute('href', '/app/abonnement?essai=termine');
  });

  it('la page de commande redirige vers « Mon abonnement », essai terminé', async () => {
    renderAt('/app/commandes/nouvelle', TRIAL_USED);

    expect(await screen.findByRole('heading', { name: 'Mon abonnement' })).toBeVisible();
    expect(screen.getByText('Votre essai gratuit est terminé')).toBeVisible();
  });
});
