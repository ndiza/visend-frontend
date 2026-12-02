import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

const HOME = {
  plans: [
    { level: 1, price_xof: 9_900 },
    { level: 2, price_xof: 14_900 },
    { level: 3, price_xof: 19_900 },
    { level: 4, price_xof: 24_900 },
  ],
  products: [
    {
      id: 'p1',
      name: 'Montre connectée',
      commission_xof: 7_500,
      required_level: 1,
      image_url: '/api/v1/public/products/p1/image',
    },
    { id: 'p2', name: 'Drone', commission_xof: 15_000, required_level: 3, image_url: null },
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
  it('présente l’offre, les niveaux et quelques produits sans connexion', async () => {
    renderHome({ status: 200, body: HOME });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Vous vendez. Nous gérons votre logistique.' }),
    ).toBeVisible();
    expect(await screen.findByRole('img', { name: 'Montre connectée' })).toBeVisible();
    // La curiosité d'abord : photo et nom, ni niveau ni commission.
    const products = screen.getByRole('region', { name: 'Quelques produits à vendre' });
    expect(products.textContent).not.toMatch(/Rapporte|commission|Niveau/);
    expect(screen.getByRole('img', { name: 'Montre connectée' })).toHaveAttribute(
      'src',
      '/api/v1/public/products/p1/image',
    );
    expect(screen.getByRole('heading', { name: '4 niveaux d’abonnement' })).toBeVisible();
    expect(text()).toMatch(/À partir de 9\s?900 F.* par mois/);
    expect(screen.getByRole('link', { name: 'Voir les tarifs' })).toHaveAttribute(
      'href',
      '/tarifs',
    );
  });

  it('met en avant l’inscription et la connexion', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('img', { name: 'Montre connectée' });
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
    await screen.findByRole('img', { name: 'Montre connectée' });
    expect(text().toLowerCase()).not.toMatch(/en stock|disponible\(s\)|\d+ restant/);
  });

  it('le carrousel ne présente chaque produit qu’une fois aux lecteurs d’écran', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('img', { name: 'Montre connectée' });
    // Les copies qui rendent la boucle continue sont cachées.
    expect(screen.getAllByRole('img', { name: 'Montre connectée' })).toHaveLength(1);
    expect(screen.queryAllByRole('img', { name: 'Drone' })).toHaveLength(0); // pas de photo
    const cards = screen.getAllByRole('link', { name: /Montre connectée|Drone/ });
    expect(cards).toHaveLength(2);
    for (const card of cards) expect(card).toHaveAttribute('href', '/inscription');
  });

  it('les défilements peuvent être mis en pause', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('img', { name: 'Montre connectée' });
    const pause = screen.getByRole('button', { name: 'Mettre en pause : Produits à vendre' });
    expect(pause).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(pause);
    expect(
      screen.getByRole('button', { name: 'Relancer le défilement : Produits à vendre' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'Mettre en pause : Pourquoi Access Digital Groupe' }),
    ).toBeVisible();
  });

  it('le carrousel se pilote aussi avec des flèches', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByRole('img', { name: 'Montre connectée' });
    const carousel = screen.getByRole('region', { name: 'Produits à vendre' });
    expect(carousel).toHaveAttribute('aria-roledescription', 'carrousel');
    // jsdom ne fait pas défiler : on vérifie le sens demandé au navigateur.
    const scrollBy = vi.fn((_options: ScrollToOptions) => undefined);
    Element.prototype.scrollBy = scrollBy as unknown as Element['scrollBy'];
    fireEvent.click(screen.getByRole('button', { name: 'Produit suivant' }));
    fireEvent.click(screen.getByRole('button', { name: 'Produit précédent' }));
    expect(scrollBy.mock.calls.map(([arg]) => Math.sign(arg.left ?? 0))).toEqual([1, -1]);
    delete (Element.prototype as Partial<Element>).scrollBy;
    expect(screen.queryByRole('link', { name: 'Voir comment ça marche' })).not.toBeInTheDocument();
  });
});
