import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { mockApi } from '../../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const CATEGORIES = [
  { id: 'c1', name: 'High-Tech & Audio', position: 10, product_count: 3 },
  { id: 'c2', name: 'Santé & Beauté', position: 20, product_count: 0 },
];
const PRODUCT = {
  id: 'p1',
  name: 'Enceinte',
  description: 'd',
  price_xof: 22_000,
  commission_xof: 5_500,
  purchase_price_xof: 12_000,
  in_public_preview: false,
  visible_in_trial: false,
  category: 'c1',
  stock_available: 5,
  status: 'published',
  created_at: '2026-11-17T10:00:00Z',
  updated_at: '2026-11-17T10:00:00Z',
  media: [],
  visible_from_level: 1,
};
const EMPTY_PAGE = { count: 0, next: null, previous: null, results: [] };

function renderAt(path: string, routes: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    'GET /admin/categories': { status: 200, body: CATEGORIES },
    'GET /admin/products?page_size=100': {
      status: 200,
      body: { ...EMPTY_PAGE, count: 1, results: [PRODUCT] },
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

const sent = (calls: ReturnType<typeof mockApi>, key: string) =>
  JSON.parse(calls.find((c) => c.key === key)?.init.body as string) as unknown;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Catégories (admin)', () => {
  it('liste les catégories et montre la catégorie de chaque produit', async () => {
    renderAt('/admin/produits');
    const row = await screen.findByRole('link', { name: /Enceinte/ });
    expect(within(row).getByText('High-Tech & Audio')).toBeVisible();
    fireEvent.click(screen.getByText('Catégories'));
    expect(screen.getByText('3 produits')).toBeVisible();
  });

  it('ajoute une catégorie à la fin de la liste', async () => {
    const calls = renderAt('/admin/produits', {
      'POST /admin/categories': {
        status: 201,
        body: { id: 'c3', name: 'Gadgets', position: 30, product_count: 0 },
      },
    });
    await screen.findByRole('link', { name: /Enceinte/ });
    fireEvent.click(screen.getByText('Catégories'));
    fireEvent.change(screen.getByLabelText('Nouvelle catégorie'), { target: { value: 'Gadgets' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await vi.waitFor(() =>
      expect(sent(calls, 'POST /admin/categories')).toEqual({ name: 'Gadgets', position: 30 }),
    );
  });

  it('supprimer demande confirmation et rappelle qu’aucun produit n’est supprimé', async () => {
    const calls = renderAt('/admin/produits', { 'DELETE /admin/categories/c1': { status: 204 } });
    await screen.findByRole('link', { name: /Enceinte/ });
    fireEvent.click(screen.getByText('Catégories'));
    const row = screen.getByText('High-Tech & Audio', { selector: 'strong' }).closest('li')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Supprimer' }));
    expect(
      screen.getByText(/passeront dans « Autres »\. Aucun produit n’est supprimé/),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));
    await vi.waitFor(() =>
      expect(calls.map((c) => c.key)).toContain('DELETE /admin/categories/c1'),
    );
  });

  it('la fiche produit envoie la catégorie choisie', async () => {
    const calls = renderAt('/admin/produits/p1', {
      'GET /admin/products/p1': { status: 200, body: PRODUCT },
      'GET /admin/products/p1/stock-movements': { status: 200, body: [] },
      'GET /admin/products/p1/journal': { status: 200, body: [] },
      'PATCH /admin/products/p1': { status: 200, body: { ...PRODUCT, category: 'c2' } },
    });
    const select = await screen.findByLabelText('Catégorie');
    await vi.waitFor(() => expect(select).toHaveValue('c1'));
    fireEvent.change(select, { target: { value: 'c2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await vi.waitFor(() =>
      expect(sent(calls, 'PATCH /admin/products/p1')).toMatchObject({ category: 'c2' }),
    );
  });
});

describe('Liste des produits (admin)', () => {
  it('montre la photo principale de chaque produit', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/categories': { status: 200, body: CATEGORIES },
      'GET /admin/products?page_size=100': {
        status: 200,
        body: {
          ...EMPTY_PAGE,
          count: 1,
          results: [
            {
              ...PRODUCT,
              media: [
                { id: 'v', kind: 'video', url: '/api/v1/v', size_bytes: 1, sort_order: 0 },
                { id: 'i', kind: 'image', url: '/api/v1/i', size_bytes: 1, sort_order: 1 },
              ],
            },
          ],
        },
      },
    });
    render(
      <MemoryRouter initialEntries={['/admin/produits']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    const row = await screen.findByRole('link', { name: /Enceinte/ });
    // La première photo (pas la vidéo) sert de vignette ; le nombre de vidéos est signalé.
    expect(row.querySelector('img')).toHaveAttribute('src', '/api/v1/i');
    expect(within(row).getByText('▶ 1')).toBeVisible();
  });
});
