import { fireEvent, render, screen, within } from '@testing-library/react';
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

describe('Reçu de paiement (DEC-125)', () => {
  it('ouvre le reçu depuis l’historique, avec le numéro, le montant et le moyen de paiement', async () => {
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /seller/subscriptions': {
        status: 200,
        body: [
          {
            level: 2,
            price_xof: 14_900,
            starts_at: '2026-11-12T10:00:00Z',
            ends_at: '2026-12-12T10:00:00Z',
            status: 'active',
            payments: [
              {
                receipt_number: 'AD-2026-000042',
                amount_xof: 14_900,
                provider: 'manual-wave',
                paid_at: '2026-11-12T10:00:00Z',
              },
            ],
          },
        ],
      },
      ...sellerSpace(),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement/recu/AD-2026-000042']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Reçu de paiement' })).toBeVisible();
    expect(screen.getByText('N° AD-2026-000042')).toBeVisible();
    expect(screen.getByText('Moyen de paiement : Wave')).toBeVisible();
    expect(screen.getByText(/Abonnement Niveau 2/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Imprimer ou enregistrer en PDF' })).toBeVisible();
  });
});

describe('Paiement en ligne (DEC-124) et fin d’abonnement (DEC-120)', () => {
  it('« Passer au Niveau 3 » ouvre le paiement Bictorys quand il est disponible', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    const calls = mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS, products: [] } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'POST /seller/subscriptions/checkout': {
        status: 201,
        body: { checkout_url: 'https://checkout.test.bictorys.com/xyz' },
      },
      ...sellerSpace({ access: { online_payment: true } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Passer au Niveau 3' }));

    await vi.waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://checkout.test.bictorys.com/xyz'),
    );
    const sent = calls.find((c) => c.key === 'POST /seller/subscriptions/checkout');
    expect(JSON.parse(sent?.init.body as string)).toEqual({ level: 3 });
  });

  it('abonnement coupé : tous les niveaux peuvent être choisis, même inférieurs', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderPage({ subscription_state: 'expired', level: 3, can_order: false });

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(screen.queryByText('Inclus dans votre niveau')).toBeNull();
    expect(within(plan(1)).getByRole('link', { name: 'Passer au Niveau 1' })).toBeVisible();
  });
});
