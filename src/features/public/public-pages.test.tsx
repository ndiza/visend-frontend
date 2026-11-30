import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

const HOME = {
  plans: [
    { level: 1, price_xof: 9_900, min_commission_xof: 5_000 },
    { level: 2, price_xof: 14_900, min_commission_xof: 10_000 },
    { level: 3, price_xof: 19_900, min_commission_xof: 15_000 },
    { level: 4, price_xof: 24_900, min_commission_xof: null },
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
  ['/comment-ca-marche', 'Comment ça marche ?'],
  ['/tarifs', 'Un abonnement simple, des avantages concrets.'],
  [
    '/a-propos',
    'Aucun rêve ne devrait être abandonné faute de moyens, de formation ou d’accompagnement.',
  ],
  ['/contact', 'Une question ? Écrivez-nous.'],
  ['/mentions-legales', 'Mentions légales'],
  ['/confidentialite', 'Confidentialité'],
] as const;

describe('Pages publiques', () => {
  it.each(PAGES)('%s s’affiche sans connexion', async (path, title) => {
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible();
    // Aucun code interne à l'écran.
    expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
  });

  it('le menu et le pied de page mènent à toutes les pages', () => {
    renderAt('/a-propos');
    const footer = screen.getByRole('contentinfo');
    for (const [name, href] of [
      ['Comment ça marche ?', '/comment-ca-marche'],
      ['Nos abonnements', '/tarifs'],
      ['Tarifs de livraison', '/tarifs#livraison'],
      ['À propos d’ADG', '/a-propos'],
      ['Contact', '/contact'],
      ['Mentions légales', '/mentions-legales'],
      ['Confidentialité', '/confidentialite'],
      ['Conditions d’utilisation', '/conditions'],
    ] as const) {
      expect(within(footer).getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it('le pied de page mène au compte TikTok du groupe', () => {
    renderAt('/');
    const footer = screen.getByRole('contentinfo');
    const tiktok = within(footer).getByRole('link', { name: 'TikTok' });
    expect(tiktok).toHaveAttribute('href', 'https://vt.tiktok.com/ZSsmhspd7/');
    expect(tiktok).toHaveAttribute('target', '_blank');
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
    expect(text()).toMatch(/9\s?900 F.*\/ mois/);
    expect(text()).toMatch(/24\s?900 F/);
    // Seuils et avantages des images du fondateur.
    expect(text()).toMatch(/commission minimale de 5\s?000 F.* par vente/);
    expect(text()).toMatch(/bénéfice minimal de 15\s?000 F/);
    expect(screen.getByText('Le plus populaire')).toBeVisible();
    expect(text()).toMatch(/Partenariat et investissement/);
    const starts = screen.getAllByRole('link', { name: 'Choisir ce niveau' });
    expect(starts).toHaveLength(4);
    for (const link of starts) expect(link).toHaveAttribute('href', '/inscription');
  });

  it('les tarifs de livraison montrent les 5 zones de Dakar et le forfait hors de Dakar', () => {
    renderAt('/tarifs');
    const zones = screen.getByRole('region', { name: 'Nos tarifs de livraison' });
    for (const zone of ['Zone 1', 'Zone 2', 'Zone 3', 'Zone 4', 'Zone 5']) {
      expect(within(zones).getByText(zone)).toBeVisible();
    }
    const t = (zones.textContent ?? '').replace(/\s+/g, ' ');
    expect(t).toMatch(/Zone 1 ?1\s?500 F/);
    expect(t).toMatch(/Zone 5 ?2\s?500 F/);
    expect(t).toMatch(/Plateau/);
    expect(t).toMatch(/Hors de Dakar.*forfait de 2\s?500 F/);
    expect(t).toMatch(/Votre commission n’est pas touchée/);
  });

  it('« Comment ça marche ? » présente les deux parcours en 3 étapes', () => {
    renderAt('/comment-ca-marche');
    for (const title of ['Je vends sans stock', 'J’ai déjà mon stock']) {
      expect(screen.getByRole('heading', { name: title })).toBeVisible();
    }
    expect(screen.getByRole('heading', { name: 'Déposez votre stock' })).toBeVisible();
    expect(screen.getByText('Dès le Niveau 3')).toBeVisible();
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
