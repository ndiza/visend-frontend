import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { messageFor } from '../../../shared/ui/notify';
import { mockApi } from '../../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const img = (id: string, order: number) => ({
  id,
  kind: 'image',
  url: `/api/v1/admin/products/p1/media/${id}`,
  size_bytes: 25_000,
  sort_order: order,
});
const PRODUCT = {
  id: 'p1',
  name: 'Montre connectée',
  description: 'Écran couleur.',
  price_xof: 25_000,
  commission_xof: 5_000,
  purchase_price_xof: 14_000,
  category: null,
  stock_available: 12,
  status: 'published',
  created_at: '2026-11-17T10:00:00Z',
  updated_at: '2026-11-17T10:00:00Z',
  media: [img('m1', 0), img('m2', 1)],
  visible_from_level: 1,
};

function renderProduct(extra: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    'GET /admin/categories': { status: 200, body: [] },
    'GET /admin/products/p1': { status: 200, body: PRODUCT },
    'GET /admin/products/p1/stock-movements': { status: 200, body: [] },
    'GET /admin/products/p1/journal': { status: 200, body: [] },
    ...(extra as Record<string, never>),
  });
  render(
    <MemoryRouter initialEntries={['/admin/produits/p1']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Notifications « c’est enregistré »', () => {
  it('traduit chaque action en message clair', () => {
    expect(messageFor('POST', '/admin/products')).toMatch(/^Produit créé/);
    expect(messageFor('PATCH', '/admin/products/p1')).toBe('Produit enregistré.');
    expect(messageFor('POST', '/admin/products/p1/media')).toBe('Photo ou vidéo ajoutée.');
    expect(messageFor('POST', '/admin/sellers/s1/approve')).toBe('Vendeur mis à jour.');
    expect(messageFor('POST', '/seller/orders')).toBe('Commande envoyée à Access Digital Groupe.');
    expect(messageFor('POST', '/auth/login')).toBeNull(); // l'écran change déjà
    expect(messageFor('PUT', '/autre/chose')).toBe('Action enregistrée.');
  });

  it('enregistrer un produit affiche une notification', async () => {
    renderProduct({ 'PATCH /admin/products/p1': { status: 200, body: PRODUCT } });
    await screen.findByDisplayValue('Montre connectée'); // fiche chargée
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Produit enregistré.')).toBeVisible();
  });
});

describe('Photos du produit (admin)', () => {
  it('montre les photos en grand avec la photo principale', async () => {
    renderProduct();
    expect(await screen.findByRole('img', { name: 'Photo 1 de Montre connectée' })).toBeVisible();
    expect(screen.getByText('Photo principale')).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Mettre en principale' })).toHaveLength(1);
  });

  it('« Mettre en principale » place la photo en premier', async () => {
    const calls = renderProduct({
      'PATCH /admin/products/p1/media/m2': {
        status: 200,
        body: { ...PRODUCT, media: [img('m2', 0), img('m1', 1)] },
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Mettre en principale' }));
    await vi.waitFor(() =>
      expect(calls.map((c) => c.key)).toContain('PATCH /admin/products/p1/media/m2'),
    );
    const patch = calls.find((c) => c.key === 'PATCH /admin/products/p1/media/m2');
    expect(JSON.parse(patch?.init.body as string)).toEqual({ position: 0 });
    expect(await screen.findByText(/Photo principale changée/)).toBeVisible();
    // Relecture J (DEC-164, L1) : l'accueil public n'affiche plus aucun produit ; ce texte
    // ne doit donc plus prétendre qu'une photo s'affiche « sur la page publique ».
    expect(screen.queryByText(/page publique/i)).toBeNull();
  });

  it('J : le texte d’aide des photos ne mentionne plus la page publique (DEC-164, L1)', async () => {
    renderProduct();
    await screen.findByRole('img', { name: 'Photo 1 de Montre connectée' });
    expect(screen.queryByText(/page publique/i)).toBeNull();
  });

  it('« Remplacer » envoie la nouvelle photo, la met à la place de l’ancienne, puis retire l’ancienne', async () => {
    const calls = renderProduct({
      'POST /admin/products/p1/media': {
        status: 201,
        body: { ...PRODUCT, media: [img('m1', 0), img('m2', 1), img('m3', 2)] },
      },
      'PATCH /admin/products/p1/media/m3': {
        status: 200,
        body: { ...PRODUCT, media: [img('m3', 0), img('m1', 1), img('m2', 2)] },
      },
      'DELETE /admin/products/p1/media/m1': {
        status: 200,
        body: { ...PRODUCT, media: [img('m3', 0), img('m2', 1)] },
      },
    });
    const input = await screen.findByLabelText('Remplacer la photo 1');
    const file = new File(['x'], 'nouvelle.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    await vi.waitFor(() =>
      expect(calls.map((c) => c.key).filter((k) => k.includes('/media'))).toEqual([
        'POST /admin/products/p1/media',
        'PATCH /admin/products/p1/media/m3',
        'DELETE /admin/products/p1/media/m1',
      ]),
    );
    expect(await screen.findByText('Photo remplacée.')).toBeVisible();
    const gallery = screen.getByRole('img', { name: 'Photo 1 de Montre connectée' });
    expect(
      within(gallery.parentElement as HTMLElement).getByText('Photo principale'),
    ).toBeVisible();
  });
});
