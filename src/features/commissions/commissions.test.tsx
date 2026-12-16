import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';

const xof = (n: number) => formatXof(n).replace(/\s+/g, ' ');
const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

function commission(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    order_id: `o${id}`,
    seller: {
      id: 's1',
      full_name: 'Awa Diop',
      frozen: false,
      payout: { wallet: 'wave', phone: '+221770000001', account_name: 'Awa Diop' },
    },
    amount_xof: 10_000,
    deducted_xof: 0,
    net_xof: 10_000,
    due_at: '2099-11-20T15:00:00Z',
    status: 'due',
    payout_id: null,
    order: { customer_name: `Client ${id}`, city: 'Thiès', created_at: '2026-11-17T10:00:00Z' },
    lines: [
      {
        product_name: 'Montre',
        quantity_kept: 2,
        quantity_missing: 0,
        unit_commission_xof: 5_000,
        commission_xof: 10_000,
      },
    ],
    ...overrides,
  };
}

function payout(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    amount_xof: 20_000,
    provider: 'manual',
    provider_reference: '',
    payout_wallet: 'wave',
    payout_phone: '+221770000001',
    status: 'pending',
    created_at: '2026-11-17T10:00:00Z',
    completed_at: null,
    seller: { id: 's1', full_name: 'Awa Diop', account_name: 'Awa Diop' },
    commissions_count: 2,
    ...overrides,
  };
}

const page = (results: unknown[]) => ({
  status: 200,
  body: { count: results.length, next: null, results },
});
const sent = (calls: ReturnType<typeof mockApi>, key: string) =>
  JSON.parse(calls.find((c) => c.key === key)?.init.body as string) as unknown;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SC-17 Mes commissions (vendeur)', () => {
  function renderSeller(routes: Record<string, unknown> = {}) {
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      ...sellerSpace({ money: { due_xof: 7_000, paid_xof: 20_000, outstanding_charges_xof: 0 } }),
      'GET /seller/commissions': page([
        commission(1, { amount_xof: 10_000, deducted_xof: 3_000, net_xof: 7_000 }),
        commission(2, { status: 'paid' }),
      ]),
      'GET /seller/payouts': page([
        payout('p1', {
          status: 'succeeded',
          amount_xof: 10_000,
          provider_reference: 'WV-9',
          completed_at: '2026-11-18T10:00:00Z',
          // DEC-158 : le numéro est déjà masqué par le serveur (relecture du 08/12, important 6).
          payout_phone: '77 ••• •• 01',
        }),
      ]),
      ...(routes as Record<string, never>),
    });
    render(
      <MemoryRouter initialEntries={['/app/commissions']}>
        <AppRoutes />
      </MemoryRouter>,
    );
  }

  it('filtre les commissions à recevoir et versées', async () => {
    renderSeller();
    await screen.findByText('Client 1');
    expect(screen.getByText('Client 2')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Versées' }));
    expect(screen.queryByText('Client 1')).toBeNull();
    expect(screen.getByText('Client 2')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'À recevoir' }));
    expect(screen.getByText('Client 1')).toBeVisible();
    expect(screen.queryByText('Client 2')).toBeNull();
  });

  // DEC-173 : un refus ne retient plus jamais rien ; la seule retenue restante vient des
  // produits rendus par un client après paiement (DEC-126).
  it('montre le résumé, le détail par exemplaire gardé et la retenue, sans code interne', async () => {
    renderSeller();

    expect(await screen.findByText('Client 1')).toBeVisible();
    expect(text()).toContain(`À recevoir${xof(7_000)}`);
    expect(text()).toContain(`2 × Montre${xof(10_000)}`);
    expect(screen.getByText(/Retenue : .* \(produits rendus après paiement\)/)).toBeVisible();
    expect(screen.getByText('À verser')).toBeVisible();
    expect(screen.getAllByText('Versée').length).toBeGreaterThan(0);
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('liste ses versements avec date, compte et référence', async () => {
    renderSeller();
    expect(await screen.findByText(/réf\. WV-9/)).toBeVisible();
    expect(screen.getByText('Réussi')).toBeVisible();
  });

  // --- Relecture du 08/12 (important 6) : numéro déjà masqué par le serveur, affiché tel quel -
  it('affiche le numéro de versement déjà masqué par le serveur, sans le reformater', async () => {
    renderSeller();
    expect(await screen.findByText(/77 ••• •• 01/)).toBeVisible();
  });

  it('explique l’absence de commission', async () => {
    renderSeller({ 'GET /seller/commissions': page([]), 'GET /seller/payouts': page([]) });
    expect(await screen.findByText(/elle apparaît dès que le client a payé/)).toBeVisible();
  });

  // --- L3-F-07 (DEC-158) : délai affiché à la place de la promesse de 24 h ---------------------
  // Relecture du 08/12 (important 5) : `payout_hold_until` vient de `auth/me` (le vendeur
  // connecté), pas du résumé des commissions.
  it('L3-F-07 : compte de versement modifié récemment : délai affiché, pas « 24 h ouvrées »', async () => {
    renderSeller({
      'GET /auth/me': {
        status: 200,
        body: seller({
          phone_verified: true,
          documents_submitted: true,
          status: 'approved',
          payout_hold_until: new Date(Date.now() + 48 * 3600e3).toISOString(),
        }),
      },
    });
    expect(
      await screen.findByText(/Versement possible à partir du .* \(changement de compte récent\)/),
    ).toBeVisible();
    expect(screen.queryByText(/24 h ouvrées/)).toBeNull();
  });

  // --- L3-F-08 (DEC-158) : la mention disparaît une fois les 72 h écoulées ---------------------
  it('L3-F-08 : 72 h écoulées (ou aucun changement) : promesse normale de 24 h ouvrées', async () => {
    renderSeller({
      'GET /auth/me': {
        status: 200,
        body: seller({
          phone_verified: true,
          documents_submitted: true,
          status: 'approved',
          payout_hold_until: '2020-01-01T10:00:00Z',
        }),
      },
    });
    expect(await screen.findByText(/24 h ouvrées après l.encaissement/)).toBeVisible();
    expect(screen.queryByText(/changement de compte récent/)).toBeNull();
  });
});

