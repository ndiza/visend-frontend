import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const PLANS = [
  { level: 1, price_xof: 9_900, min_commission_xof: 5_000 },
  { level: 2, price_xof: 14_900, min_commission_xof: 10_000 },
  { level: 3, price_xof: 19_900, min_commission_xof: 15_000 },
  { level: 4, price_xof: 24_900, min_commission_xof: null },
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
  it('« Passer au Niveau 3 » ouvre le paiement en ligne quand il est disponible', async () => {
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

  it('paiement déjà en cours : affiche le message du serveur, pas « indisponible »', async () => {
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'POST /seller/subscriptions/checkout': {
        status: 409,
        body: {
          error: {
            code: 'payment_pending',
            message:
              'Un paiement d’abonnement est déjà en cours. Terminez-le sur la page de paiement ou attendez son expiration avant d’en lancer un autre.',
            details: {},
          },
        },
      },
      ...sellerSpace({ access: { online_payment: true } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Passer au Niveau 3' }));

    expect(await screen.findByText(/Un paiement d’abonnement est déjà en cours/)).toBeVisible();
    expect(screen.queryByText(/indisponible pour le moment/)).toBeNull();
  });

  it('abonnement coupé : tous les niveaux peuvent être choisis, même inférieurs', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderPage({ subscription_state: 'expired', level: 3, can_order: false });

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(screen.queryByText('Inclus dans votre niveau')).toBeNull();
    expect(within(plan(1)).getByRole('link', { name: 'Passer au Niveau 1' })).toBeVisible();
  });
});

describe('Changement de niveau (DEC-161, DEC-165-1) : prix plein, effet immédiat', () => {
  function optionsBody() {
    // Relecture du 08/12 (bloquant 1) : `ends_at` (fin du nouveau mois, retourné par le
    // serveur dès la confirmation) et `lost_until` (fin de la période payée la plus
    // lointaine, perdue) sont deux dates distinctes : l'« upgrade »/« downgrade » du
    // vendeur commence aujourd'hui (06/12) pour un mois, mais perd un mois déjà payé
    // d'avance qui allait jusqu'au 12/01.
    const now = '2026-12-06T10:00:00Z';
    const lost = '2027-01-12T10:00:00Z'; // fin du mois déjà payé d'avance, perdu
    return [
      {
        level: 1,
        kind: 'downgrade',
        monthly_price_xof: 9_900,
        amount_due_xof: 9_900,
        starts_at: now,
        ends_at: '2027-01-06T10:00:00Z',
        current_level: 2,
        lost_until: lost,
        allowed: true,
        available_from: null,
      },
      {
        level: 2,
        kind: 'renew',
        monthly_price_xof: 14_900,
        amount_due_xof: 14_900,
        starts_at: '2026-12-12T10:00:00Z',
        ends_at: '2027-01-12T10:00:00Z',
        current_level: 2,
        lost_until: null,
        allowed: true,
        available_from: null,
      },
      {
        level: 3,
        kind: 'upgrade',
        monthly_price_xof: 19_900,
        amount_due_xof: 19_900,
        starts_at: now,
        ends_at: '2027-01-06T10:00:00Z',
        current_level: 2,
        lost_until: lost,
        allowed: true,
        available_from: null,
      },
      {
        level: 4,
        kind: 'upgrade',
        monthly_price_xof: 24_900,
        amount_due_xof: 24_900,
        starts_at: now,
        ends_at: '2027-01-06T10:00:00Z',
        current_level: 2,
        lost_until: lost,
        allowed: true,
        available_from: null,
      },
    ];
  }

  // --- L2-F-01 : montée, prix plein, jours restants perdus, mois d'avance aussi perdu (L2-F-03)
  it('L2-F-01/03 : une montée affiche le prix plein, jamais un calcul de différence', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'GET /seller/subscriptions/options': { status: 200, body: optionsBody() },
      ...sellerSpace({ access: {} }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(within(plan(3)).getByText(/Prix ?: ?19\s?900\sF\sCFA/)).toBeVisible();
    // Bloquant 1 (relecture du 08/12) : la date « jusqu'au » vient de `ends_at` (fin du
    // nouveau mois), jamais de `lost_until` (fin du mois d'avance perdu, le 12 janvier).
    expect(
      within(plan(3)).getByText(/commence dès le paiement.*pour un mois.*jusqu.*6 janvier 2027/i),
    ).toBeVisible();
    expect(within(plan(3)).queryByText(/jusqu.*12 janvier 2027/i)).toBeNull();
    expect(
      within(plan(3)).getByText(/Les jours restants de votre niveau actuel sont perdus/i),
    ).toBeVisible();
    expect(within(plan(3)).getByText(/y compris le mois déjà payé d.avance/i)).toBeVisible();
    expect(within(plan(3)).queryByText(/la différence/i)).toBeNull();
  });

  // --- L2-F-02 : avertissement de descente -----------------------------------------------------
  it('L2-F-02 : une descente avertit que l’accès au niveau actuel s’arrête dès le paiement', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'GET /seller/subscriptions/options': { status: 200, body: optionsBody() },
      ...sellerSpace({ access: {} }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(
      within(plan(1)).getByText(/Votre accès aux produits du Niveau 2 s.arrête dès le paiement/i),
    ).toBeVisible();
  });

  // --- Relecture G : comparer les dates, pas les chaînes ISO ------------------------------------
  it('G : compare `lost_until` et `access.ends_at` comme des dates, pas comme des chaînes ISO', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    // `access.ends_at` est écrit avec un décalage horaire explicite (+01:00) : son instant
    // réel est 2026-12-31T23:30:00Z. `lost_until` (2026-12-31T23:45:00Z) est réellement 15
    // minutes PLUS TARD. En comparaison de chaînes, « 2026-...45...Z » < « 2027-...+01:00 »
    // (l'année suffit à inverser l'ordre) : le mois d'avance perdu ne serait jamais signalé.
    const options = optionsBody().map((o) =>
      o.level === 3 ? { ...o, lost_until: '2026-12-31T23:45:00Z' } : o,
    );
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'GET /seller/subscriptions/options': { status: 200, body: options },
      ...sellerSpace({ access: { ends_at: '2027-01-01T00:30:00+01:00' } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(within(plan(3)).getByText(/y compris le mois déjà payé d.avance/i)).toBeVisible();
  });
});

// --- Relecture du 08/12 (important 8) : une période remplacée a un statut « Remplacée le … » --
describe('Historique : période remplacée (DEC-165-1)', () => {
  it('affiche « Remplacée le … » pour une période perdue par un changement de niveau', async () => {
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
            level: 1,
            price_xof: 9_900,
            starts_at: '2026-11-12T10:00:00Z',
            ends_at: '2026-12-12T10:00:00Z',
            status: 'replaced',
            replaced_at: '2026-12-06T10:00:00Z',
            payments: [{ amount_xof: 9_900, provider: 'wave', paid_at: '2026-11-12T10:00:00Z' }],
          },
        ],
      },
      ...sellerSpace({ access: {} }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const history = (await screen.findByRole('heading', { name: 'Historique' })).closest(
      'div',
    ) as HTMLElement;
    expect(within(history).getByText(/Remplacée le 6 décembre 2026/)).toBeVisible();
    expect(within(history).getByText(/Wave · Remplacée/)).toBeVisible();
  });
});

describe('Seuils de commission par niveau', () => {
  it('affiche les seuils de commission de chaque niveau', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS, products: [] } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'GET /seller/subscriptions/options': {
        status: 200,
        body: [
          {
            level: 1,
            kind: 'downgrade',
            monthly_price_xof: 9_900,
            amount_due_xof: 9_900,
            starts_at: '2026-12-12T10:00:00Z',
            ends_at: '2027-01-12T10:00:00Z',
            allowed: false,
            available_from: '2027-02-12T10:00:00Z',
          },
        ],
      },
      ...sellerSpace({ access: {} }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(within(plan(1)).getByText(/commission minimale de/)).toBeVisible();
    expect(within(plan(1)).getByText(/5\s000\sF\sCFA/)).toBeVisible();
    expect(within(plan(4)).getByText(/Partenariat et investissement/)).toBeVisible();
  });
});

