import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const empty = { status: 200, body: { count: 0, next: null, results: [] } };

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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Filtres admin', () => {
  it('Produits : filtre par catégorie, et « Autres » pour les produits sans catégorie', async () => {
    const calls = renderAt('/admin/produits', {
      'GET /admin/products?page_size=100': empty,
      'GET /admin/products?category=c1&page_size=100': empty,
      'GET /admin/products?category=none&page_size=100': empty,
      'GET /admin/categories': {
        status: 200,
        body: [{ id: 'c1', name: 'High-Tech', position: 0, product_count: 2 }],
      },
    });
    const select = await screen.findByLabelText('Catégorie');
    await screen.findByRole('option', { name: 'High-Tech' });

    fireEvent.change(select, { target: { value: 'c1' } });
    await vi.waitFor(() =>
      expect(calls.map((c) => c.key)).toContain('GET /admin/products?category=c1&page_size=100'),
    );
    fireEvent.change(select, { target: { value: 'none' } });
    await vi.waitFor(() =>
      expect(calls.map((c) => c.key)).toContain('GET /admin/products?category=none&page_size=100'),
    );
  });

  it('Stock par catégorie : rayon, nom et stock bas seulement', async () => {
    const product = (id: string, name: string, low: boolean) => ({
      id,
      name,
      status: 'published',
      stock_available: low ? 1 : 30,
      low_stock: low,
      visible_from_level: 1,
      image_url: null,
    });
    renderAt('/admin/stock-categories', {
      'GET /admin/catalog/overview': {
        status: 200,
        body: [
          {
            category: { id: 'c1', name: 'High-Tech' },
            published_count: 2,
            total_count: 2,
            stock_total: 31,
            products: [product('p1', 'Montre', true), product('p2', 'Écouteurs', false)],
          },
          {
            category: null,
            published_count: 1,
            total_count: 1,
            stock_total: 30,
            products: [product('p3', 'Lampe', false)],
          },
        ],
      },
    });
    await screen.findByText('Lampe');

    fireEvent.click(screen.getByRole('button', { name: 'Stock bas seulement' }));
    expect(screen.getByText('Montre')).toBeVisible();
    expect(screen.queryByText('Écouteurs')).toBeNull();
    expect(screen.queryByText('Lampe')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Stock bas seulement' }));
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: 'autres' } });
    expect(screen.getByText('Lampe')).toBeVisible();
    expect(screen.queryByText('Montre')).toBeNull();

    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Rechercher un produit'), { target: { value: 'écou' } });
    expect(screen.getByText('Écouteurs')).toBeVisible();
    expect(screen.queryByText('Montre')).toBeNull();
  });

  it('Messages : recherche d’un vendeur et non lus seulement', async () => {
    const row = (id: string, name: string, phone: string, unread: number) => ({
      seller_id: id,
      seller_name: name,
      seller_phone: phone,
      last_text: 'Bonjour',
      last_sender: 'seller',
      last_at: '2026-12-02T10:00:00Z',
      unread,
    });
    renderAt('/admin/messages', {
      'GET /admin/conversations': {
        status: 200,
        body: [
          row('s1', 'Awa Diop', '+221770000001', 2),
          row('s2', 'Moussa Fall', '+221780000002', 0),
        ],
      },
    });
    await screen.findByText('Moussa Fall');

    fireEvent.change(screen.getByLabelText('Rechercher un vendeur'), {
      target: { value: '78 000' },
    });
    expect(screen.getByText('Moussa Fall')).toBeVisible();
    expect(screen.queryByText('Awa Diop')).toBeNull();

    fireEvent.change(screen.getByLabelText('Rechercher un vendeur'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Non lus seulement' }));
    expect(screen.getByText('Awa Diop')).toBeVisible();
    expect(screen.queryByText('Moussa Fall')).toBeNull();
  });
});
