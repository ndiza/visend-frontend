import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';
import { partialMention } from './orderText';
import { usePolling } from './usePolling';

const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });

function order(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    code: 'VS-7K3M9P',
    status: 'new',
    status_label: 'Nouvelle',
    is_partially_delivered: false,
    can_cancel: true,
    customer: {
      name: 'Fatou Sall',
      phone: '+221761234567',
      phone_2: '',
      address: 'Quartier Escale',
      landmark: 'Face à la gare',
      comment: '',
      preferred_delivery_slot: 'Après 17 h',
    },
    delivery: { city: 'Thiès', is_dakar: false, transport_fee_xof: 2_500 },
    items: [
      {
        product_id: 'p1',
        product_name: 'Montre connectée',
        quantity: 2,
        quantity_kept: null,
        quantity_missing: 0,
        unit_price_xof: 25_000,
        unit_commission_xof: 5_000,
      },
    ],
    totals: {
      products_xof: 50_000,
      transport_xof: 2_500,
      to_announce_xof: 52_500,
      expected_commission_xof: 10_000,
    },
    created_at: '2026-11-17T10:00:00Z',
    ...overrides,
  };
}

const detail = (overrides: Record<string, unknown> = {}) => ({
  ...order('o1'),
  history: [{ from: '', to: 'new', label: 'Nouvelle', at: '2026-11-17T10:00:00Z' }],
  commission: null,
  ...overrides,
});

const list = (results: unknown[]) => ({
  status: 200,
  body: { count: results.length, next: null, previous: null, results },
});