describe('Retour de la page de paiement (DEC-133)', () => {
  it('demande au serveur de relire le paiement puis recharge le niveau', async () => {
    const calls = mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS, products: [] } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'POST /seller/subscriptions/sync': { status: 204 },
      ...sellerSpace({ access: { online_payment: true } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement?paiement=ok']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Paiement reçu')).toBeVisible();
    await vi.waitFor(() =>
      expect(calls.some((c) => c.key === 'POST /seller/subscriptions/sync')).toBe(true),
    );
    await vi.waitFor(() =>
      expect(calls.filter((c) => c.key === 'GET /seller/access').length).toBeGreaterThan(1),
    );
  });

  // SasPay ne redirige pas toujours vers le site (ni après un échec, ni parfois après une
  // réussite) : la relecture doit avoir lieu à chaque ouverture de la page, pas seulement
  // avec `?paiement=ok`.
  it('relit le paiement à l’ouverture de la page, sans paramètre, quand le paiement en ligne est disponible', async () => {
    const calls = mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS, products: [] } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'POST /seller/subscriptions/sync': { status: 204 },
      ...sellerSpace({ access: { online_payment: true } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Mon abonnement' });
    await vi.waitFor(() =>
      expect(calls.some((c) => c.key === 'POST /seller/subscriptions/sync')).toBe(true),
    );
  });

  it('ne relit pas le paiement quand le paiement en ligne n’est pas disponible', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    const calls = mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS, products: [] } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      ...sellerSpace({ access: { online_payment: false } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Mon abonnement' });
    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(calls.some((c) => c.key === 'POST /seller/subscriptions/sync')).toBe(false);
  });

  it('charge l’historique même si la relecture du paiement échoue', async () => {
    const calls = mockApi({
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
      'POST /seller/subscriptions/sync': { status: 500 },
      ...sellerSpace({ access: { online_payment: true } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const history = (await screen.findByRole('heading', { name: 'Historique' })).closest(
      'div',
    ) as HTMLElement;
    expect(within(history).getByText(/Du 12 novembre 2026 au 12 décembre 2026/)).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /seller/subscriptions/sync')).toBe(true);
  });
});
