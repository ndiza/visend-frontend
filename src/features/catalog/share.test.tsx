import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';
import { shareProduct, shareText } from './share';

const PRODUCT = {
  id: 'p1',
  name: 'Montre connectée',
  description: 'Écran couleur, autonomie 5 jours.',
  price_xof: 25_000,
  commission_xof: 5_000,
  stock_available: 9,
  is_available: true,
  media: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Partager un produit', () => {
  it('le texte contient nom, prix et description, jamais la commission ni le stock', () => {
    const text = shareText(PRODUCT);
    expect(text).toContain('Montre connectée');
    expect(text).toMatch(/Prix : 25\s?000\sF/);
    expect(text).toContain('Écran couleur');
    expect(text).not.toMatch(/(?<!\d)5\s?000/); // la commission (5 000) n’apparaît pas
    expect(text).not.toMatch(/stock|commission/i);
  });

  it('ajoute le lien vers le WhatsApp du vendeur pour commander', () => {
    const text = shareText(PRODUCT, '+221770000001');
    const link = text.split('\n').at(-1) ?? '';
    expect(link).toMatch(/^Pour commander, écrivez-moi : https:\/\/wa\.me\/221770000001\?text=/);
    expect(decodeURIComponent(link)).toContain('je veux commander : Montre connectée');
  });

  it('sans partage natif, ouvre WhatsApp avec le texte', async () => {
    vi.stubGlobal('navigator', { ...navigator, share: undefined });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    expect(await shareProduct(PRODUCT)).toBe('text');
    expect(open.mock.calls[0]?.[0]).toMatch(/^https:\/\/wa\.me\/\?text=Montre%20connect/);
  });

  it('avec le partage du téléphone, l’utilise', async () => {
    const share = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, share, canShare: () => false });
    expect(await shareProduct(PRODUCT)).toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: shareText(PRODUCT), title: 'Montre connectée' });
  });
});

describe('Accueil vendeur : recherche et « À faire »', () => {
  const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });

  function renderHome(access: Record<string, unknown> = {}) {
    mockApi({
      'GET /auth/me': { status: 200, body: me },
      ...sellerSpace({ access }),
      'GET /seller/products?search=montre': {
        status: 200,
        body: { count: 1, next: null, previous: null, results: [PRODUCT] },
      },
    });
    render(
      <MemoryRouter initialEntries={['/app']}>
        <AppRoutes />
      </MemoryRouter>,
    );
  }

  it('la recherche ouvre le catalogue avec les résultats', async () => {
    renderHome();
    const form = await screen.findByRole('search');
    fireEvent.change(within(form).getByRole('searchbox'), { target: { value: 'montre' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Rechercher' }));
    expect(await screen.findByRole('heading', { name: 'Catalogue' })).toBeVisible();
    expect(await screen.findByText('Montre connectée')).toBeVisible();
  });

  it('regroupe les actions attendues sous « À faire »', async () => {
    renderHome({ subscription_state: 'grace', grace_until: '2026-11-22T00:00:00Z' });
    const todo = await screen.findByRole('region', { name: 'À faire' });
    expect(within(todo).getByText(/abonnement est arrivé à échéance/)).toBeVisible();
  });

  it('pas de « À faire » quand rien n’attend le vendeur', async () => {
    renderHome();
    await screen.findByRole('search');
    expect(screen.queryByRole('region', { name: 'À faire' })).toBeNull();
  });
});