function renderAt(path: string, routes: Record<string, unknown>, orders: unknown[] = []) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: me },
    ...sellerSpace({ orders }),
    ...(routes as Record<string, never>),
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');
const xof = (n: number) => formatXof(n).replace(/\s+/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('SC-15 Mes commandes', () => {
  const COUNTS = [
    { status: 'new', label: 'Nouvelle', count: 1 },
    { status: 'shipping', label: 'En livraison', count: 1 },
  ];

  it('liste client, étape, ville, produits et montants, sans code interne', async () => {
    renderAt('/app/commandes', { 'GET /seller/orders': list([order('o1')]) }, COUNTS);

    expect(await screen.findByText('Fatou Sall')).toBeVisible();
    expect(screen.getAllByText('Nouvelle').length).toBeGreaterThan(0);
    expect(screen.getByText('2 × Montre connectée')).toBeVisible();
    expect(text()).toContain(`À encaisser ${xof(52_500)}`);
    expect(text()).toContain(`Commission ${xof(10_000)}`);
    expect(screen.getByRole('link', { name: /Fatou Sall/ })).toHaveAttribute(
      'href',
      '/app/commandes/o1',
    );
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('filtre par étape avec les pilules, et part de l’étape choisie sur l’accueil', async () => {
    const calls = renderAt(
      '/app/commandes?etape=shipping',
      {
        'GET /seller/orders?status=shipping': list([
          order('o2', { status: 'shipping', status_label: 'En livraison' }),
        ]),
        'GET /seller/orders': list([order('o1')]),
      },
      COUNTS,
    );

    expect(
      await screen.findByRole('button', { name: /En livraison/, pressed: true }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Toutes/ }));

    expect(await screen.findByRole('button', { name: /Toutes/, pressed: true })).toBeVisible();
    expect(calls.some((c) => c.key === 'GET /seller/orders?status=shipping')).toBe(true);
    expect(calls.some((c) => c.key === 'GET /seller/orders')).toBe(true);
  });

  it('recherche un client', async () => {
    const calls = renderAt(
      '/app/commandes',
      { 'GET /seller/orders': list([order('o1')]), 'GET /seller/orders?search=moussa': list([]) },
      COUNTS,
    );
    await screen.findByText('Fatou Sall');

    fireEvent.change(screen.getByLabelText('Rechercher un client'), {
      target: { value: 'moussa' },
    });

    expect(await screen.findByText('Aucune commande ne correspond.')).toBeVisible();
    expect(calls.some((c) => c.key === 'GET /seller/orders?search=moussa')).toBe(true);
  });

  it('indique une livraison partielle par une mention', async () => {
    const partial = order('o3', {
      status: 'delivered',
      status_label: 'Livrée, en attente de paiement',
      items: [
        {
          product_id: 'p1',
          product_name: 'Montre',
          quantity: 1,
          quantity_kept: 1,
          quantity_missing: 0,
          unit_price_xof: 1,
          unit_commission_xof: 1,
        },
        {
          product_id: 'p2',
          product_name: 'Lampe',
          quantity: 1,
          quantity_kept: 0,
          quantity_missing: 0,
          unit_price_xof: 1,
          unit_commission_xof: 1,
        },
      ],
    });
    renderAt('/app/commandes', { 'GET /seller/orders': list([partial]) }, COUNTS);

    expect(await screen.findByText('1 produit sur 2 livré')).toBeVisible();
    expect(screen.getByText('Livrée, en attente de paiement')).toBeVisible();
  });

  it('invite à vendre quand il n’y a encore aucune commande', async () => {
    renderAt('/app/commandes', { 'GET /seller/orders': list([]) });
    expect(await screen.findByText('Vous n’avez pas encore de commande.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Choisir un produit à vendre' })).toBeVisible();
  });

  it('propose de réessayer si la liste ne se charge pas', async () => {
    let fail = true;
    renderAt('/app/commandes', {
      'GET /seller/orders': () => (fail ? { status: 500, body: {} } : list([order('o1')])),
    });

    expect(await screen.findByText('Impossible de charger vos commandes.')).toBeVisible();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Fatou Sall')).toBeVisible();
  });
});

describe('Mention de livraison partielle', () => {
  const item = (quantity: number, kept: number | null) => ({
    product_id: 'x',
    product_name: 'x',
    quantity,
    quantity_kept: kept,
    quantity_missing: 0,
    unit_price_xof: 1,
    unit_commission_xof: 1,
  });

  it('n’apparaît que si une partie a été gardée', () => {
    expect(partialMention([item(2, null)])).toBeNull();
    expect(partialMention([item(2, 2)])).toBeNull();
    expect(partialMention([item(2, 0)])).toBeNull();
    expect(partialMention([item(3, 2)])).toBe('2 produits sur 3 livrés');
  });
});

describe('Étapes à jour en moins d’une minute', () => {
  it('relit les données toutes les 30 secondes', () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    renderHook(() => usePolling(refresh));

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

describe('SC-16 Détail d’une commande', () => {
  it('montre client, produits, totaux et historique daté', async () => {
    renderAt('/app/commandes/o1', { 'GET /seller/orders/o1': { status: 200, body: detail() } });

    expect(await screen.findByRole('heading', { level: 1, name: 'Fatou Sall' })).toBeVisible();
    expect(screen.getByText('+221 76 123 45 67')).toBeVisible();
    expect(text()).toContain(`À encaisser auprès du client${xof(52_500)}`);
    expect(screen.getByText('Après 17 h')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Historique' })).toBeVisible();
  });

  it('commission créée : montant net, retenue et échéance', async () => {
    renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': {
        status: 200,
        body: detail({
          status: 'paid',
          status_label: 'Payée',
          can_cancel: false,
          commission: {
            amount_xof: 10_000,
            deducted_xof: 3_000,
            net_xof: 7_000,
            due_at: '2026-11-20T15:00:00Z',
            status: 'due',
            status_label: 'Due',
          },
        }),
      },
    });

    expect(await screen.findByText(/Votre commission · Due/)).toBeVisible();
    expect(text()).toContain(xof(7_000));
    expect(screen.getByText(/retenus/)).toBeVisible();
    expect(
      screen.getByText(/Versement attendu au plus tard le vendredi 20 novembre à 15:00/),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Annuler la commande' })).toBeNull();
  });

  it('livrée à Dakar, commission pas encore calculée : explique l’attente', async () => {
    renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': {
        status: 200,
        body: detail({
          status: 'delivered',
          status_label: 'Livrée, en attente de remise',
          can_cancel: false,
          delivery: { city: 'Plateau', is_dakar: true, transport_fee_xof: 1_500 },
        }),
      },
    });

    expect(await screen.findByText(/dès que le livreur aura remis les espèces/)).toBeVisible();
    expect(screen.getByText('Livraison')).toBeVisible();
  });

  it('annule après confirmation', async () => {
    const calls = renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': { status: 200, body: detail() },
      'POST /seller/orders/o1/cancel': {
        status: 200,
        body: detail({ status: 'cancelled', status_label: 'Annulée', can_cancel: false }),
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Annuler la commande' }));

    expect(screen.getByText(/Annuler cette commande \?/)).toBeVisible();
    expect(calls.some((c) => c.key.endsWith('/cancel'))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Oui, annuler la commande' }));

    expect(await screen.findByText('Annulée')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Annuler la commande' })).toBeNull();
  });

  it('« Non, la garder » referme la confirmation sans rien envoyer', async () => {
    const calls = renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': { status: 200, body: detail() },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Annuler la commande' }));
    fireEvent.click(screen.getByRole('button', { name: 'Non, la garder' }));

    expect(screen.queryByText(/Annuler cette commande \?/)).toBeNull();
    expect(calls.some((c) => c.key.endsWith('/cancel'))).toBe(false);
  });

  it('annulation refusée car déjà en préparation', async () => {
    renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': { status: 200, body: detail() },
      'POST /seller/orders/o1/cancel': apiError(409, 'cancellation_not_allowed'),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Annuler la commande' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, annuler la commande' }));

    expect(
      await screen.findByText(/seul Access Digital Groupe peut encore l’annuler/),
    ).toBeVisible();
  });

  it('montre ce que le client a gardé', async () => {
    renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': {
        status: 200,
        body: detail({
          status: 'delivered',
          status_label: 'Livrée, en attente de paiement',
          can_cancel: false,
          items: [
            {
              product_id: 'p1',
              product_name: 'Montre connectée',
              quantity: 2,
              quantity_kept: 1,
              quantity_missing: 0,
              unit_price_xof: 25_000,
              unit_commission_xof: 5_000,
            },
          ],
        }),
      },
    });

    expect(await screen.findByText('1 gardé sur 2')).toBeVisible();
    expect(screen.getByText('1 produit sur 2 livré')).toBeVisible();
  });

  it('commande d’un autre vendeur ou inexistante : introuvable', async () => {
    renderAt('/app/commandes/o1', { 'GET /seller/orders/o1': apiError(404, 'not_found') });
    expect(await screen.findByText('Cette commande est introuvable.')).toBeVisible();
  });
});

