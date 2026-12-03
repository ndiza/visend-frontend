import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { apiError, mockApi } from '../../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const PRODUCT = {
  id: 'p1',
  name: 'Montre connectée',
  description: 'Écran couleur.',
  price_xof: 25_000,
  commission_xof: 5_000,
  purchase_price_xof: null,
  in_public_preview: false,
  visible_in_trial: false,
  stock_available: 12,
  status: 'published',
  created_at: '2026-11-17T10:00:00Z',
  updated_at: '2026-11-17T10:00:00Z',
  media: [],
  visible_from_level: 1,
};

function renderAt(path: string, routes: Record<string, unknown>) {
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
const sent = (calls: ReturnType<typeof mockApi>, key: string) =>
  JSON.parse(calls.find((c) => c.key === key)?.init.body as string) as unknown;

const detailRoutes = (extra: Record<string, unknown> = {}) => ({
  'GET /admin/products/p1': { status: 200, body: PRODUCT },
  'GET /admin/products/p1/stock-movements': {
    status: 200,
    body: [
      {
        delta: 12,
        reason: 'entry',
        reason_label: 'Entrée en stock',
        note: 'Arrivage',
        author: 'fondateur',
        order_id: null,
        created_at: '2026-11-17T09:00:00Z',
      },
    ],
  },
  'GET /admin/products/p1/journal': { status: 200, body: [] },
  ...extra,
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Produits (admin)', () => {
  it('liste le stock et le niveau à partir duquel le produit est visible', async () => {
    renderAt('/admin/produits', {
      'GET /admin/products?page_size=100': {
        status: 200,
        body: {
          count: 2,
          next: null,
          results: [
            PRODUCT,
            { ...PRODUCT, id: 'p2', name: 'Drone', stock_available: 0, visible_from_level: null },
          ],
        },
      },
    });
    expect(await screen.findByText('Visible dès le niveau 1')).toBeVisible();
    expect(screen.getByText('Visible par aucun niveau')).toBeVisible();
    expect(screen.getByText('Rupture')).toBeVisible(); // 0 en stock
    expect(screen.getByText('12 en stock')).toBeVisible();
    // Sans photo : la vignette le dit (le produit de test n'a pas de média).
    expect(screen.getAllByText('Sans photo')).toHaveLength(2);
  });

  it('crée un produit en montrant ce qui manque, montants en entiers', async () => {
    const calls = renderAt('/admin/produits/nouveau', {
      'POST /admin/products': { status: 201, body: { ...PRODUCT, status: 'draft' } },
      ...detailRoutes(),
    });
    click(
      await screen
        .findByRole('button', { name: 'Créer le produit' })
        .then(() => 'Créer le produit'),
    );
    expect(screen.getByText('Indiquez le nom.')).toBeVisible();
    expect(screen.getByText('Indiquez la commission du vendeur, en F CFA.')).toBeVisible();
    expect(screen.getByText('Indiquez le prix d’achat, en F CFA.')).toBeVisible();

    type('Nom', 'Montre connectée');
    type('Description', 'Écran couleur.');
    type(/Prix de vente/, '25 000');
    type(/Commission du vendeur/, '5 000');
    type(/Prix d’achat/, '14 000');
    click('Créer le produit');

    expect(await screen.findByRole('heading', { name: 'Montre connectée' })).toBeVisible();
    expect(sent(calls, 'POST /admin/products')).toEqual({
      name: 'Montre connectée',
      description: 'Écran couleur.',
      price_xof: 25_000,
      commission_xof: 5_000,
      purchase_price_xof: 14_000,
      status: 'draft',
      in_public_preview: false,
      visible_in_trial: false,
      category: null, // « Autres » par défaut
    });
  });

  it('une correction de stock exige un motif et envoie un retrait négatif', async () => {
    const calls = renderAt(
      '/admin/produits/p1',
      detailRoutes({
        'POST /admin/products/p1/stock': { status: 200, body: { ...PRODUCT, stock_available: 10 } },
      }),
    );
    await screen.findByText('Stock : 12 disponible(s)');
    fireEvent.click(screen.getByLabelText('Correction'));
    type('Quantité', '2');
    click('Enregistrer le mouvement');
    expect(screen.getByText(/Le motif est obligatoire/)).toBeVisible();

    type('Motif', 'Inventaire : 2 cassées');
    click('Enregistrer le mouvement');

    expect(await screen.findByText('Stock mis à jour : 10 disponible(s).')).toBeVisible();
    expect(sent(calls, 'POST /admin/products/p1/stock')).toEqual({
      kind: 'correction',
      delta: -2,
      reason: 'Inventaire : 2 cassées',
    });
  });

  it('affiche le refus du serveur quand le stock deviendrait négatif', async () => {
    renderAt(
      '/admin/produits/p1',
      detailRoutes({
        'POST /admin/products/p1/stock': apiError(400, 'stock_negative'),
      }),
    );
    await screen.findByText('Stock : 12 disponible(s)');
    fireEvent.click(screen.getByLabelText('Correction'));
    type('Quantité', '50');
    type('Motif', 'Erreur');
    click('Enregistrer le mouvement');
    expect(await screen.findByText('stock_negative')).toBeVisible();
  });

  it('un arrivage envoie un ajout et montre les mouvements', async () => {
    const calls = renderAt(
      '/admin/produits/p1',
      detailRoutes({
        'POST /admin/products/p1/stock': { status: 200, body: { ...PRODUCT, stock_available: 22 } },
      }),
    );
    expect(await screen.findByText('+12 · Entrée en stock')).toBeVisible();
    type('Quantité', '10');
    type('Motif', 'Arrivage fournisseur');
    click('Enregistrer le mouvement');
    await screen.findByText('Stock mis à jour : 22 disponible(s).');
    expect(sent(calls, 'POST /admin/products/p1/stock')).toEqual({
      kind: 'entry',
      delta: 10,
      reason: 'Arrivage fournisseur',
    });
  });

  it('enregistre une modification de prix', async () => {
    const calls = renderAt(
      '/admin/produits/p1',
      detailRoutes({
        'PATCH /admin/products/p1': { status: 200, body: { ...PRODUCT, price_xof: 27_000 } },
      }),
    );
    await screen.findByDisplayValue('25000');
    type(/Prix de vente/, '27000');
    click('Enregistrer');
    expect(screen.getByText('Indiquez le prix d’achat, en F CFA.')).toBeVisible();
    type(/Prix d’achat/, '14000');
    click('Enregistrer');
    expect(await screen.findByText(/Produit enregistré/)).toBeVisible();
    expect(sent(calls, 'PATCH /admin/products/p1')).toMatchObject({ price_xof: 27_000 });
  });

  it('enregistre le prix d’achat, réservé à l’admin', async () => {
    const calls = renderAt(
      '/admin/produits/p1',
      detailRoutes({
        'PATCH /admin/products/p1': {
          status: 200,
          body: { ...PRODUCT, purchase_price_xof: 14_000 },
        },
      }),
    );
    await screen.findByDisplayValue('25000');
    expect(screen.getByText(/Visible par l’admin seulement/)).toBeVisible();
    type(/Prix d’achat/, '14 000');
    click('Enregistrer');
    await screen.findByText(/Produit enregistré/);
    expect(sent(calls, 'PATCH /admin/products/p1')).toMatchObject({ purchase_price_xof: 14_000 });
  });

  it('plus de case « page publique » : la vitrine publique a ses propres images', async () => {
    renderAt('/admin/produits/p1', detailRoutes({}));
    await screen.findByDisplayValue('25000');
    expect(screen.queryByLabelText(/page publique/)).toBeNull();
  });
});

describe('Aperçu vendeur', () => {
  it('la fiche propose « Voir l’aperçu vendeur »', async () => {
    renderAt('/admin/produits/p1', {
      'GET /admin/products/p1': { status: 200, body: PRODUCT },
    });
    expect(await screen.findByRole('link', { name: 'Voir l’aperçu vendeur' })).toHaveAttribute(
      'href',
      '/admin/produits/p1/apercu',
    );
  });

  it('montre la carte du catalogue et la fiche comme le vendeur les voit', async () => {
    renderAt('/admin/produits/p1/apercu', {
      'GET /admin/products/p1': {
        status: 200,
        body: {
          ...PRODUCT,
          media: [
            {
              id: 'm1',
              kind: 'image',
              url: '/api/v1/admin/products/p1/media/m1',
              size_bytes: 10,
              sort_order: 0,
            },
          ],
        },
      },
    });

    expect(await screen.findByRole('heading', { name: 'Aperçu vendeur' })).toBeVisible();
    expect(screen.getByText('Visible par les vendeurs dès le Niveau 1.')).toBeVisible();
    const catalog = screen.getByRole('region', { name: 'Dans le catalogue' });
    expect(within(catalog).getByText('Montre connectée')).toBeVisible();
    const sheet = screen.getByRole('region', { name: 'Fiche produit' });
    expect((sheet.textContent ?? '').replace(/\s+/g, ' ')).toMatch(
      /Votre commission 5 000 F CFA.*12 en stock/,
    );
    expect(within(sheet).getByRole('img', { name: 'Montre connectée' })).toHaveAttribute(
      'src',
      '/api/v1/admin/products/p1/media/m1',
    );
  });
});

describe('Produits vus par un employé (DEC-153)', () => {
  const STAFF = { id: 'e1', role: 'staff', username: 'employe-awa', full_name: 'Awa' };

  it('modifie le texte sans voir ni changer aucun montant', async () => {
    const calls = renderAt(
      '/admin/produits/p1',
      detailRoutes({
        'GET /auth/me': { status: 200, body: STAFF },
        'PATCH /admin/products/p1': {
          status: 200,
          body: { ...PRODUCT, description: 'Bracelet noir' },
        },
      }),
    );
    await screen.findByDisplayValue('Écran couleur.');
    expect(screen.queryByLabelText(/Prix d’achat/)).toBeNull();
    expect(screen.queryByLabelText(/Prix de vente/)).toBeNull();
    expect(screen.getByText(/modifiés par l’administrateur/)).toBeVisible();

    type('Description', 'Bracelet noir');
    click('Enregistrer');
    await screen.findByText(/Produit enregistré/);
    const body = sent(calls, 'PATCH /admin/products/p1');
    expect(body).toMatchObject({ description: 'Bracelet noir' });
    for (const key of ['price_xof', 'commission_xof', 'purchase_price_xof']) {
      expect(body).not.toHaveProperty(key);
    }
    expect(calls.some((c) => c.key === 'GET /admin/products/p1/journal')).toBe(false);
  });

  it('ne propose ni « Nouveau produit » ni la gestion des catégories', async () => {
    renderAt('/admin/produits', {
      'GET /auth/me': { status: 200, body: STAFF },
      'GET /admin/products': { status: 200, body: { count: 0, next: null, results: [] } },
      'GET /admin/categories': { status: 200, body: [] },
    });
    await screen.findByRole('heading', { name: 'Produits' });
    expect(screen.queryByRole('link', { name: /Nouveau produit/ })).toBeNull();
  });
});
