import { render, screen } from '@testing-library/react';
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
    const calls = renderHome({ status: 200, body: HOME });
    expect(
      screen.getByRole('heading', { name: 'Vendez sans stock, on s’occupe de tout.' }),
    ).toBeVisible();
    expect(await screen.findByText('Montre connectée')).toBeVisible();
    expect(text()).toMatch(/Rapporte 7\s?500 F.* par vente, dès le Niveau 1/);
    expect(text()).toMatch(/De 7\s?500 F.* à 15\s?000 F.* de commission par vente/);
    expect(screen.getByRole('img', { name: 'Montre connectée' })).toHaveAttribute(
      'src',
      '/api/v1/public/products/p1/image',
    );
    expect(text()).toContain('Niveau 4');
    expect(text()).toMatch(/24\s?900 F/);
    expect(calls.map((c) => c.key)).not.toContain('GET /auth/me');
  });

  it('met en avant l’inscription et la connexion', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByText('Montre connectée');
    const signups = screen.getAllByRole('link', { name: /S’inscrire|Devenir vendeur/ });
    expect(signups.length).toBeGreaterThanOrEqual(3);
    for (const link of signups) expect(link).toHaveAttribute('href', '/inscription');
    const logins = screen.getAllByRole('link', { name: 'Se connecter' });
    expect(logins.length).toBeGreaterThanOrEqual(1);
    for (const link of logins) expect(link).toHaveAttribute('href', '/connexion');
  });

  it('reste lisible si l’API ne répond pas', async () => {
    renderHome({ status: 500 });
    expect(await screen.findByText(/ne sont pas disponibles pour le moment/)).toBeVisible();
    expect(screen.getByText('Questions fréquentes')).toBeVisible();
  });

  it('n’affiche jamais de stock', async () => {
    renderHome({ status: 200, body: HOME });
    await screen.findByText('Montre connectée');
    expect(text().toLowerCase()).not.toMatch(/en stock|disponible\(s\)|\d+ restant/);
  });
});
