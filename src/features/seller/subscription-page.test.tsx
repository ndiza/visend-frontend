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

  it('DEC-178 : affiche les frais de paiement et le total quand ils ont été enregistrés', async () => {
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /seller/subscriptions': {
        status: 200,
        body: [
          {
            level: 1,
            price_xof: 9_900,
            starts_at: '2026-12-14T10:00:00Z',
            ends_at: '2027-01-14T10:00:00Z',
            status: 'active',
            payments: [
              {
                receipt_number: 'AD-2026-000043',
                amount_xof: 9_900,
                fee_xof: 307,
                total_xof: 10_207,
                provider: 'moneyfusion',
                paid_at: '2026-12-14T10:00:00Z',
              },
            ],
          },
        ],
      },
      ...sellerSpace(),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement/recu/AD-2026-000043']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Reçu de paiement' })).toBeVisible();
    expect(screen.getByText('9 900 F CFA')).toBeVisible();
    expect(screen.getByText('Frais de paiement')).toBeVisible();
    expect(screen.getByText('307 F CFA')).toBeVisible();
    expect(screen.getByText('10 207 F CFA')).toBeVisible();
  });
});

describe('Paiement en ligne (DEC-124) et fin d’abonnement (DEC-120)', () => {
  it('« Passer au Niveau 3 » ouvre une confirmation (DEC-178) puis le paiement en ligne', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    const calls = mockApi({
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
            level: 3,
            kind: 'new',
            monthly_price_xof: 19_900,
            amount_due_xof: 19_900,
            starts_at: null,
            ends_at: null,
            payment_fee_xof: 615,
            total_to_pay_xof: 20_515,
          },
        ],
      },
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

    // DEC-178 : prix, frais de paiement et total, avant toute redirection.
    expect(await screen.findByRole('heading', { name: 'Confirmer le paiement' })).toBeVisible();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('19 900 F CFA')).toBeVisible();
    expect(within(dialog).getByText('615 F CFA')).toBeVisible();
    expect(within(dialog).getByText('20 515 F CFA')).toBeVisible();
    expect(assign).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Payer' }));

    await vi.waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://checkout.test.bictorys.com/xyz'),
    );
    const sent = calls.find((c) => c.key === 'POST /seller/subscriptions/checkout');
    expect(JSON.parse(sent?.init.body as string)).toEqual({ level: 3 });
  });

  it('« Annuler » referme la confirmation sans lancer le paiement', async () => {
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
            level: 3,
            kind: 'new',
            monthly_price_xof: 19_900,
            amount_due_xof: 19_900,
            starts_at: null,
            ends_at: null,
            payment_fee_xof: 615,
            total_to_pay_xof: 20_515,
          },
        ],
      },
      ...sellerSpace({ access: { online_payment: true } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Passer au Niveau 3' }));
    expect(await screen.findByRole('heading', { name: 'Confirmer le paiement' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // DEC-182 (remplace DEC-166) : un paiement en ligne abandonné ne bloque plus jamais un
  // nouveau paiement ; le serveur ne renvoie donc plus jamais `payment_pending`. Toute autre
  // erreur de démarrage du paiement affiche le même message générique.
  it('échec du démarrage du paiement : affiche le message générique « indisponible »', async () => {
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'GET /seller/subscriptions/options': {
        status: 200,
        body: [
          {
            level: 3,
            kind: 'new',
            monthly_price_xof: 19_900,
            amount_due_xof: 19_900,
            starts_at: null,
            ends_at: null,
            payment_fee_xof: 615,
            total_to_pay_xof: 20_515,
          },
        ],
      },
      'POST /seller/subscriptions/checkout': {
        status: 503,
        body: {
          error: {
            code: 'online_payment_unavailable',
            message: 'Le paiement en ligne n’est pas encore disponible.',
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
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Payer' }));

    expect(await screen.findByText(/indisponible pour le moment/)).toBeVisible();
  });

  it('abonnement coupé : tous les niveaux peuvent être choisis, même inférieurs', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderPage({ subscription_state: 'expired', level: 3, can_order: false });

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    expect(screen.queryByText('Inclus dans votre niveau')).toBeNull();
    expect(within(plan(1)).getByRole('link', { name: 'Passer au Niveau 1' })).toBeVisible();
  });
});

describe('Changement de niveau (DEC-168) : montée au prorata, descente à l’échéance', () => {
  function optionsBody() {
    // Le vendeur est au niveau 2, échéance le 12 décembre. Une montée paie la différence
    // jusqu'à cette même échéance (effet immédiat) ; une descente commence à cette échéance
    // (niveau actuel gardé jusque-là).
    const now = '2026-12-06T10:00:00Z';
    const dueDate = '2026-12-12T10:00:00Z';
    return [
      {
        level: 1,
        kind: 'downgrade',
        monthly_price_xof: 9_900,
        amount_due_xof: 9_900,
        payment_fee_xof: 0,
        total_to_pay_xof: 9_900,
        starts_at: dueDate,
        ends_at: '2027-01-12T10:00:00Z',
        current_level: 2,
        allowed: true,
        available_from: null,
      },
      {
        level: 2,
        kind: 'renew',
        monthly_price_xof: 14_900,
        amount_due_xof: 14_900,
        payment_fee_xof: 0,
        total_to_pay_xof: 14_900,
        starts_at: dueDate,
        ends_at: '2027-01-12T10:00:00Z',
        current_level: 2,
        allowed: true,
        available_from: null,
      },
      {
        level: 3,
        kind: 'upgrade',
        monthly_price_xof: 19_900,
        amount_due_xof: 3_200, // différence au prorata, jamais le prix plein
        payment_fee_xof: 0,
        total_to_pay_xof: 3_200,
        starts_at: now,
        ends_at: dueDate,
        current_level: 2,
        allowed: true,
        available_from: null,
      },
      {
        level: 4,
        kind: 'upgrade',
        monthly_price_xof: 24_900,
        amount_due_xof: 6_700,
        payment_fee_xof: 0,
        total_to_pay_xof: 6_700,
        starts_at: now,
        ends_at: dueDate,
        current_level: 2,
        allowed: true,
        available_from: null,
      },
    ];
  }

  it('une montée affiche seulement la différence à payer, jusqu’à l’échéance actuelle', async () => {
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
      within(plan(3)).getByText(/Vous payez seulement la différence.*12 décembre 2026.*3\s?200/i),
    ).toBeVisible();
    expect(within(plan(3)).queryByText(/jours restants/i)).toBeNull();
    expect(within(plan(3)).queryByText(/commence dès le paiement/i)).toBeNull();
    expect(within(plan(3)).queryByText(/perdus?/i)).toBeNull();
  });

  // DEC-168 (fondateur, 13/12) : comme chez Anthropic, le vendeur peut descendre lui-même.
  // Le niveau inférieur reste « Inclus dans votre niveau » et propose « Passer au Niveau X à
  // la fin de mon mois » ; il paie aujourd'hui le mois du niveau inférieur, qui commence à
  // l'échéance de sa période payée.
  it('une descente propose « Passer au Niveau 1 à la fin de mon mois » (lien WhatsApp)', async () => {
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
    expect(within(plan(1)).getByText('Inclus dans votre niveau')).toBeVisible();
    const link = within(plan(1)).getByRole('link', {
      name: 'Passer au Niveau 1 à la fin de mon mois',
    });
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toMatch(
      /Niveau 1 .*à la fin de mon mois \(9.900.F.CFA à payer aujourd’hui\)/,
    );
    expect(
      within(plan(1)).getByText(/reste actif jusqu’au 12 décembre 2026, puis le Niveau 1/),
    ).toBeVisible();
    expect(within(plan(1)).queryByText(/jours restants/i)).toBeNull();
  });

  it('avec le paiement en ligne, le bouton de descente ouvre le paiement du niveau inférieur', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    const calls = mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'GET /public/home': { status: 200, body: { plans: PLANS } },
      'GET /seller/subscriptions': { status: 200, body: [] },
      'GET /seller/subscriptions/options': { status: 200, body: optionsBody() },
      'POST /seller/subscriptions/checkout': {
        status: 201,
        body: { checkout_url: 'https://checkout.saspay.test/abc' },
      },
      ...sellerSpace({ access: { online_payment: true } }),
    });
    render(
      <MemoryRouter initialEntries={['/app/abonnement']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Niveau 4', level: 2 });
    fireEvent.click(
      within(plan(1)).getByRole('button', { name: 'Passer au Niveau 1 à la fin de mon mois' }),
    );

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Payer' }));

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://checkout.saspay.test/abc'));
    const sent = calls.find((c) => c.key === 'POST /seller/subscriptions/checkout');
    expect(JSON.parse(sent?.init.body as string)).toEqual({ level: 1 });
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
            payment_fee_xof: 0,
            total_to_pay_xof: 9_900,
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
    // DEC-186 : le Niveau 1 ne promet plus de commission minimale, même si le serveur en envoie une.
    expect(within(plan(1)).queryByText(/commission minimale/)).not.toBeInTheDocument();
    expect(within(plan(1)).getByText(/prêts à vendre/)).toBeVisible();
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
