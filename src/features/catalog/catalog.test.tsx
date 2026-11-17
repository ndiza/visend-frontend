import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });

const product = (id: string, name: string, overrides: Record<string, unknown> = {}) => ({
  id,
  name,
  description: '',
  price_xof: 15_000,
  commission_xof: 3_000,
  stock_available: 12,
  is_available: true,
  media: [
    {
      id: `m-${id}`,
      kind: 'image',
      download_url: `/api/v1/seller/products/${id}/media/m-${id}/download`,
    },
  ],
  ...overrides,
});

const page = (results: unknown[], next: string | null = null) => ({
  status: 200,
  body: { count: results.length + (next ? 1 : 0), next, previous: null, results },
});

const WATCH = product('p1', 'Montre connectée');
const BAG = product('p2', 'Sac en cuir', { stock_available: 0, is_available: false, media: [] });

function renderCatalog(routes: Record<string, unknown> = {}, access: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: me },
    ...sellerSpace({ access }),
    'GET /seller/products': page([WATCH, BAG]),
    ...(routes as Record<string, never>),
  });
  render(
    <MemoryRouter initialEntries={['/app/catalogue']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');
const normalized = (amount: number) => formatXof(amount).replace(/\s+/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('SC-12 Catalogue', () => {
  it('montre prix, commission et stock exact de chaque produit, sans code interne', async () => {
    renderCatalog();
    const card = (await screen.findByRole('heading', { name: 'Montre connectée' })).closest(
      'article',
    );

    expect(card).not.toBeNull();
    const inCard = within(card as HTMLElement);
    expect(inCard.getByText('12 en stock')).toBeVisible();
    expect(card?.textContent?.replace(/\s+/g, ' ')).toContain(normalized(15_000));
    expect(card?.textContent?.replace(/\s+/g, ' ')).toContain(`Commission ${normalized(3_000)}`);
    expect(card?.querySelector('img')).toHaveAttribute('src', WATCH.media[0]?.download_url);
    expect(screen.getByText('Niveau 2 · 2 produits')).toBeVisible();
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('marque un produit en rupture « Indisponible » et bloque sa vente', async () => {
    renderCatalog();
    await screen.findByText('Sac en cuir');

    expect(screen.getByText('Indisponible')).toBeVisible();
    expect(screen.getByText('Rupture de stock')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Vendre ce produit : Sac en cuir' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Vendre ce produit : Montre connectée' }),
    ).toBeEnabled();
  });

  it('« Vendre ce produit » ouvre une nouvelle commande avec ce produit', async () => {
    renderCatalog();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Vendre ce produit : Montre connectée' }),
    );

    expect(await screen.findByRole('heading', { name: 'Nouvelle commande' })).toBeVisible();
  });

  it('ouvre la fiche produit au toucher de la carte', async () => {
    renderCatalog({ 'GET /seller/products/p1': { status: 200, body: WATCH } });
    fireEvent.click(await screen.findByRole('heading', { name: 'Montre connectée' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Montre connectée' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Retour au catalogue' })).toBeVisible();
  });

  it('recherche après la frappe, puis propose de tout afficher sans résultat', async () => {
    const calls = renderCatalog({ 'GET /seller/products?search=zzz': page([]) });
    await screen.findByText('Montre connectée');

    fireEvent.change(screen.getByLabelText('Rechercher un produit'), { target: { value: 'zzz' } });

    expect(await screen.findByText('Aucun produit ne correspond à « zzz ».')).toBeVisible();
    expect(calls.some((c) => c.key === 'GET /seller/products?search=zzz')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Tout afficher' }));
    expect(await screen.findByText('Montre connectée')).toBeVisible();
  });

  it('filtre les produits en stock', async () => {
    const calls = renderCatalog({ 'GET /seller/products?available=true': page([WATCH]) });
    await screen.findByText('Sac en cuir');
    const chip = screen.getByRole('button', { name: 'En stock' });

    fireEvent.click(chip);

    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('Niveau 2 · 1 produit')).toBeVisible();
    expect(screen.queryByText('Sac en cuir')).toBeNull();
    expect(calls.some((c) => c.key === 'GET /seller/products?available=true')).toBe(true);
  });

  it('charge la page suivante avec « Voir plus de produits »', async () => {
    renderCatalog({
      'GET /seller/products': page([WATCH], 'http://x/api/v1/seller/products?page=2'),
      'GET /seller/products?page=2': page([BAG]),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Voir plus de produits' }));

    expect(await screen.findByText('Sac en cuir')).toBeVisible();
    expect(screen.getByText('Montre connectée')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Voir plus de produits' })).toBeNull();
  });

  it('indique un catalogue vide', async () => {
    renderCatalog({ 'GET /seller/products': page([]) });
    expect(await screen.findByText('Aucun produit pour le moment. Revenez bientôt.')).toBeVisible();
  });

  it('propose de réessayer si le catalogue ne se charge pas', async () => {
    let fail = true;
    renderCatalog({
      'GET /seller/products': () => (fail ? { status: 500, body: {} } : page([WATCH])),
    });

    expect(await screen.findByText('Impossible de charger le catalogue.')).toBeVisible();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Montre connectée')).toBeVisible();
  });
});

describe('Quand le vendeur ne peut pas commander', () => {
  it('abonnement expiré : catalogue visible, ventes bloquées, « Renouveler »', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderCatalog(
      {},
      { subscription_state: 'expired', can_order: false, reason: 'subscription_expired' },
    );

    expect(await screen.findByText('Abonnement expiré : commandes bloquées')).toBeVisible();
    await screen.findByText('Montre connectée');
    for (const button of screen.getAllByRole('button', { name: /^Vendre ce produit/ })) {
      expect(button).toBeDisabled();
    }
    expect(screen.getByRole('link', { name: 'Renouveler' })).toBeVisible();
  });

  it('compte en cours de vérification : ventes bloquées', async () => {
    renderCatalog({}, { can_order: false, reason: 'account_pending_review' });

    expect(await screen.findByText('Compte en cours de vérification')).toBeVisible();
    await screen.findByText('Montre connectée');
    expect(
      screen.getByRole('button', { name: 'Vendre ce produit : Montre connectée' }),
    ).toBeDisabled();
  });

  it('sans abonnement : pas de catalogue, invitation à choisir un niveau', async () => {
    const calls = renderCatalog(
      {},
      { level: null, subscription_state: 'none', can_order: false, can_upgrade: false },
    );

    expect(await screen.findByText('Aucun abonnement actif')).toBeVisible();
    expect(calls.some((c) => c.key.startsWith('GET /seller/products'))).toBe(false);
  });
});

describe('Incitation à monter de niveau', () => {
  it('s’affiche quand un niveau supérieur existe, sans montrer de produit', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderCatalog();

    expect(
      await screen.findByText('Passez au niveau supérieur pour débloquer plus de produits'),
    ).toBeVisible();
    const href = screen.getByRole('link', { name: 'Monter de niveau' }).getAttribute('href') ?? '';
    expect(new URL(href).searchParams.get('text')).toBe(
      'Bonjour, je suis Awa Diop (77\u00a0000\u00a000\u00a001), je souhaite passer au Niveau 3 sur VISEND.',
    );
  });

  it('disparaît au niveau le plus haut', async () => {
    renderCatalog({}, { level: 4, can_upgrade: false });
    await screen.findByText('Montre connectée');

    expect(screen.queryByText(/Passez au niveau supérieur/)).toBeNull();
  });
});