describe('Produit manquant (vendeur)', () => {
  const waiting = detail({
    status: 'awaiting_seller',
    status_label: 'Produit manquant : choix du vendeur',
    can_cancel: false,
    missing_choice_expected: true,
    items: [{ ...order('o1').items[0], quantity_missing: 1 }],
  });

  it('prévient sur l’accueil qu’un choix est attendu', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: me },
      ...sellerSpace({
        orders: [
          { status: 'awaiting_seller', label: 'Produit manquant : choix du vendeur', count: 1 },
        ],
      }),
    });
    render(
      <MemoryRouter initialEntries={['/app']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Un produit manque : votre choix est attendu')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir' })).toHaveAttribute(
      'href',
      '/app/commandes?etape=awaiting_seller',
    );
  });

  it('envoie le reste après confirmation', async () => {
    const calls = renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': { status: 200, body: waiting },
      'POST /seller/orders/o1/missing-choice': {
        status: 200,
        body: {
          ...waiting,
          status: 'preparing',
          status_label: 'En préparation',
          missing_choice_expected: false,
        },
      },
    });
    expect(
      await screen.findByText(/Access Digital Groupe n’a pas trouvé 1 × Montre connectée/),
    ).toBeVisible();
    expect(text()).toContain('1 manquant');
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer le reste' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, envoyer le reste' }));

    expect(await screen.findByText('En préparation')).toBeVisible();
    expect(screen.queryByText('Un produit manque')).toBeNull();
    expect(
      JSON.parse(
        calls.find((c) => c.key === 'POST /seller/orders/o1/missing-choice')?.init.body as string,
      ),
    ).toEqual({
      choice: 'send_rest',
    });
  });

  it('explique le refus quand tout manque', async () => {
    renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': { status: 200, body: waiting },
      'POST /seller/orders/o1/missing-choice': apiError(400, 'nothing_left'),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer le reste' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, envoyer le reste' }));
    expect(await screen.findByText(/ne peut qu’être annulée/)).toBeVisible();
  });

  it('une livraison partielle compte sur ce qui restait à livrer', () => {
    const it1 = {
      product_id: 'p1',
      product_name: 'x',
      quantity: 3,
      quantity_missing: 1,
      quantity_kept: 1,
      unit_price_xof: 1,
      unit_commission_xof: 1,
    };
    expect(partialMention([it1])).toBe('1 produit sur 2 livré');
  });
});

