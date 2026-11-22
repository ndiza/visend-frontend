import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const PLANS = [
  { level: 1, price_xof: 9_900 },
  { level: 2, price_xof: 14_900 },
  { level: 3, price_xof: 19_900 },
  { level: 4, price_xof: 24_900 },
];

function renderPage(accessOverrides: Record<string, unknown> = {}) {
  mockApi({
    'GET /auth/me': {
      status: 200,
      body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
    },
    'GET /public/home': { status: 200, body: { plans: PLANS, products: [] } },
    'GET /seller/subscriptions': {
      status: 200,
      body: [
        {
          level: 2,
          price_xof: 14_900,
          starts_at: '2026-11-12T10:00:00Z',
          ends_at: '2026-12-12T10:00:00Z',
          status: 'active',
          payments: [{ amount_xof: 14_900, provider: 'wave', paid_at: '2026-11-12T10:00:00Z' }],
        },
      ],
    },
    ...sellerSpace({ access: accessOverrides }),
  });
  render(
    <MemoryRouter initialEntries={['/app/abonnement']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const plan = (level: number) =>
  screen.getByRole('heading', { name: `Niveau ${level}`, level: 2 }).closest('li') as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Mon abonnement (comme les autres SaaS)', () => {
  it('montre les 4 niveaux et met en avant celui du vendeur', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Mon abonnement' })).toBeVisible();
    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });

    // Niveau 2 = abonnement actuel : pastille et « Renouveler ».
    expect(plan(2)).toHaveAttribute('aria-current', 'true');
    expect(within(plan(2)).getByText('Votre abonnement')).toBeVisible();
    expect(within(plan(2)).getByRole('link', { name: 'Renouveler' })).toBeVisible();

    // Niveau inférieur : inclus, sans bouton (descendre de niveau n'est pas décidé).
    expect(within(plan(1)).getByText('Inclus dans votre niveau')).toBeVisible();
    expect(within(plan(1)).queryByRole('link')).toBeNull();

    // Niveaux supérieurs : demande précise sur WhatsApp.
    const up = within(plan(3)).getByRole('link', { name: 'Passer au Niveau 3' });
    expect(up.getAttribute('href')).toContain(encodeURIComponent('passer au Niveau 3'));
    expect(within(plan(4)).getByRole('link', { name: 'Passer au Niveau 4' })).toBeVisible();

    // Historique de facturation.
    const history = (await screen.findByRole('heading', { name: 'Historique' })).closest(
      'div',
    ) as HTMLElement;
    expect(within(history).getByText(/Du 12 novembre 2026 au 12 décembre 2026/)).toBeVisible();
    expect(within(history).getByText(/Wave · En cours/)).toBeVisible();
  });

  it('sans abonnement, chaque niveau propose « Choisir ce niveau »', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderPage({ subscription_state: 'none', level: null, ends_at: null, can_order: false });

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(screen.getByText('Aucun abonnement', { selector: 'span' })).toBeVisible();
    expect(screen.getAllByRole('link', { name: 'Choisir ce niveau' })).toHaveLength(4);
    expect(screen.queryByText('Votre abonnement')).toBeNull();
  });
});
