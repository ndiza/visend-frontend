import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { apiError, mockApi, seller as sellerMe, sellerSpace } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };

const item = (
  id: string,
  name: string,
  quantity: number,
  price: number,
  kept: number | null = null,
) => ({
  product_id: id,
  product_name: name,
  quantity,
  quantity_kept: kept,
  quantity_missing: 0,
  unit_price_xof: price,
  unit_commission_xof: price / 5,
});

function adminOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 'o1',
    code: 'VS-7K3M9P',
    status: 'shipping',
    status_label: 'En livraison',
    is_partially_delivered: false,
    can_cancel: false,
    customer: {
      name: 'Fatou Sall',
      phone: '+221761234567',
      phone_2: '',
      address: 'Quartier Escale',
      landmark: 'Gare routière',
      comment: '',
      preferred_delivery_slot: '',
    },
    delivery: { city: 'Thiès', is_dakar: false, transport_fee_xof: 2_500 },
    items: [item('p1', 'Montre', 2, 25_000), item('p2', 'Lampe', 1, 9_000)],
    totals: {
      products_xof: 59_000,
      transport_xof: 2_500,
      to_announce_xof: 61_500,
      expected_commission_xof: 11_800,
    },
    created_at: '2026-11-17T10:00:00Z',
    history: [],
    commission: null,
    seller: { id: 's1', full_name: 'Démo Vendeur' },
    carrier: { kind: 'external_carrier', name: 'Transporteur Thiès' },
    refused_return_pending: false,
    refused_returned_at: null,
    cash: null,
    payments: [],
    next_steps: [],
    ...overrides,
  };
}

const page = (results: unknown[]) => ({
  status: 200,
  body: { count: results.length, next: null, results },
});

function renderAt(path: string, routes: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    ...(routes as Record<string, never>),
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');
const xof = (n: number) => formatXof(n).replace(/\s+/g, ' ');
const sent = (calls: ReturnType<typeof mockApi>, key: string) =>
  JSON.parse(calls.find((c) => c.key === key)?.init.body as string) as Record<string, unknown>;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Accès à l’espace admin', () => {
  it('renvoie un vendeur vers son propre espace', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: sellerMe({ status: 'approved' }) },
      ...sellerSpace(),
    });
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    // Deux chargements (admin refusé, puis espace vendeur) : plus lent quand la suite est chargée.
    expect(
      await screen.findByRole('heading', { name: /Bonjour/ }, { timeout: 5000 }),
    ).toBeVisible();
  });
});

