import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { formatSize } from '../../shared/lib/size';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';

const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });
const url = (m: string) => `/api/v1/seller/products/p1/media/${m}/download`;

const PRODUCT = {
  id: 'p1',
  name: 'Montre connectée',
  description: 'Écran couleur.\nAutonomie 7 jours.',
  price_xof: 25_000,
  commission_xof: 5_000,
  stock_available: 12,
  is_available: true,
  media: [
    { id: 'i1', kind: 'image', download_url: url('i1'), size_bytes: 250_000 },
    { id: 'i2', kind: 'image', download_url: url('i2'), size_bytes: 300_000 },
    { id: 'v1', kind: 'video', download_url: url('v1'), size_bytes: 48 * 1024 * 1024 },
  ],
};

function renderProduct(
  reply: unknown = { status: 200, body: PRODUCT },
  access: Record<string, unknown> = {},
) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: me },
    ...sellerSpace({ access }),
    'GET /seller/products/p1': reply as never,
  });
  render(
    <MemoryRouter initialEntries={['/app/catalogue/p1']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('formatSize', () => {
  it('écrit les tailles en ko et Mo', () => {
    expect(formatSize(512)).toBe('1 ko');
    expect(formatSize(250_000)).toBe('244 ko');
    expect(formatSize(1.5 * 1024 * 1024)).toBe('1,5 Mo');
    expect(formatSize(48 * 1024 * 1024)).toBe('48 Mo');
  });
});

describe('SC-13 Fiche produit', () => {
  it('montre prix, commission, stock et description, sans code interne', async () => {
    renderProduct();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Montre connectée' }),
    ).toBeVisible();
    expect(text()).toContain(formatXof(25_000).replace(/\s+/g, ' '));
    expect(text()).toContain(`Votre commission ${formatXof(5_000).replace(/\s+/g, ' ')}`);
    expect(screen.getByText('12 en stock')).toBeVisible();
    expect(screen.getByText(/Autonomie 7 jours/)).toBeVisible();
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('change l’image affichée avec les vignettes', async () => {
    renderProduct();
    const main = await screen.findByRole('img', { name: 'Montre connectée' });
    expect(main).toHaveAttribute('src', url('i1'));

    fireEvent.click(screen.getByRole('button', { name: 'Image 2 sur 2' }));

    expect(screen.getByRole('img', { name: 'Montre connectée' })).toHaveAttribute('src', url('i2'));
    expect(screen.getByRole('button', { name: 'Image 2 sur 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('ne charge la vidéo qu’à la demande et affiche sa taille', async () => {
    renderProduct();
    await screen.findByRole('heading', { name: 'Vidéos' });

    const video = document.querySelector('video');
    expect(video).toHaveAttribute('preload', 'none');
    expect(video).toHaveAttribute('poster', url('i1')); // aperçu sans télécharger la vidéo
    expect(screen.getAllByText(/48 Mo/)).toHaveLength(2); // sous la vidéo et dans la liste
    expect(screen.getByText(/Préférez le Wi-Fi/)).toBeVisible();
  });

  it('propose de télécharger chaque photo et vidéo avec sa taille', async () => {
    renderProduct();
    await screen.findByRole('heading', { name: 'Photos et vidéos à partager' });

    const links = screen.getAllByRole('link', { name: 'Télécharger' });
    expect(links.map((l) => l.getAttribute('href'))).toEqual([url('i1'), url('i2'), url('v1')]);
    expect(links[0]).toHaveAttribute('download');
    expect(screen.getByText('244 ko')).toBeVisible();
    // Numérotation par type : Photo 1, Photo 2, Vidéo 1.
    expect(['Photo 1', 'Photo 2', 'Vidéo 1'].every((t) => screen.getByText(t))).toBe(true);
  });

  it('« Vendre ce produit » ouvre une nouvelle commande', async () => {
    renderProduct();
    fireEvent.click(await screen.findByRole('button', { name: 'Vendre ce produit' }));
    expect(await screen.findByRole('heading', { name: 'Nouvelle commande' })).toBeVisible();
  });

  it('produit en rupture : « Indisponible » et vente bloquée', async () => {
    renderProduct({ status: 200, body: { ...PRODUCT, stock_available: 0, is_available: false } });

    expect(await screen.findByText('Indisponible')).toBeVisible();
    expect(screen.getByText('Ce produit est en rupture de stock.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Vendre ce produit' })).toBeDisabled();
  });

  it('abonnement expiré : vente bloquée avec l’explication', async () => {
    renderProduct(undefined, {
      can_order: false,
      subscription_state: 'expired',
      reason: 'subscription_expired',
    });

    expect(
      await screen.findByText('Abonnement expiré : renouvelez-le pour commander.'),
    ).toBeVisible();
    // DEC-119 : le bouton ouvre « Mon abonnement » au lieu d'être grisé.
    expect(screen.getByRole('button', { name: 'Vendre ce produit' })).toBeEnabled();
  });

  it('produit sans photo ni vidéo', async () => {
    renderProduct({ status: 200, body: { ...PRODUCT, media: [] } });

    expect(await screen.findByText('Pas encore de photo')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Photos et vidéos à partager' })).toBeNull();
  });

  it('produit d’un autre niveau ou retiré : simplement « pas disponible »', async () => {
    renderProduct(apiError(404, 'not_found'));

    expect(await screen.findByText('Ce produit n’est pas disponible.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Retour au catalogue' })).toHaveAttribute(
      'href',
      '/app/catalogue',
    );
  });

  it('propose de réessayer si le chargement échoue', async () => {
    let fail = true;
    renderProduct(() => (fail ? { status: 500, body: {} } : { status: 200, body: PRODUCT }));

    expect(await screen.findByText('Impossible de charger ce produit.')).toBeVisible();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Montre connectée' }),
    ).toBeVisible();
  });
});
