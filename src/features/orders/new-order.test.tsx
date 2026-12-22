import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';

const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });

const CATALOG: Record<string, { name: string; price: number; commission: number; stock: number }> =
  {
    p1: { name: 'Montre connectée', price: 25_000, commission: 5_000, stock: 12 },
    p2: { name: 'Lampe LED', price: 9_000, commission: 2_000, stock: 1 },
  };
const CITIES = [
  { id: 1, name: 'Plateau', is_dakar: true, zone: 1, transport_fee_xof: 1_500 },
  { id: 2, name: 'Thiès', is_dakar: false, zone: 0, transport_fee_xof: 2_500 },
];

/** Devis simulé : reproduit la réponse de l'API (les vrais calculs sont testés côté serveur). */
function quoteReply(init: RequestInit) {
  const body = JSON.parse(init.body as string) as {
    items: { product_id: string; quantity: number }[];
    delivery_city_id: number | null;
  };
  const unknown = body.items.filter((i) => !CATALOG[i.product_id]).map((i) => i.product_id);
  if (unknown.length) return apiError(400, 'unknown_product', { products: unknown });
  const city = CITIES.find((c) => c.id === body.delivery_city_id) ?? null;
  const lines = body.items.map((i) => {
    const p = CATALOG[i.product_id]!;
    return {
      product_id: i.product_id,
      product_name: p.name,
      quantity: i.quantity,
      unit_price_xof: p.price,
      unit_commission_xof: p.commission,
      stock_available: p.stock,
      price_xof: p.price * i.quantity,
      commission_xof: p.commission * i.quantity,
    };
  });
  const products = lines.reduce((s, l) => s + l.price_xof, 0);
  const transport = city ? city.transport_fee_xof : null;
  return {
    status: 200,
    body: {
      lines,
      city: city && { id: city.id, name: city.name, is_dakar: city.is_dakar },
      products_xof: products,
      transport_xof: transport,
      to_announce_xof: products + (transport ?? 0),
      expected_commission_xof: lines.reduce((s, l) => s + l.commission_xof, 0),
      shortages: Object.fromEntries(
        lines
          .filter((l) => l.quantity > l.stock_available)
          .map((l) => [l.product_id, { requested: l.quantity, available: l.stock_available }]),
      ),
    },
  };
}