describe('Confirmation par téléphone', () => {
  it('affiche la date à laquelle le vendeur a confirmé avec son client', async () => {
    renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': {
        status: 200,
        body: detail({ client_confirmed_at: '2026-11-17T09:30:00Z' }),
      },
    });
    expect(await screen.findByText(/Client confirmé par téléphone le/)).toBeVisible();
  });
});

describe('Litiges (DEC-122)', () => {
  it('le vendeur signale un problème sur sa commande', async () => {
    const calls = renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': { status: 200, body: detail() },
      'GET /seller/disputes': { status: 200, body: [] },
      'POST /seller/disputes': {
        status: 201,
        body: {
          id: 'd1',
          order_id: 'o1',
          order_code: 'VS-ABC234',
          reason: 'damaged',
          reason_label: 'Produit abîmé ou défectueux',
          message: 'Écran fissuré',
          status: 'open',
          status_label: 'En cours',
          admin_response: '',
          created_at: '2026-11-20T10:00:00Z',
          closed_at: null,
        },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Signaler un problème' }));
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    expect(screen.getByText('Choisissez un motif.')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Motif'), { target: { value: 'damaged' } });
    fireEvent.change(screen.getByLabelText('Votre message'), {
      target: { value: 'Écran fissuré' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(await screen.findByText('Litige en cours')).toBeVisible();
    const sent = calls.find((c) => c.key === 'POST /seller/disputes');
    expect(JSON.parse(sent?.init.body as string)).toEqual({
      order_id: 'o1',
      reason: 'damaged',
      message: 'Écran fissuré',
    });
  });

  // L4-F-24 (DEC-163) : message de refus de litige après suspension. `DisputesPage`/
  // `DisputeCard` ne traduisent pas encore `dispute_after_suspension` : ce test échoue tant
  // que le lot L4 n'est pas codé.
  it('L4-F-24 : refus de litige après suspension traduit en message compréhensible', async () => {
    renderAt('/app/commandes/o1', {
      'GET /seller/orders/o1': { status: 200, body: detail() },
      'GET /seller/disputes': { status: 200, body: [] },
      'POST /seller/disputes': apiError(403, 'dispute_after_suspension'),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Signaler un problème' }));
    fireEvent.change(screen.getByLabelText('Motif'), { target: { value: 'damaged' } });
    fireEvent.change(screen.getByLabelText('Votre message'), {
      target: { value: 'Écran fissuré' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(
      await screen.findByText('Litige impossible sur cette commande pendant la suspension.'),
    ).toBeVisible();
  });
});
