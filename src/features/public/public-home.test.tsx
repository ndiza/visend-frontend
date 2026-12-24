import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

// DEC-164 : la page publique n'affiche plus aucun produit. L'API ne renvoie plus `products`
// du tout (pas une liste vide) : la fixture ne le porte donc plus.
const HOME = {
  plans: [
    { level: 1, price_xof: 9_900, min_commission_xof: 5_000 },
    { level: 2, price_xof: 14_900, min_commission_xof: 10_000 },
    { level: 3, price_xof: 19_900, min_commission_xof: 15_000 },
    { level: 4, price_xof: 24_900, min_commission_xof: null },
  ],
};

function renderHome(reply: { status: number; body?: unknown }) {
  const calls = mockApi({ 'GET /public/home': reply });
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Page publique', () => {
  it('présente l’offre et les niveaux sans connexion, sans la moindre section produits', async () => {
    renderHome({ status: 200, body: HOME });
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Vous vendez. Nous gérons votre logistique.',
      }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: '4 niveaux d’abonnement' })).toBeVisible();
    expect(text()).toMatch(/À partir de 9\s?900 F.* par mois/);
    expect(screen.getByRole('link', { name: 'Voir les tarifs' })).toHaveAttribute(
      'href',
      '/tarifs',
    );
  });

  it('montre le prix d’entrée près du bouton principal', async () => {
    renderHome({ status: 200, body: HOME });
    const link = await screen.findByRole('link', { name: 'Comparer les abonnements' });
    expect(link).toHaveAttribute('href', '/tarifs');
    expect(link.parentElement?.textContent?.replace(/\s+/g, ' ')).toMatch(
      /Abonnement à partir de 9\s?900 F.* par mois/,
    );
  });

  // --- L1-F-01 : aucune section « produits », même rendue, aucun carrousel, aucun bloc vide --
  it("L1-F-01 : n'affiche aucune section produits, aucun carrousel, aucun bloc vide", async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('heading', {
      level: 1,
      name: 'Vous vendez. Nous gérons votre logistique.',
    });

    expect(screen.queryByText('Aperçu du catalogue')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Quelques produits à vendre' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Produits à vendre' })).toBeNull();
    // Portée au contenu principal : le logo du header et celui du pied de page (hors `<main>`)
    // ne sont pas des photos de produit.
    expect(within(screen.getByRole('main')).queryByRole('img')).toBeNull();
  });

  it('met en avant l’inscription et la connexion', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('heading', {
      level: 1,
      name: 'Vous vendez. Nous gérons votre logistique.',
    });
    const signups = screen.getAllByRole('link', { name: /S’inscrire|Créer mon compte vendeur/ });
    expect(signups.length).toBeGreaterThanOrEqual(3);
    for (const link of signups) expect(link).toHaveAttribute('href', '/inscription');
    const logins = screen.getAllByRole('link', { name: 'Se connecter' });
    expect(logins.length).toBeGreaterThanOrEqual(1);
    for (const link of logins) expect(link).toHaveAttribute('href', '/connexion');
  });

  it('reste lisible si l’API ne répond pas', async () => {
    renderHome({ status: 500 });
    expect(await screen.findByText(/ne sont pas disponibles pour le moment/)).toBeVisible();
    expect(
      within(screen.getByRole('main')).getByRole('heading', { name: 'Questions fréquentes' }),
    ).toBeVisible();
  });

  it('n’affiche jamais de stock', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('heading', {
      level: 1,
      name: 'Vous vendez. Nous gérons votre logistique.',
    });
    expect(text().toLowerCase()).not.toMatch(/en stock|disponible\(s\)|\d+ restant/);
  });

  // --- Relecture E : « 0 F » toujours accompagné de « hors abonnement mensuel » (DEC-139/DEC-160),
  // sans exception sur les refus depuis DEC-173 (Access Digital Groupe paie tous les retours).
  it('chaque « 0 F de frais par commande » affiché porte, juste à côté, la mention « hors abonnement mensuel », sans mention de refus', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('heading', {
      level: 1,
      name: 'Vous vendez. Nous gérons votre logistique.',
    });
    const titles = screen.getAllByText('0 F de frais par commande');
    expect(titles.length).toBeGreaterThan(0);
    for (const title of titles) {
      const container = title.closest('div') ?? title.parentElement;
      expect(container?.textContent ?? '').toMatch(/hors abonnement mensuel/);
      expect(container?.textContent ?? '').not.toMatch(/refus hors de Dakar/);
    }
  });
});