function renderNewOrder(
  routes: Record<string, unknown> = {},
  access: Record<string, unknown> = {},
  path = '/app/commandes/nouvelle?produit=p1',
) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: me },
    ...sellerSpace({ access }),
    'GET /seller/delivery-cities': { status: 200, body: CITIES },
    'POST /seller/orders/quote': quoteReply,
    'GET /seller/products?available=true': {
      status: 200,
      body: {
        count: 2,
        next: null,
        previous: null,
        results: Object.entries(CATALOG).map(([id, p]) => ({
          id,
          name: p.name,
          description: '',
          price_xof: p.price,
          commission_xof: p.commission,
          stock_available: p.stock,
          is_available: true,
          media: [],
        })),
      },
    },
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
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function fillCustomer(cityId = '1') {
  click('Continuer');
  await screen.findByRole('heading', { name: 'Client à livrer' });
  type('Nom du client', 'Fatou Sall');
  type('Téléphone du client', '76 123 45 67');
  fireEvent.change(screen.getByLabelText('Quartier (Dakar) ou ville de livraison'), {
    target: { value: cityId },
  });
  type('Quartier ou adresse', 'Sicap Liberté 6');
  type('Point de repère (facultatif)', 'Derrière la pharmacie');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SC-14 Nouvelle commande · produits', () => {
  it('part du produit choisi, avec prix et commission venus du serveur, sans code interne', async () => {
    renderNewOrder();

    expect(await screen.findByText('Montre connectée')).toBeVisible();
    expect(text()).toContain(`Votre commission${xof(5_000)}`);
    expect(text()).toContain(`Prix des produits${xof(25_000)}`);
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('change la quantité et recalcule le total par le serveur', async () => {
    const calls = renderNewOrder();
    await screen.findByText('Montre connectée');

    click('Ajouter un exemplaire de Montre connectée');

    expect(await screen.findByText(xof(50_000))).toBeVisible();
    const last = calls.filter((c) => c.key === 'POST /seller/orders/quote').at(-1);
    expect(JSON.parse(last?.init.body as string)).toEqual({
      items: [{ product_id: 'p1', quantity: 2 }],
      delivery_city_id: null,
    });
  });

  it('retire un produit quand sa quantité tombe à 0, puis demande au moins un produit', async () => {
    renderNewOrder();
    await screen.findByText('Montre connectée');

    click('Retirer un exemplaire de Montre connectée');
    expect(screen.queryByText('Montre connectée')).toBeNull();
    click('Continuer');

    expect(screen.getByText('Ajoutez au moins un produit.')).toBeVisible();
  });

  it('signale une rupture et bloque la suite', async () => {
    renderNewOrder({}, {}, '/app/commandes/nouvelle?produit=p2');
    await screen.findByText('Lampe LED');

    click('Ajouter un exemplaire de Lampe LED');

    expect(await screen.findByText('Stock insuffisant : 1 disponible')).toBeVisible();
    click('Continuer');
    expect(screen.getByText('Réduisez les quantités en rupture avant de continuer.')).toBeVisible();
  });

  it('ajoute un autre produit depuis la liste', async () => {
    renderNewOrder();
    await screen.findByText('Montre connectée');

    click('+ Ajouter un produit');
    fireEvent.click(await screen.findByRole('button', { name: 'Ajouter Lampe LED' }));

    expect(await screen.findByRole('button', { name: 'Lampe LED est déjà ajouté' })).toBeDisabled();
    expect(
      await screen.findByText(`Prix des produits${xof(34_000)}`.replace(/^Prix des produits/, '')),
    ).toBeVisible();
  });

  it('retire un produit devenu indisponible et le dit', async () => {
    renderNewOrder({}, {}, '/app/commandes/nouvelle?produit=inconnu');

    expect(
      await screen.findByText('Un produit n’est plus disponible : il a été retiré de la commande.'),
    ).toBeVisible();
  });
});

describe('SC-14 Nouvelle commande · client', () => {
  it('montre sous chaque champ ce qui manque', async () => {
    renderNewOrder();
    await screen.findByText('Montre connectée');
    click('Continuer');
    await screen.findByRole('heading', { name: 'Client à livrer' });

    click('Voir le récapitulatif');

    expect(screen.getByText('Indiquez le nom du client.')).toBeVisible();
    expect(screen.getByText('Indiquez le numéro du client.')).toBeVisible();
    expect(screen.getByText('Choisissez la ville de livraison.')).toBeVisible();
    expect(screen.getByText('Indiquez le quartier ou l’adresse.')).toBeVisible();
    // DEC-181 : le point de repère est facultatif, aucune erreur s'il est vide.
    expect(screen.queryByText('Indiquez un point de repère pour le livreur.')).toBeNull();
  });

  it('groupe les quartiers de Dakar et les villes, avec le prix de la livraison', async () => {
    renderNewOrder();
    await screen.findByText('Montre connectée');
    click('Continuer');
    const select = await screen.findByLabelText('Quartier (Dakar) ou ville de livraison');

    const dakar = within(select).getByRole('group', { name: 'Dakar' });
    const outside = within(select).getByRole('group', { name: 'Hors de Dakar' });
    expect(within(dakar).getByRole('option').textContent).toBe(
      `Plateau · livraison ${formatXof(1_500)}`,
    );
    expect(within(outside).getByRole('option').textContent).toBe(
      `Thiès · livraison ${formatXof(2_500)}`,
    );
  });
});

describe('SC-14 Nouvelle commande · récapitulatif et envoi', () => {
  it('Dakar : total à annoncer avec la livraison de la zone, paiement en espèces', async () => {
    renderNewOrder();
    await screen.findByText('Montre connectée');
    await fillCustomer('1');
    click('Voir le récapitulatif');

    expect(await screen.findByText('Total à annoncer au client')).toBeVisible();
    expect(text()).toContain(`Total à annoncer au client${xof(26_500)}`);
    expect(screen.getByText(/Payé en espèces à la livraison/)).toBeVisible();
    expect(text()).toContain(`Livraison (Plateau)${xof(1_500)}`);
    expect(
      screen.getByText(/Vous pourrez annuler tant que la commande n’est pas en préparation/),
    ).toBeVisible();
  });

  it('hors de Dakar : transport compris, paiement Wave ou Orange Money', async () => {
    renderNewOrder();
    await screen.findByText('Montre connectée');
    await fillCustomer('2');
    click('Voir le récapitulatif');

    expect(await screen.findByText(/Payé à la réception par Wave ou Orange Money/)).toBeVisible();
    expect(text()).toContain(`Total à annoncer au client${xof(27_500)}`);
  });

  it('envoie la commande avec le client en +221 et une clé d’idempotence', async () => {
    const calls = renderNewOrder({
      'POST /seller/orders': {
        status: 201,
        body: {
          id: 'o1',
          status: 'new',
          status_label: 'Nouvelle',
          totals: {
            products_xof: 25_000,
            transport_xof: 0,
            to_announce_xof: 25_000,
            expected_commission_xof: 5_000,
          },
          delivery: { city: 'Dakar', is_dakar: true, transport_fee_xof: 0 },
          customer: { name: 'Fatou Sall', phone: '+221761234567' },
        },
      },
    });
    await screen.findByText('Montre connectée');
    await fillCustomer('1');
    click('Voir le récapitulatif');
    await screen.findByText('Total à annoncer au client');
    fireEvent.click(screen.getByLabelText('J’ai appelé le client, il confirme'));
    click('Envoyer la commande');

    expect(await screen.findByRole('heading', { name: 'Commande envoyée' })).toBeVisible();
    const sent = calls.find((c) => c.key === 'POST /seller/orders');
    expect(JSON.parse(sent?.init.body as string)).toEqual({
      items: [{ product_id: 'p1', quantity: 1 }],
      delivery_city_id: 1,
      client_confirmed: true,
      customer: {
        name: 'Fatou Sall',
        phone: '+221761234567',
        phone_2: '',
        address: 'Sicap Liberté 6',
        landmark: 'Derrière la pharmacie',
        comment: '',
        preferred_delivery_slot: '',
      },
    });
    expect(new Headers(sent?.init.headers).get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('après une coupure, le nouvel essai garde la même clé (pas de doublon)', async () => {
    let attempt = 0;
    const calls = renderNewOrder({
      'POST /seller/orders': () => {
        attempt += 1;
        return attempt === 1 ? { status: 503, body: {} } : apiError(409, 'ordering_not_allowed');
      },
    });
    await screen.findByText('Montre connectée');
    await fillCustomer('1');
    click('Voir le récapitulatif');
    await screen.findByText('Total à annoncer au client');
    fireEvent.click(screen.getByLabelText('J’ai appelé le client, il confirme'));

    click('Envoyer la commande');
    expect(await screen.findByText(/elle ne sera pas créée deux fois/)).toBeVisible();
    click('Envoyer la commande');
    expect(await screen.findByText(/Vous ne pouvez plus commander/)).toBeVisible();

    const keys = calls
      .filter((c) => c.key === 'POST /seller/orders')
      .map((c) => new Headers(c.init.headers).get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it('refuse l’envoi tant que la case « J’ai appelé le client » n’est pas cochée', async () => {
    const calls = renderNewOrder({});
    await screen.findByText('Montre connectée');
    await fillCustomer('1');
    click('Voir le récapitulatif');
    await screen.findByText('Total à annoncer au client');

    click('Envoyer la commande');

    expect(
      screen.getByText('Appelez le client et cochez la case avant d’envoyer la commande.'),
    ).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /seller/orders')).toBe(false);
  });

  it('stock changé pendant l’envoi : retour aux produits avec un message', async () => {
    renderNewOrder({ 'POST /seller/orders': apiError(409, 'insufficient_stock') });
    await screen.findByText('Montre connectée');
    await fillCustomer('1');
    click('Voir le récapitulatif');
    await screen.findByText('Total à annoncer au client');
    fireEvent.click(screen.getByLabelText('J’ai appelé le client, il confirme'));
    click('Envoyer la commande');

    expect(
      await screen.findByText('Le stock a changé entre-temps. Vérifiez les quantités.'),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Produits' })).toBeVisible();
  });
});

describe('Quand le vendeur ne peut pas commander', () => {
  it('compte en vérification : explication et aucun formulaire', async () => {
    renderNewOrder({}, { can_order: false, reason: 'account_pending_review' });

    expect(await screen.findByText('Vous ne pouvez pas commander pour le moment')).toBeVisible();
    expect(screen.getByText(/dès la validation de votre compte/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Continuer' })).toBeNull();
  });
});
