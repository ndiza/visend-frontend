import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';

const ready = (overrides: Record<string, unknown> = {}) =>
  seller({ phone_verified: true, documents_submitted: true, status: 'approved', ...overrides });

function renderHome(options: Parameters<typeof sellerSpace>[0] = {}, me = ready(), path = '/app') {
  const calls = mockApi({ 'GET /auth/me': { status: 200, body: me }, ...sellerSpace(options) });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('SC-11 Accueil vendeur', () => {
  it('montre le niveau, l’échéance et l’argent à recevoir, sans code interne', async () => {
    renderHome();

    expect(await screen.findByRole('heading', { name: 'Bonjour Awa !' })).toBeVisible();
    expect(screen.getByText('Niveau 2')).toBeVisible();
    expect(screen.getByText('Actif')).toBeVisible();
    expect(await screen.findByText(/Valide jusqu’au 12 décembre 2026/)).toBeVisible();
    // Argent à recevoir, cliquable vers « Mon activité ».
    expect(await screen.findByRole('link', { name: /À recevoir\s*12\s?000\sF/ })).toHaveAttribute(
      'href',
      '/app/commissions',
    );
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('« Mon activité » montre l’argent : versé, prochain versement', async () => {
    renderHome({}, ready(), '/app/commissions');
    expect(await screen.findByRole('heading', { name: 'Mon activité' })).toBeVisible();
    expect(await screen.findByText('18 novembre')).toBeVisible();
    expect(text()).toContain(formatXof(45_500).replace(/\s+/g, ' '));
    expect(screen.queryByText('Montant restant dû')).toBeNull();
  });

  // DEC-173 : un refus de colis n'entraîne plus jamais de retenue. Le « montant restant dû »
  // ne vient plus que des produits rendus par un client après paiement (DEC-126).
  it('montre le montant restant dû après des produits rendus par un client', async () => {
    renderHome({ money: { outstanding_charges_xof: 5_000 } }, ready(), '/app/commissions');

    expect(await screen.findByText('Montant restant dû')).toBeVisible();
    expect(screen.getByText(/Retenu sur vos prochaines commissions/)).toBeVisible();
    expect(text()).not.toMatch(/refus/i);
  });

  it('montre son activité : commandes du mois, livraisons réussies, jours restants', async () => {
    renderHome(
      {
        indicators: {
          orders_this_month: 7,
          orders_attempted: 6,
          orders_delivered: 5,
          delivery_success_percent: 83,
          last_30_days_attempted: 2,
          last_30_days_delivered: 2,
          last_30_days_success_percent: 100,
          subscription_days_left: 12,
        },
      },
      ready(),
      '/app/commissions',
    );
    expect(await screen.findByText('83 % (5 sur 6)')).toBeVisible();
    expect(screen.getByText('100 % (2 sur 2)')).toBeVisible();
    expect(text()).toContain('Commandes ce mois-ci7');
    expect(text()).toContain('12 jours restants');
  });

  it('a 5 onglets avec l’Accueil en premier et actif', async () => {
    renderHome();
    const nav = await screen.findByRole('navigation', { name: 'Navigation principale' });
    const links = within(nav).getAllByRole('link');

    expect(links.map((l) => l.textContent)).toEqual([
      'Accueil',
      'Catalogue',
      'Commandes',
      'Activité',
      'Compte',
    ]);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
  });

  it('liste les commandes par étape avec un lien vers chaque étape', async () => {
    renderHome(
      {
        orders: [
          { status: 'new', label: 'Nouvelle', count: 2 },
          { status: 'shipping', label: 'En livraison', count: 1 },
        ],
      },
      ready(),
      '/app/commissions',
    );

    const link = await screen.findByRole('link', { name: /Nouvelle\s*2/ });
    expect(link).toHaveAttribute('href', '/app/commandes?etape=new');
    expect(screen.getByRole('link', { name: 'Tout voir' })).toBeVisible();
  });

  it('indique qu’il n’y a encore aucune commande', async () => {
    renderHome({}, ready(), '/app/commissions');
    expect(await screen.findByText('Aucune commande pour le moment.')).toBeVisible();
  });

  it('propose « Nouvelle commande » une seule fois, dans la barre du haut', async () => {
    renderHome();
    const links = await screen.findAllByRole('link', { name: 'Nouvelle commande' });
    expect(links).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Nouvelle commande' })).toBeNull();
    fireEvent.click(links[0]!);
    expect(await screen.findByRole('heading', { name: 'Nouvelle commande' })).toBeVisible();
  });
});

describe('Bannières du compte', () => {
  it('compte en cours de vérification', async () => {
    renderHome(
      { access: { can_order: false, reason: 'account_pending_review' } },
      ready({ status: 'pending_review' }),
    );

    expect(await screen.findByText('Compte en cours de vérification')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nouvelle commande' })).toBeNull();
  });

  it('compte non validé (ancien compte) : motif affiché', async () => {
    renderHome({}, ready({ status: 'rejected', review_note: 'Numéro injoignable' }));
    expect(await screen.findByText('Votre compte n’a pas été validé')).toBeVisible();
    expect(screen.getByText(/Motif : Numéro injoignable/)).toBeVisible();
  });

  it('nouveau compte : confirmer l’e-mail et ajouter le compte de versement', async () => {
    const calls = renderHome({}, ready({ email_verified: false, payout_set: false }));
    expect(await screen.findByText('Confirmez votre adresse e-mail')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ajouter mon compte' })).toHaveAttribute(
      'href',
      '/app/compte',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Renvoyer le lien' }));
    expect(await screen.findByText('Nouveau lien envoyé.')).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /auth/email/resend')).toBe(true);
  });

  it('compte suspendu : motif et contact WhatsApp', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderHome(
      { access: { can_order: false, reason: 'account_suspended', level: null } },
      ready({ status: 'suspended', review_note: 'Trop de refus' }),
    );

    expect(await screen.findByText('Compte suspendu')).toBeVisible();
    expect(screen.getByText(/Motif : Trop de refus/)).toBeVisible();
    // DEC-163 (lot L4, home-banner.test.tsx) : la bannière de suspension est repensée (motif,
    // commissions gelées, contestation) ; le lien WhatsApp porte désormais le nom « WhatsApp ».
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  });
});

describe('Bannières d’abonnement', () => {
  it('rappel 3 jours avant l’échéance, avec « Renouveler »', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderHome({ access: { renewal_reminder: 'soon' } });

    expect(
      await screen.findByText('Votre abonnement Niveau 2 se termine le 12 décembre'),
    ).toBeVisible();
    const href = screen.getByRole('link', { name: 'Renouveler' }).getAttribute('href') ?? '';
    expect(href).toMatch(/^https:\/\/wa\.me\/221770000000\?text=/);
    // DEC-94 : nom, numéro et niveau dans le message prérempli.
    expect(new URL(href).searchParams.get('text')).toBe(
      'Bonjour, je suis Awa Diop (77\u00a0000\u00a000\u00a001), je souhaite renouveler mon abonnement Access Digital Groupe au Niveau 2.',
    );
  });

  it('rappel le jour de l’échéance', async () => {
    renderHome({ access: { renewal_reminder: 'today' } });
    expect(
      await screen.findByText('Votre abonnement Niveau 2 se termine aujourd’hui'),
    ).toBeVisible();
  });

  it('période de grâce : date limite pour commander', async () => {
    renderHome({ access: { subscription_state: 'grace' } });
    expect(
      await screen.findByText(/Vous pouvez encore commander jusqu’au 15 décembre/),
    ).toBeVisible();
    expect(screen.getByText('Période de grâce')).toBeVisible();
  });

  it('expiré : commandes bloquées, catalogue visible', async () => {
    renderHome({ access: { subscription_state: 'expired', can_order: false } });

    expect(await screen.findByText('Abonnement expiré : commandes bloquées')).toBeVisible();
    expect(screen.getByText(/Terminé le 12 décembre 2026/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nouvelle commande' })).toBeNull();
  });

  it('aucun abonnement : le guide « Bien démarrer » mène aux abonnements', async () => {
    renderHome({
      access: { subscription_state: 'none', level: null, ends_at: null, can_order: false },
    });
    expect(await screen.findByRole('heading', { name: 'Bien démarrer' })).toBeVisible();
    expect(screen.getByText('Choisissez votre abonnement')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir les abonnements' })).toHaveAttribute(
      'href',
      '/app/abonnement',
    );
    // Pas de doublon dans « À faire ».
    expect(screen.queryByText('Aucun abonnement actif')).toBeNull();
  });

  it('le guide disparaît quand les 4 étapes sont faites', async () => {
    renderHome(
      { orders: [{ status: 'delivered', label: 'Livrées', count: 1 }] },
      ready({ email_verified: true, payout_set: true }),
    );
    await screen.findByRole('heading', { name: 'Bonjour Awa !' });
    await screen.findByText('Niveau 2');
    expect(screen.queryByRole('heading', { name: 'Bien démarrer' })).toBeNull();
  });

  it('guide : progression lisible', async () => {
    renderHome({}, ready({ email_verified: true, payout_set: false }));
    const bar = await screen.findByRole('progressbar', { name: 'Étapes faites' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(screen.getByText('2 sur 4')).toBeVisible();
  });
});

describe('Chargement de l’espace vendeur', () => {
  it('renvoie vers la connexion sans session', async () => {
    mockApi({ 'GET /auth/me': apiError(403, 'not_authenticated') });
    render(
      <MemoryRouter initialEntries={['/app']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeVisible();
  });

  it('l’accueil ne montre plus les rayons de produits (ils sont dans Produits ADG)', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: ready() },
      ...sellerSpace(),
      'GET /seller/catalog/sections': {
        status: 200,
        body: [{ category: { id: 'c1', name: 'High-Tech & Audio' }, count: 1, products: [] }],
      },
    });
    render(
      <MemoryRouter initialEntries={['/app']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Actions rapides' });
    expect(screen.queryByRole('region', { name: 'High-Tech & Audio' })).toBeNull();
  });

  it('propose de réessayer si l’espace ne se charge pas', async () => {
    mockApi({ 'GET /auth/me': { status: 500, body: {} } });
    render(
      <MemoryRouter initialEntries={['/app']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Impossible de charger votre espace/)).toBeVisible();
  });
});

describe('Logo', () => {
  it('ramène à l’accueil principal depuis l’espace vendeur', async () => {
    renderHome();
    await screen.findByRole('heading', { name: 'Bonjour Awa !' });
    const logos = screen.getAllByRole('link', { name: 'Access Digital Groupe, accueil' });
    expect(logos.length).toBeGreaterThan(0);
    for (const logo of logos) expect(logo).toHaveAttribute('href', '/');
  });
});