describe('A1 Accueil admin', () => {
  it('montre les files de travail et met en avant les espèces en retard', async () => {
    renderAt('/admin', {
      'GET /admin/dashboard': {
        status: 200,
        body: {
          sellers_to_review: 2,
          orders_to_confirm: 3,
          orders_to_prepare: 0,
          orders_to_ship: 1,
          orders_shipping: 4,
          cash_to_confirm: 2,
          cash_overdue: 1,
          payments_pending: 1,
          refused_returns_pending: 1,
          commissions_due: 0,
          commissions_due_xof: 0,
          awaiting_seller_overdue: 0,
        },
      },
    });

    expect(
      await screen.findByRole('link', { name: /remise d’espèces en retard de plus de 24 h/ }),
    ).toHaveAttribute('href', '/admin/livraisons');
    expect(screen.getByRole('link', { name: /Commandes à confirmer\s*3/ })).toHaveAttribute(
      'href',
      '/admin/commandes?etape=new',
    );
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('affiche les indicateurs et les vendeurs à relancer après 24 h', async () => {
    renderAt('/admin', {
      'GET /admin/dashboard': {
        status: 200,
        body: {
          sellers_to_review: 0,
          orders_to_confirm: 0,
          orders_to_prepare: 0,
          orders_to_ship: 0,
          orders_shipping: 0,
          cash_to_confirm: 0,
          cash_overdue: 0,
          payments_pending: 0,
          refused_returns_pending: 0,
          commissions_due: 2,
          commissions_due_xof: 13_000,
          awaiting_seller_overdue: 1,
        },
      },
      'GET /admin/indicators': {
        status: 200,
        body: {
          today_by_status: [{ status: 'new', label: 'Nouvelle', count: 3 }],
          awaiting_seller: [
            {
              id: 'o9',
              code: 'VS-ABCDEF',
              customer_name: 'Moussa Ba',
              seller: 'Démo Vendeur',
              seller_id: 's1',
              since: '2026-11-16T09:00:00Z',
            },
          ],
          low_stock_threshold: 5,
          low_stock: [{ id: 'p1', name: 'Montre', stock_available: 0 }],
          month: {
            sales_xof: 120_000,
            subscriptions_xof: 29_800,
            transport_xof: 5_000,
            margin_xof: null,
            return_costs_xof: 5_000,
            deductions_recovered_xof: 3_000,
            missing_purchase_price: ['Montre'],
          },
          refusal_rates: [
            {
              seller_id: 's1',
              full_name: 'Démo Vendeur',
              orders_attempted: 4,
              orders_refused: 1,
              refusal_rate_percent: 25,
            },
          ],
          subscriptions_expiring: [
            { seller_id: 's2', full_name: 'Awa Diop', level: 2, ends_at: '2026-11-20T10:00:00Z' },
          ],
          seller_mix: [],
        },
      },
    });

    expect(
      await screen.findByRole('link', { name: /Relancer Démo Vendeur : VS-ABCDEF/ }),
    ).toHaveAttribute('href', '/admin/commandes/o9');
    expect(screen.getByText('Rupture')).toBeVisible();
    expect(text()).toContain('25 %1 sur 4');
    expect(text()).toContain('Awa DiopNiveau 2');
    expect(text()).toContain(xof(13_000));
    // 3 montants séparés, sans total ; jamais de marge fausse.
    expect(text()).toContain(`Ventes de produits payées${xof(120_000)}`);
    expect(text()).toContain(`Abonnements${xof(29_800)}`);
    expect(text()).toContain('Livraisons encaissées');
    // Dans la carte « Marge du mois » et dans le détail du mois.
    expect(screen.getAllByText('Prix d’achat manquant').length).toBeGreaterThan(0);
    expect(text()).toContain('Prix d’achat à saisir : Montre.');
    expect(text()).not.toContain(xof(120_000 + 29_800 + 5_000));
    expect(text()).toContain('Seuil : 5');
    expect(text()).toContain(`Frais de retour payés par Access Digital Groupe${xof(5_000)}`);
    expect(text()).toContain(`Retenues récupérées sur les vendeurs${xof(3_000)}`);
  });
});

describe('A2 Vendeurs', () => {
  const SELLER = {
    id: 's1',
    full_name: 'Awa Diop',
    phone: '+221770000001',
    legal_status: 'individual',
    status: 'pending_review',
    review_note: '',
    phone_verified: true,
    documents_submitted: true,
    email: 'awa@example.com',
    email_verified: false,
    payout_set: true,
    created_at: '2026-11-17T10:00:00Z',
    ninea: '',
    payout: { wallet: 'wave', phone: '+221770000001', account_name: 'Awa Ndiaye' },
    subscription: { level: 2, state: 'active', ends_at: null },
    refusals: {},
  };

  it('le logo ramène à l’accueil principal', async () => {
    renderAt('/admin/vendeurs', { 'GET /admin/sellers': page([SELLER]) });
    await screen.findByText('Awa Diop');
    const logos = screen.getAllByRole('link', { name: 'Access Digital Groupe, accueil' });
    expect(logos.length).toBeGreaterThan(0);
    for (const logo of logos) expect(logo).toHaveAttribute('href', '/');
  });

  it('DEC-116 : s’ouvre sur tous les vendeurs, avec e-mail et compte de versement', async () => {
    const calls = renderAt('/admin/vendeurs', {
      'GET /admin/sellers': page([{ ...SELLER, payout_set: false }]),
    });
    expect(await screen.findByText('Awa Diop')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tous', pressed: true })).toBeVisible();
    expect(
      screen.getByText(/awa@example\.com · e-mail non confirmé · compte de versement manquant/),
    ).toBeVisible();
    expect(calls.some((c) => c.key === 'GET /admin/sellers')).toBe(true);
  });

  it('signale un titulaire de compte différent du nom déclaré', async () => {
    renderAt('/admin/vendeurs/s1', {
      'GET /admin/sellers/s1': { status: 200, body: SELLER },
      'GET /admin/sellers/s1/journal': { status: 200, body: [] },
    });
    expect(await screen.findByText(/Les deux noms diffèrent/)).toBeVisible();
  });

  it('n’affiche la CNI qu’après confirmation (consultation enregistrée)', async () => {
    renderAt('/admin/vendeurs/s1', {
      'GET /admin/sellers/s1': { status: 200, body: SELLER },
      'GET /admin/sellers/s1/journal': { status: 200, body: [] },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Afficher la CNI' }));
    expect(screen.queryByRole('img', { name: /CNI/ })).toBeNull();
    click('Afficher');

    expect(screen.getByRole('img', { name: 'CNI de Awa Diop' })).toHaveAttribute(
      'src',
      '/api/v1/admin/sellers/s1/id-document',
    );
    expect(screen.getByText('Consultation enregistrée dans l’historique.')).toBeVisible();
  });

  it('valide après confirmation, et le refus exige un motif', async () => {
    const calls = renderAt('/admin/vendeurs/s1', {
      'GET /admin/sellers/s1': { status: 200, body: SELLER },
      'GET /admin/sellers/s1/journal': { status: 200, body: [] },
      'POST /admin/sellers/s1/reject': {
        status: 200,
        body: { ...SELLER, status: 'rejected', review_note: 'CNI floue' },
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Refuser la demande' }));
    click('Refuser');
    expect(screen.getByText(/Indiquez le motif/)).toBeVisible();
    expect(calls.some((c) => c.key.endsWith('/reject'))).toBe(false);

    type('Motif du refus', 'CNI floue');
    click('Refuser');

    expect(await screen.findByText('Motif communiqué au vendeur')).toBeVisible();
    expect(sent(calls, 'POST /admin/sellers/s1/reject')).toEqual({ reason: 'CNI floue' });
  });

  it('affiche l’historique avec auteur, date et motif', async () => {
    renderAt('/admin/vendeurs/s1', {
      'GET /admin/sellers/s1': {
        status: 200,
        body: { ...SELLER, status: 'suspended', review_note: 'Trop de refus' },
      },
      'GET /admin/sellers/s1/journal': {
        status: 200,
        body: [
          {
            action: 'seller.suspended',
            label: 'Vendeur suspendu',
            actor: 'fondateur',
            at: '2026-11-17T12:00:00Z',
            before: {},
            after: { status: 'suspended', note: 'Trop de refus' },
          },
        ],
      },
    });
    expect(await screen.findByText('Vendeur suspendu')).toBeVisible();
    expect(screen.getByText('motif : Trop de refus')).toBeVisible();
    expect(screen.getByText(/fondateur · mardi 17 novembre/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Réactiver le vendeur' })).toBeVisible();
  });
});

describe('A3 File des commandes', () => {
  it('propose seulement les étapes renvoyées par le serveur', async () => {
    const calls = renderAt('/admin/commandes/o1', {
      'GET /admin/orders/o1': {
        status: 200,
        body: adminOrder({
          status: 'new',
          status_label: 'Nouvelle',
          next_steps: ['cancelled', 'confirmed'],
        }),
      },
      'GET /admin/orders/o1/journal': { status: 200, body: [] },
      'POST /admin/orders/o1/transitions': {
        status: 200,
        body: adminOrder({
          status: 'confirmed',
          status_label: 'Confirmée',
          next_steps: ['cancelled', 'preparing'],
        }),
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Confirmer la commande' }));
    expect(screen.queryByRole('button', { name: 'Mettre en préparation' })).toBeNull();
    click('Oui');

    expect(await screen.findByRole('button', { name: 'Mettre en préparation' })).toBeVisible();
    expect(sent(calls, 'POST /admin/orders/o1/transitions')).toEqual({ to_status: 'confirmed' });
  });

  it('expédier exige de dire qui livre', async () => {
    const calls = renderAt('/admin/commandes/o1', {
      'GET /admin/orders/o1': {
        status: 200,
        body: adminOrder({ status: 'preparing', next_steps: ['cancelled', 'shipping'] }),
      },
      'GET /admin/orders/o1/journal': { status: 200, body: [] },
      'POST /admin/orders/o1/transitions': { status: 200, body: adminOrder() },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Expédier le colis' }));
    expect(screen.getByText('Indiquez qui livre ce colis.')).toBeVisible();

    type('Nom du livreur', 'Ibrahima');
    click('Expédier le colis');

    await screen.findByText(/Saisir la livraison/);
    expect(sent(calls, 'POST /admin/orders/o1/transitions')).toEqual({
      to_status: 'shipping',
      carrier_kind: 'visend_courier',
      carrier_name: 'Ibrahima',
    });
  });

  it('affiche l’historique des actions d’argent avec montant et référence', async () => {
    renderAt('/admin/commandes/o1', {
      'GET /admin/orders/o1': {
        status: 200,
        body: adminOrder({ status: 'paid', status_label: 'Payée' }),
      },
      'GET /admin/orders/o1/journal': {
        status: 200,
        body: [
          {
            action: 'order.mobile_payment_confirmed',
            label: 'Paiement confirmé',
            actor: 'fondateur',
            at: '2026-11-17T18:09:00Z',
            before: {},
            after: { amount_xof: 52_500, provider: 'manual-wave', reference: 'WV-1' },
          },
        ],
      },
    });
    expect(await screen.findByText('Paiement confirmé')).toBeVisible();
    expect(text()).toContain(`${xof(52_500)} · réf. WV-1 · Wave`);
  });
});

describe('A4 Livraisons dans Dakar', () => {
  const dakarOrder = (o: Record<string, unknown> = {}) =>
    adminOrder({
      delivery: { city: 'Dakar', is_dakar: true, transport_fee_xof: 0 },
      carrier: { kind: 'visend_courier', name: 'Ibrahima' },
      ...o,
    });

  it('le montant est calculé par le serveur et l’admin tape la somme rapportée', async () => {
    let quoted = 0;
    const calls = renderAt('/admin/livraisons/o1', {
      'GET /admin/orders/o1': { status: 200, body: dakarOrder() },
      'POST /admin/orders/o1/delivery-quote': () => {
        quoted += 1;
        return {
          status: 200,
          body: {
            products_xof: 50_000,
            transport_xof: 0,
            to_collect_xof: quoted > 1 ? 50_000 : 59_000,
            commission_xof: 10_000,
            nothing_kept: false,
          },
        };
      },
      'POST /admin/orders/o1/delivery': apiError(409, 'amount_mismatch', {
        expected_xof: 50_000,
        received_xof: 49_000,
      }),
    });
    await screen.findByText(xof(59_000));

    click('Un de moins gardé : Lampe');
    expect(await screen.findByText(xof(50_000))).toBeVisible();
    click('Enregistrer la livraison');
    expect(screen.getByText('Tapez la somme rapportée par le livreur.')).toBeVisible();

    type(/Somme rapportée/, '49 000');
    click('Enregistrer la livraison');
    expect(await screen.findByText(/Ne correspond pas : attendu/)).toBeVisible();
    expect(sent(calls, 'POST /admin/orders/o1/delivery')).toEqual({
      outcome: 'delivered',
      kept: [
        { product_id: 'p1', quantity: 2 },
        { product_id: 'p2', quantity: 0 },
      ],
      amount_collected_xof: 49_000,
    });
  });

  it('confirme les espèces reçues et annonce l’échéance de la commission', async () => {
    const delivered = dakarOrder({
      status: 'delivered',
      cash: {
        amount_xof: 25_000,
        collected_at: '2026-11-16T08:00:00Z',
        remitted_at: null,
        overdue: true,
      },
    });
    const calls = renderAt('/admin/livraisons', {
      'GET /admin/orders?zone=dakar&status=shipping': page([]),
      'GET /admin/orders?zone=dakar&status=delivered': page([delivered]),
      'GET /admin/orders?refused_return_pending=true': page([]),
      'POST /admin/orders/o1/cash-remittance': {
        status: 200,
        body: {
          ...delivered,
          status: 'paid',
          commission: {
            amount_xof: 5_000,
            deducted_xof: 0,
            net_xof: 5_000,
            due_at: '2026-11-18T16:00:00Z',
            status: 'due',
            status_label: 'Due',
          },
        },
      },
    });
    expect(await screen.findByText('En retard')).toBeVisible();
    click('Espèces reçues');
    expect(
      screen.getByText(/Le délai de 24 h pour verser la commission démarre maintenant/),
    ).toBeVisible();
    click('Oui, espèces reçues');

    expect(
      await screen.findByText(/Commission du vendeur due au plus tard le mercredi 18 novembre/),
    ).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /admin/orders/o1/cash-remittance')).toBe(true);
  });

  it('remet en stock les produits refusés seulement après confirmation du retour', async () => {
    const back = dakarOrder({
      status: 'paid',
      refused_return_pending: true,
      items: [item('p1', 'Montre', 1, 25_000, 1), item('p2', 'Lampe', 1, 9_000, 0)],
    });
    const calls = renderAt('/admin/livraisons', {
      'GET /admin/orders?zone=dakar&status=shipping': page([]),
      'GET /admin/orders?zone=dakar&status=delivered': page([]),
      'GET /admin/orders?refused_return_pending=true': page([back]),
      'POST /admin/orders/o1/refused-return': {
        status: 200,
        body: { ...back, refused_return_pending: false },
      },
    });
    expect(await screen.findByText('1 × Lampe')).toBeVisible();
    click('Revenus au dépôt');
    expect(calls.some((c) => c.key.endsWith('/refused-return'))).toBe(false);
    click('Oui, ils sont au dépôt');

    expect(await screen.findByText(/remis en stock/)).toBeVisible();
  });
});

describe('A5 Saisie hors de Dakar', () => {
  const routes = (extra: Record<string, unknown> = {}) => ({
    'GET /admin/orders/o1': { status: 200, body: adminOrder() },
    'GET /admin/settings/receiving-accounts': {
      status: 200,
      body: { wave_number: 'TEST 70 000 00 00', orange_money_number: '' },
    },
    'POST /admin/orders/o1/delivery-quote': {
      status: 200,
      body: {
        products_xof: 50_000,
        transport_xof: 2_500,
        to_collect_xof: 52_500,
        commission_xof: 10_000,
        nothing_kept: false,
      },
    },
    ...extra,
  });

  it('rappelle de ne jamais remettre le colis sur l’écran du client et montre le numéro de réception', async () => {
    renderAt('/admin/livraisons/hors-dakar/o1', routes());
    expect(
      await screen.findByText(/Ne jamais faire remettre le colis sur la foi de l’écran du client/),
    ).toBeVisible();
    expect(await screen.findByText(xof(52_500))).toBeVisible();
    expect(screen.getByText('Wave : TEST 70 000 00 00')).toBeVisible();
    const link = screen.getByRole('link', {
      name: 'Envoyer les instructions au client sur WhatsApp',
    });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/221761234567\?text=/);
  });

  it('signale des numéros de réception non réglés', async () => {
    renderAt(
      '/admin/livraisons/hors-dakar/o1',
      routes({
        'GET /admin/settings/receiving-accounts': {
          status: 200,
          body: { wave_number: '', orange_money_number: '' },
        },
      }),
    );
    expect(await screen.findByText(/Numéros de réception non renseignés/)).toBeVisible();
  });

  it('enregistre la livraison puis le paiement avec le montant tapé et la référence', async () => {
    const calls = renderAt(
      '/admin/livraisons/hors-dakar/o1',
      routes({
        'POST /admin/orders/o1/delivery': {
          status: 200,
          body: adminOrder({ status: 'delivered' }),
        },
        'POST /admin/orders/o1/mobile-payment': {
          status: 200,
          body: adminOrder({ status: 'paid', status_label: 'Payée' }),
        },
      }),
    );
    await screen.findByText(xof(52_500));
    click('Un de moins gardé : Lampe');
    click('Confirmer le paiement reçu');
    expect(screen.getByText('Tapez le montant reçu.')).toBeVisible();
    expect(screen.getByText('Recopiez la référence de la transaction.')).toBeVisible();

    type(/Montant reçu/, '52 500');
    type('Référence de la transaction', 'WV-123');
    click('Confirmer le paiement reçu');

    expect(await screen.findByText('Paiement confirmé pour Fatou Sall')).toBeVisible();
    expect(sent(calls, 'POST /admin/orders/o1/delivery')).toEqual({
      outcome: 'delivered',
      kept: [
        { product_id: 'p1', quantity: 2 },
        { product_id: 'p2', quantity: 0 },
      ],
    });
    expect(sent(calls, 'POST /admin/orders/o1/mobile-payment')).toEqual({
      wallet: 'wave',
      provider_reference: 'WV-123',
      amount_xof: 52_500,
    });
    const carrier = screen.getByRole('link', { name: /Confirmer au transporteur sur WhatsApp/ });
    expect(decodeURIComponent(carrier.getAttribute('href') ?? '')).toContain(
      'paiement reçu pour la commande de Fatou Sall',
    );
  });

  it('refuse un montant différent en donnant le montant attendu', async () => {
    renderAt(
      '/admin/livraisons/hors-dakar/o1',
      routes({
        'GET /admin/orders/o1': {
          status: 200,
          body: adminOrder({
            status: 'delivered',
            totals: {
              products_xof: 50_000,
              transport_xof: 2_500,
              to_announce_xof: 52_500,
              expected_commission_xof: 10_000,
            },
          }),
        },
        'POST /admin/orders/o1/mobile-payment': apiError(409, 'amount_mismatch', {
          expected_xof: 52_500,
          received_xof: 61_500,
        }),
      }),
    );
    expect(await screen.findByText(xof(52_500))).toBeVisible();
    type(/Montant reçu/, '61500');
    type('Référence de la transaction', 'WV-9');
    click('Confirmer le paiement reçu');

    expect(await screen.findByText(`Ne correspond pas : attendu ${xof(52_500)}.`)).toBeVisible();
  });
});

describe('Réglages', () => {
  it('enregistre les numéros de réception', async () => {
    const calls = renderAt('/admin/reglages', {
      'GET /admin/settings/receiving-accounts': {
        status: 200,
        body: { wave_number: '', orange_money_number: '' },
      },
      'PUT /admin/settings/receiving-accounts': {
        status: 200,
        body: {
          wave_number: 'TEST 70 000 00 00',
          orange_money_number: '',
          updated_at: '2026-11-17T12:00:00Z',
        },
      },
    });
    type(
      await screen
        .findByLabelText('Numéro Wave d’Access Digital Groupe')
        .then(() => 'Numéro Wave d’Access Digital Groupe'),
      'TEST 70 000 00 00',
    );
    click('Enregistrer');

    expect(await screen.findByText(/Numéros enregistrés/)).toBeVisible();
    expect(sent(calls, 'PUT /admin/settings/receiving-accounts')).toEqual({
      wave_number: 'TEST 70 000 00 00',
      orange_money_number: '',
    });
  });
});

describe('Produit manquant (admin)', () => {
  it('signale un exemplaire introuvable, après confirmation', async () => {
    const preparing = adminOrder({
      status: 'preparing',
      status_label: 'En préparation',
      next_steps: ['cancelled', 'shipping'],
      can_mark_missing: true,
    });
    const calls = renderAt('/admin/commandes/o1', {
      'GET /admin/orders/o1': { status: 200, body: preparing },
      'GET /admin/orders/o1/journal': { status: 200, body: [] },
      'POST /admin/orders/o1/missing-items': {
        status: 200,
        body: adminOrder({
          status: 'awaiting_seller',
          status_label: 'Produit manquant : choix du vendeur',
          missing_choice_expected: true,
          can_mark_missing: false,
          items: [
            { ...item('p1', 'Montre', 2, 25_000), quantity_missing: 1 },
            item('p2', 'Lampe', 1, 9_000),
          ],
        }),
      },
    });
    await screen.findByText('Produit manquant ?');
    expect(screen.queryByRole('button', { name: 'Signaler le manquant' })).toBeNull();
    click('Un de plus manquant : Montre');
    click('Signaler le manquant');
    expect(screen.getByText(/Signaler 1 × Montre comme introuvable/)).toBeVisible();
    click('Oui, signaler');

    expect(await screen.findByText('En attente du vendeur')).toBeVisible();
    expect(sent(calls, 'POST /admin/orders/o1/missing-items')).toEqual({
      missing: [{ product_id: 'p1', quantity: 1 }],
    });
    expect(text()).toContain('2 × Montre (manquant : 1)');
    expect(screen.queryByText('Produit manquant ?')).toBeNull();
  });

  it('à la livraison, on ne peut pas garder plus que ce qui reste à livrer', async () => {
    renderAt('/admin/livraisons/o1', {
      'GET /admin/orders/o1': {
        status: 200,
        body: adminOrder({
          delivery: { city: 'Dakar', is_dakar: true, transport_fee_xof: 0 },
          items: [{ ...item('p1', 'Montre', 2, 25_000), quantity_missing: 1 }],
        }),
      },
      'POST /admin/orders/o1/delivery-quote': {
        status: 200,
        body: {
          products_xof: 25_000,
          transport_xof: 0,
          to_collect_xof: 25_000,
          commission_xof: 5_000,
          nothing_kept: false,
        },
      },
    });
    expect(await screen.findByText(/à livrer : 1 · gardé : 1/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Un de plus gardé : Montre' })).toBeDisabled();
  });
});

describe('Étiquette du colis', () => {
  it('au nom d’Access Digital Groupe, avec le code lisible, sans vendeur ni prix', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    renderAt('/admin/commandes/o1/etiquette', {
      'GET /admin/orders/o1': {
        status: 200,
        body: adminOrder({
          items: [
            { ...item('p1', 'Montre', 2, 25_000), quantity_missing: 1 },
            item('p2', 'Lampe', 1, 9_000),
          ],
        }),
      },
    });
    const label = await screen.findByRole('article', { name: 'Étiquette du colis' });

    expect(label).toHaveTextContent('Access Digital Groupe');
    expect(label).toHaveTextContent('VS-7K3M9P');
    expect(label).toHaveTextContent('Fatou Sall');
    expect(label).toHaveTextContent('2 articles'); // 1 montre (1 manquante) + 1 lampe
    expect(label).not.toHaveTextContent('Démo Vendeur');
    expect(label).not.toHaveTextContent('F CFA');
    click('Imprimer l’étiquette');
    expect(print).toHaveBeenCalled();
  });

  it('se retrouve depuis la commande', async () => {
    renderAt('/admin/commandes/o1', {
      'GET /admin/orders/o1': {
        status: 200,
        body: adminOrder({ status: 'preparing', status_label: 'En préparation' }),
      },
      'GET /admin/orders/o1/journal': { status: 200, body: [] },
    });
    expect(await screen.findByRole('link', { name: /Imprimer l’étiquette/ })).toHaveAttribute(
      'href',
      '/admin/commandes/o1/etiquette',
    );
    expect(text()).toContain('VS-7K3M9P · Thiès');
  });
});

describe('Litiges admin (DEC-122)', () => {
  const OPEN = {
    id: 'd1',
    order_id: 'o1',
    order_code: 'VS-ABC234',
    reason_label: 'Colis non livré',
    message: 'Le client n’a rien reçu',
    status: 'open',
    status_label: 'En cours',
    admin_response: '',
    created_at: '2026-11-20T10:00:00Z',
    closed_at: null,
    seller_id: 's1',
    seller_name: 'Awa Diop',
  };

  it('répond et clôt un litige ; une réponse est obligatoire', async () => {
    const calls = renderAt('/admin/litiges', {
      'GET /admin/disputes?status=open': { status: 200, body: [OPEN] },
      'POST /admin/disputes/d1/close': {
        status: 200,
        body: { ...OPEN, status: 'resolved', status_label: 'Résolu', admin_response: 'Relivré' },
      },
    });

    expect(await screen.findByText(/Le client n’a rien reçu/)).toBeVisible();
    click('Résolu');
    expect(screen.getByText('Écrivez une réponse au vendeur.')).toBeVisible();

    type('Réponse au vendeur : VS-ABC234', 'Relivré');
    click('Résolu');

    expect(await screen.findByText('Aucun litige dans cette liste.')).toBeVisible();
    const sent = calls.find((c) => c.key === 'POST /admin/disputes/d1/close');
    expect(JSON.parse(sent?.init.body as string)).toEqual({
      status: 'resolved',
      response: 'Relivré',
    });
  });
});

describe('Retour client après paiement (DEC-126)', () => {
  it('saisit les produits rendus et envoie les quantités au serveur', async () => {
    const paid = adminOrder({
      status: 'paid',
      status_label: 'Payée',
      items: [item('p1', 'Montre', 2, 25_000, 2)],
      commission: { amount_xof: 6_000, net_xof: 6_000, status: 'due', due_at: null },
    });
    const calls = renderAt('/admin/commandes/o1', {
      'GET /admin/orders/o1': { status: 200, body: paid },
      'GET /admin/orders/o1/journal': { status: 200, body: [] },
      'POST /admin/orders/o1/customer-return': {
        status: 200,
        body: { ...paid, items: [{ ...item('p1', 'Montre', 2, 25_000, 2), quantity_returned: 1 }] },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Retour client après paiement' }));
    click('Enregistrer le retour');
    expect(screen.getByText('Indiquez au moins un produit rendu.')).toBeVisible();

    type(/Montre/, '1');
    click('Enregistrer le retour');

    expect(await screen.findByText(/Retour enregistré/)).toBeVisible();
    expect(sent(calls, 'POST /admin/orders/o1/customer-return')).toEqual({
      items: [{ product_id: 'p1', quantity: 1 }],
    });
  });
});

describe('Employés (DEC-156)', () => {
  const STAFF = { id: 'e1', role: 'staff', username: 'employe-awa', full_name: 'Awa' };
  const asStaff = { 'GET /auth/me': { status: 200, body: STAFF } };

  it('l’admin ajoute un employé, qui reçoit un lien pour choisir son mot de passe', async () => {
    const calls = renderAt('/admin/employes', {
      'GET /admin/staff': { status: 200, body: [] },
      'POST /admin/staff': {
        status: 201,
        body: {
          id: 'e1',
          full_name: 'Awa Ndiaye',
          email: 'awa@example.com',
          is_active: true,
          invitation_pending: true,
          date_joined: '2026-12-03T10:00:00Z',
          last_login: null,
          email_sent: true,
        },
      },
    });
    await screen.findByText('Aucun employé pour le moment.');
    type('Nom complet', 'Awa Ndiaye');
    type('Adresse e-mail', 'awa@example.com');
    click('Ajouter');

    expect(await screen.findByText(/Un e-mail lui a été envoyé/)).toBeVisible();
    expect(sent(calls, 'POST /admin/staff')).toEqual({
      full_name: 'Awa Ndiaye',
      email: 'awa@example.com',
    });
  });

  it('l’employé arrive sur ses tâches, sans aucun montant', async () => {
    renderAt('/admin', {
      ...asStaff,
      'GET /admin/dashboard': {
        status: 200,
        body: { orders_to_confirm: 3, orders_to_prepare: 0, disputes_open: 1 },
      },
    });

    expect(await screen.findByRole('heading', { name: /Bonjour Awa/ })).toBeVisible();
    expect(await screen.findByText('Commandes à confirmer')).toBeVisible();
    expect(screen.getByText('Litiges à traiter')).toBeVisible();
    expect(text()).not.toMatch(/F\s?CFA|Commissions|Ventes|Marge/);
    // Ni Commissions ni Vendeurs dans ses onglets.
    const tabs = screen.getByRole('navigation', { name: 'Navigation admin' });
    expect(tabs.textContent).not.toMatch(/Commissions|Vendeurs/);
    expect(tabs.textContent).toMatch(/Produits/);
  });

  it('un écran réservé à l’admin reste fermé à l’employé', async () => {
    renderAt('/admin/commissions', asStaff);
    expect(await screen.findByText('Cet écran est réservé à l’administrateur.')).toBeVisible();
  });

  it('l’employé saisit les livraisons mais ne confirme pas les espèces', async () => {
    const delivered = adminOrder({
      status: 'delivered',
      delivery: { city: 'Dakar', is_dakar: true, transport_fee_xof: 0 },
      carrier: { kind: 'visend_courier', name: 'Ibrahima' },
      cash: {
        amount_xof: 25_000,
        collected_at: '2026-11-16T08:00:00Z',
        remitted_at: null,
        overdue: false,
      },
    });
    renderAt('/admin/livraisons', {
      ...asStaff,
      'GET /admin/orders?zone=dakar&status=shipping': page([]),
      'GET /admin/orders?zone=dakar&status=delivered': page([delivered]),
      'GET /admin/orders?refused_return_pending=true': page([]),
    });

    expect(await screen.findByText('Remise à confirmer par l’administrateur.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Espèces reçues' })).toBeNull();
  });
});

describe('Commandes rapides (DEC-183)', () => {
  it('« Étape suivante » fait avancer les commandes cochées d’un coup', async () => {
    const calls = renderAt('/admin/commandes?etape=new', {
      'GET /admin/orders?status=new': page([
        adminOrder({ id: 'o1', code: 'VS-AAAA11', status: 'new', status_label: 'Nouvelle' }),
        adminOrder({ id: 'o2', code: 'VS-BBBB22', status: 'new', status_label: 'Nouvelle' }),
      ]),
      'POST /admin/orders/bulk-next-step': {
        status: 200,
        body: {
          results: [
            { id: 'o1', ok: true, status: 'confirmed' },
            { id: 'o2', ok: true, status: 'confirmed' },
          ],
        },
      },
    });

    fireEvent.click(await screen.findByLabelText('Tout cocher'));
    click(/Passer à « À préparer » \(2\)/);

    expect(await screen.findByText('2 commandes avancées.')).toBeVisible();
    expect(sent(calls, 'POST /admin/orders/bulk-next-step')).toEqual({ order_ids: ['o1', 'o2'] });
  });

  it('vers « En livraison », le livreur choisi est envoyé', async () => {
    const calls = renderAt('/admin/commandes?etape=preparing', {
      'GET /admin/orders?status=preparing': page([
        adminOrder({ id: 'o1', status: 'preparing', status_label: 'En préparation' }),
      ]),
      'POST /admin/orders/bulk-next-step': {
        status: 200,
        body: { results: [{ id: 'o1', ok: true, status: 'shipping' }] },
      },
    });

    fireEvent.click(await screen.findByLabelText('Sélectionner VS-7K3M9P'));
    click(/Passer à « En livraison » \(1\)/);

    await screen.findByText('1 commande avancée.');
    expect(sent(calls, 'POST /admin/orders/bulk-next-step')).toEqual({
      order_ids: ['o1'],
      carrier_kind: 'visend_courier',
      carrier_name: '',
    });
  });

  it('« Livrée et payée » dans Dakar : une confirmation, puis un seul appel', async () => {
    const calls = renderAt('/admin/commandes?etape=shipping', {
      'GET /admin/orders?status=shipping': page([
        adminOrder({ delivery: { city: 'Médina', is_dakar: true, transport_fee_xof: 1_500 } }),
      ]),
      'POST /admin/orders/o1/quick-settle': { status: 200, body: adminOrder({ status: 'paid' }) },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Livrée et payée' }));
    expect(screen.getByRole('dialog', { name: 'Livrée et payée' })).toBeVisible();
    click('Confirmer');

    expect(await screen.findByText('VS-7K3M9P : livrée et payée.')).toBeVisible();
    expect(sent(calls, 'POST /admin/orders/o1/quick-settle')).toEqual({});
  });

  it('« Livrée et payée » hors de Dakar demande la référence du paiement', async () => {
    const calls = renderAt('/admin/commandes?etape=shipping', {
      'GET /admin/orders?status=shipping': page([adminOrder()]),
      'POST /admin/orders/o1/quick-settle': { status: 200, body: adminOrder({ status: 'paid' }) },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Livrée et payée' }));
    expect(screen.getByRole('button', { name: 'Confirmer' })).toBeDisabled();
    type('Référence du paiement', 'WV-123');
    click('Confirmer');

    await screen.findByText('VS-7K3M9P : livrée et payée.');
    expect(sent(calls, 'POST /admin/orders/o1/quick-settle')).toEqual({
      wallet: 'wave',
      provider_reference: 'WV-123',
    });
  });

  it('« Problème » ouvre la commande détaillée', async () => {
    renderAt('/admin/commandes?etape=shipping', {
      'GET /admin/orders?status=shipping': page([adminOrder()]),
    });

    expect(await screen.findByRole('link', { name: 'Problème' })).toHaveAttribute(
      'href',
      '/admin/commandes/o1',
    );
  });
});