describe('SC-38 Commissions à verser (admin)', () => {
  function renderAdmin(routes: Record<string, unknown>) {
    const calls = mockApi({
      'GET /auth/me': { status: 200, body: { id: 'a', role: 'admin', username: 'fondateur' } },
      ...(routes as Record<string, never>),
    });
    render(
      <MemoryRouter initialEntries={['/admin/commissions']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    return calls;
  }

  it('regroupe par vendeur avec le compte de destination et son titulaire', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([commission(1), commission(2)]),
      'GET /admin/payouts': page([]),
    });
    expect(await screen.findByRole('link', { name: 'Awa Diop' })).toBeVisible();
    expect(text()).toContain('Vers Wave +221 77 000 00 01 · titulaire Awa Diop');
    expect(
      screen.getByRole('button', { name: 'Valider le versement du jour (2 commissions)' }),
    ).toBeVisible();
  });

  it('avertit si le titulaire du compte n’a pas le nom du vendeur', async () => {
    const other = { wallet: 'wave', phone: '+221770000001', account_name: 'Moussa Fall' };
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([
        commission(1, { seller: { ...commission(1).seller, payout: other } }),
      ]),
      'GET /admin/payouts': page([]),
    });
    expect(await screen.findByText(/n’a pas le nom du vendeur/)).toBeVisible();
  });

  it('pas d’avertissement quand seuls les accents ou la casse diffèrent', async () => {
    const same = { wallet: 'wave', phone: '+221770000001', account_name: 'awa  DIÔP' };
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([
        commission(1, { seller: { ...commission(1).seller, payout: same } }),
      ]),
      'GET /admin/payouts': page([]),
    });
    await screen.findByRole('link', { name: 'Awa Diop' });
    expect(screen.queryByText(/n’a pas le nom du vendeur/)).toBeNull();
  });

  it('verse en une fois toutes les commissions dues du vendeur, après confirmation', async () => {
    const calls = renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([commission(1), commission(2)]),
      'GET /admin/payouts': page([]),
      'POST /admin/payouts': {
        status: 201,
        body: payout('p1', { amount_xof: 20_000, commissions_count: 2 }),
      },
    });
    click(
      await screen
        .findByRole('button', { name: /Valider le versement du jour/ })
        .then(() => /Valider le versement du jour/),
    );
    expect(screen.getByText(/Il regroupe toutes ses commissions dues/)).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /admin/payouts')).toBe(false);
    click('Oui, valider');

    expect(await screen.findByText(/Versement de .* validé pour Awa Diop/)).toBeVisible();
    expect(sent(calls, 'POST /admin/payouts')).toEqual({ commission_ids: [1, 2] });
  });

  it('montre les commissions gelées d’un vendeur suspendu, sans bouton de versement', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([
        commission(1, { seller: { ...commission(1).seller, frozen: true } }),
      ]),
      'GET /admin/payouts': page([]),
    });
    expect(await screen.findByText('Gelées : vendeur suspendu')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Valider le versement/ })).toBeNull();
  });

  it('un seul versement par jour : déjà versé aujourd’hui, pas de bouton', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([
        commission(1, { seller: { ...commission(1).seller, paid_today: true } }),
      ]),
      'GET /admin/payouts': page([]),
    });
    expect(await screen.findByText('Déjà versé aujourd’hui')).toBeVisible();
    expect(screen.getByText(/ces commissions partiront demain/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Valider le versement/ })).toBeNull();
  });

  it('signale une commission en retard', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([
        commission(1, { due_at: '2020-01-01T10:00:00Z' }),
      ]),
      'GET /admin/payouts': page([]),
    });
    expect(await screen.findByText(/En retard :/)).toBeVisible();
  });

  it('enregistre un virement réussi seulement avec sa référence', async () => {
    const calls = renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([]),
      'GET /admin/payouts': page([payout('p1')]),
      'POST /admin/payouts/p1/succeeded': {
        status: 200,
        body: payout('p1', { status: 'succeeded' }),
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Virements à faire \(1\)/ }));
    click('Virement réussi');
    click('Enregistrer comme réussi');
    expect(screen.getByText('Recopiez la référence du virement.')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Référence du virement'), {
      target: { value: 'WV-PAY-7' },
    });
    click('Enregistrer comme réussi');

    expect(await screen.findByText(/enregistré comme réussi/)).toBeVisible();
    expect(sent(calls, 'POST /admin/payouts/p1/succeeded')).toEqual({
      provider_reference: 'WV-PAY-7',
    });
  });

  it('un virement échoué remet les commissions à verser', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([]),
      'GET /admin/payouts': page([payout('p1')]),
      'POST /admin/payouts/p1/failed': { status: 200, body: payout('p1', { status: 'failed' }) },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Virements à faire/ }));
    // La liste des virements arrive par un second chargement : on attend le bouton.
    fireEvent.click(await screen.findByRole('button', { name: 'Virement échoué' }));
    click('Oui, échoué');
    expect(await screen.findByText(/de nouveau à verser/)).toBeVisible();
  });

  // --- Relecture F (DEC-158, Q-3) : avertissement si le compte a changé après validation -------
  it('signale un versement en attente dont le compte a changé depuis la validation', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([]),
      'GET /admin/payouts': page([payout('p1', { account_changed_after_approval: true })]),
    });
    fireEvent.click(await screen.findByRole('button', { name: /Virements à faire \(1\)/ }));

    expect(
      await screen.findByText(/compte de versement a changé depuis la validation/),
    ).toBeVisible();
  });

  it('ne signale rien quand le compte n’a pas changé depuis la validation', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([]),
      'GET /admin/payouts': page([payout('p1', { account_changed_after_approval: false })]),
    });
    fireEvent.click(await screen.findByRole('button', { name: /Virements à faire \(1\)/ }));

    await screen.findByText('Awa Diop');
    expect(screen.queryByText(/compte de versement a changé/)).toBeNull();
  });

  // --- L3-F-09 (DEC-158) : étiquette texte, bouton désactivé pendant le blocage de 72 h --------
  it('L3-F-09 : compte modifié il y a moins de 72 h : étiquette texte, bouton désactivé', async () => {
    const other = {
      wallet: 'wave',
      phone: '+221770000001',
      account_name: 'Awa Diop',
      hold_until: new Date(Date.now() + 48 * 3600e3).toISOString(),
    };
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([
        commission(1, { seller: { ...commission(1).seller, payout: other } }),
      ]),
      'GET /admin/payouts': page([]),
    });

    expect(await screen.findByText('Compte modifié il y a moins de 72 h')).toBeVisible();
    const button = screen.getByRole('button', { name: /Valider le versement du jour/ });
    expect(button).toBeDisabled();
    expect(screen.getByText(/versement possible à partir du/i)).toBeVisible();
  });

  // --- L3-F-10 (DEC-158) : refus serveur traduit, bouton redevenu disponible après 72 h --------
  it('L3-F-10 : passé 72 h, le versement redevient possible ; sinon le refus serveur est traduit', async () => {
    const past = {
      wallet: 'wave',
      phone: '+221770000001',
      account_name: 'Awa Diop',
      hold_until: '2020-01-01T10:00:00Z',
    };
    const calls = renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([
        commission(1, { seller: { ...commission(1).seller, payout: past } }),
      ]),
      'GET /admin/payouts': page([]),
      'POST /admin/payouts': apiError(
        409,
        'Compte de versement modifié récemment : versement possible à partir du 9 décembre 2026.',
      ),
    });

    expect(screen.queryByText('Compte modifié il y a moins de 72 h')).toBeNull();
    const button = await screen.findByRole('button', { name: /Valider le versement du jour/ });
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    click('Oui, valider');

    expect(
      await screen.findByText(/versement possible à partir du 9 décembre 2026/i),
    ).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /admin/payouts')).toBe(true);
  });

  it('affiche le refus du serveur (vendeur sans compte de versement)', async () => {
    renderAdmin({
      'GET /admin/commissions?status=due&page_size=100': page([commission(1)]),
      'GET /admin/payouts': page([]),
      'POST /admin/payouts': apiError(400, 'no_payout_account'),
    });
    click(
      await screen
        .findByRole('button', { name: /Valider le versement/ })
        .then(() => /Valider le versement/),
    );
    click('Oui, valider');
    expect(await screen.findByText('no_payout_account')).toBeVisible();
  });
});
