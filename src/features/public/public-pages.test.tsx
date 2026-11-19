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
  products: [],
};

function renderAt(
  path: string,
  reply: { status: number; body?: unknown } = { status: 200, body: HOME },
) {
  const calls = mockApi({ 'GET /public/home': reply });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
});

const PAGES = [
  ['/comment-ca-marche', 'De la publication à la commission.'],
  ['/tarifs', 'Un abonnement simple, aucun frais par commande.'],
  ['/a-propos', 'Permettre à chacun de vendre, sans stock.'],
  ['/contact', 'Une question ? Écrivez-nous.'],
  ['/mentions-legales', 'Mentions légales'],
  ['/confidentialite', 'Confidentialité'],
] as const;

describe('Pages publiques', () => {
  it.each(PAGES)('%s s’affiche sans connexion', async (path, title) => {
    const calls = renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible();
    expect(calls.map((c) => c.key)).not.toContain('GET /auth/me');
    // Aucun code interne à l'écran.
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('le menu et le pied de page mènent à toutes les pages', () => {
    renderAt('/a-propos');
    const footer = screen.getByRole('contentinfo');
    for (const [name, href] of [
      ['Comment ça marche', '/comment-ca-marche'],
      ['Tarifs', '/tarifs'],
      ['À propos', '/a-propos'],
      ['Contact', '/contact'],
      ['Mentions légales', '/mentions-legales'],
      ['Confidentialité', '/confidentialite'],
      ['Conditions d’utilisation', '/conditions'],
    ] as const) {
      expect(within(footer).getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it('le menu du téléphone s’ouvre, se ferme avec Échap et change de page', () => {
    renderAt('/');
    const button = screen.getByRole('button', { name: 'Ouvrir le menu' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    const menu = screen.getByRole('navigation', { name: 'Menu' });
    expect(within(menu).getByRole('link', { name: 'Tarifs' })).toHaveAttribute('href', '/tarifs');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Menu' })).getByRole('link', {
        name: 'Contact',
      }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Une question ? Écrivez-nous.' }),
    ).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument();
  });

  it('les tarifs viennent de l’API, avec un bouton d’inscription par niveau', async () => {
    renderAt('/tarifs');
    expect(await screen.findByText('Niveau 4')).toBeVisible();
    expect(text()).toMatch(/9\s?900 F.*par mois/);
    expect(text()).toMatch(/24\s?900 F/);
    const starts = screen.getAllByRole('link', { name: 'Commencer' });
    expect(starts).toHaveLength(4);
    for (const link of starts) expect(link).toHaveAttribute('href', '/inscription');
  });

  it('les tarifs restent lisibles si l’API ne répond pas', async () => {
    renderAt('/tarifs', { status: 500 });
    expect(await screen.findByText(/ne sont pas disponibles pour le moment/)).toBeVisible();
    expect(screen.getByText('Questions sur l’abonnement')).toBeVisible();
  });

  it('les pages légales annoncent que le texte officiel arrive', () => {
    renderAt('/confidentialite');
    expect(screen.getByRole('note')).toHaveTextContent(/en cours de rédaction par notre juriste/);
    expect(screen.getByRole('link', { name: 'conditions d’utilisation' })).toHaveAttribute(
      'href',
      '/conditions',
    );
  });
});
