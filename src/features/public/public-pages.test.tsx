import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

// DEC-164 : `products` n'existe plus du tout dans la réponse (L1-F-02).
const HOME = {
  plans: [
    { level: 1, price_xof: 9_900, min_commission_xof: 5_000 },
    { level: 2, price_xof: 14_900, min_commission_xof: 10_000 },
    { level: 3, price_xof: 19_900, min_commission_xof: 15_000 },
    { level: 4, price_xof: 24_900, min_commission_xof: null },
  ],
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
  ['/confidentialite', 'Politique de confidentialité'],
  ['/conditions', 'Conditions générales d’utilisation et de vente'],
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
    // Seuils et avantages des images du fondateur (L1-F-03, DEC-160 : jamais « bénéfice »).
    // DEC-186 : plus de commission minimale promise au Niveau 1, les autres niveaux la gardent.
    expect(text()).not.toMatch(/commission minimale de 5\s?000 F/);
    expect(text()).toMatch(/Des produits prêts à vendre, stockés et livrés par ADG/);
    expect(text()).toMatch(/commission minimale de 15\s?000 F/);
    expect(text()).not.toMatch(/b[ée]n[ée]fice/i);
    expect(screen.getByText('Le plus populaire')).toBeVisible();
    expect(text()).toMatch(/Partenariat et investissement/);
    const starts = screen.getAllByRole('link', { name: 'Choisir ce niveau' });
    expect(starts).toHaveLength(4);
    for (const link of starts) expect(link).toHaveAttribute('href', '/inscription');
  });

  it(
    // Relecture du 08/12 (lot L1-L3) : séparateur de milliers visible (pas « 9900 FCFA »), et
    // montant/unité dans des éléments à part (pour qu'un retour à la ligne à 1280 px ne coupe
    // jamais un nombre ou une unité, DEC-92 débordement « / mois »).
    'les prix des niveaux affichent un séparateur de milliers visible, sans coupure possible',
    async () => {
      renderAt('/tarifs');
      expect(await screen.findByText('Niveau 4')).toBeVisible();

      expect(document.body.textContent).not.toMatch(/\u202f/);
      expect(document.body.textContent).not.toMatch(/9900|14900|19900|24900/);

      // Montant et unité dans des éléments à part (jamais le même nœud de texte), pour qu'un
      // retour à la ligne à 1280 px ne coupe jamais un nombre ou une unité.
      const amount = screen.getByText('9 900');
      const units = screen.getAllByText('F CFA');
      expect(units).not.toContain(amount);
      expect(units.length).toBeGreaterThan(0);
    },
  );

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

  // --- Textes juridiques (docs/legal/), validés par le fondateur ------------------------------
  // Réduites au minimum (choix du fondateur du 26/12/2026) : ni téléphone, ni directeur de la
  // publication, ni nom d'hébergeur ou de prestataire, ni détail technique de sécurité.
  it('les mentions légales identifient l’éditeur (NINEA, RCCM), sans téléphone ni hébergeur', () => {
    renderAt('/mentions-legales');
    expect(text()).toMatch(/012818607/); // NINEA
    expect(text()).toMatch(/SN DKR 2026 C 5130/); // RCCM
    expect(text()).not.toMatch(/Contabo|OVH|MoneyFusion|Brevo/);
    expect(text()).not.toMatch(/77 182 59 97|Directeur de la publication|El Hadji/);
    expect(text()).toMatch(/Dernière mise à jour.*26 décembre 2026/);
    expect(text()).not.toMatch(/\[À COMPLÉTER|\[À DÉCIDER/);
  });

  it('la politique de confidentialité donne les durées, le délai de 30 jours et les pays, sans nommer les prestataires', () => {
    renderAt('/confidentialite');
    expect(text()).toMatch(/3 ans.*après sa fermeture/);
    expect(text()).toMatch(/10 ans/);
    expect(text()).toMatch(/délai de 30 jours/);
    expect(text()).toMatch(/paiement des abonnements : Côte d’Ivoire/);
    expect(text()).not.toMatch(/Contabo|OVH|MoneyFusion|Brevo|DIGIT@L/);
    expect(text()).not.toMatch(/CSRF|stockés de façon chiffrée/);
    expect(text()).not.toMatch(/\[À COMPLÉTER|\[À DÉCIDER/);
  });

  it('les conditions générales disent qui vend au client, qui prend en charge les retours et les frais de paiement', () => {
    renderAt('/conditions');
    expect(text()).toMatch(/C’est vous, le vendeur, qui vendez à votre client/);
    expect(text()).toMatch(/toujours à la charge d’Access Digital Groupe/);
    expect(text()).toMatch(
      /frais prélevés par le prestataire de paiement en ligne sont à votre charge/,
    );
    expect(text()).not.toMatch(/\[À COMPLÉTER|\[À DÉCIDER/);
  });

  it('aucune des pages juridiques ne mentionne « VISEND » ni un code interne', () => {
    for (const path of ['/mentions-legales', '/confidentialite', '/conditions'] as const) {
      renderAt(path);
      expect(text()).not.toMatch(/VISEND/i);
      expect(text()).not.toMatch(/\b(DEC|PD|SC|ADR)-\d+/);
    }
  });

  it('le lien de contact des pages juridiques est cliquable (mailto)', () => {
    renderAt('/mentions-legales');
    expect(
      screen.getAllByRole('link', { name: 'contact@accessdigitalgroupe.com' })[0],
    ).toHaveAttribute('href', 'mailto:contact@accessdigitalgroupe.com');
  });

  it('les conditions générales renvoient vers les mentions légales et la confidentialité', () => {
    renderAt('/conditions');
    expect(screen.getByRole('link', { name: 'mentions légales' })).toHaveAttribute(
      'href',
      '/mentions-legales',
    );
    expect(screen.getByRole('link', { name: 'politique de confidentialité' })).toHaveAttribute(
      'href',
      '/confidentialite',
    );
  });

  // --- L1-F-08 : aucune occurrence de « bénéfice » sur l'ensemble des pages publiques ---------
  it.each([['/'], ['/tarifs'], ['/comment-ca-marche'], ['/a-propos'], ['/contact']] as const)(
    '%s ne mentionne jamais « bénéfice »',
    async (path) => {
      renderAt(path);
      await screen.findByRole('heading', { level: 1 });
      expect(text()).not.toMatch(/b[ée]n[ée]fice/i);
    },
  );

  // --- DEC-173 : la FAQ « frais par commande » n'a plus d'exception sur les refus --------------
  it('la FAQ « frais par commande » ne mentionne plus de refus hors de Dakar', () => {
    renderAt('/tarifs');
    const question = screen.getByRole('button', { name: /Y a-t-il des frais par commande/i });
    fireEvent.click(question);
    expect(text()).not.toMatch(/refus hors de Dakar/i);
    expect(text()).not.toMatch(/voir conditions/i);
  });

  // --- DEC-173 : Access Digital Groupe paie tous les retours, sans frais pour le vendeur -------
  it('la FAQ répond clairement qui paie le retour en cas de refus', () => {
    renderAt('/tarifs');
    const question = screen.getByRole('button', {
      name: /Qui paie le retour si le client refuse/i,
    });
    fireEvent.click(question);
    expect(text()).toMatch(/Access Digital Groupe, sans frais pour vous/i);
  });

  // --- DEC-168 : FAQ « Puis-je changer de niveau ? », montée au prorata, descente à l'échéance -
  it('la FAQ « Puis-je changer de niveau ? » décrit le prorata d’une montée et l’échéance d’une descente', () => {
    renderAt('/tarifs');
    const question = screen.getByRole('button', { name: /Puis-je changer de niveau/i });
    fireEvent.click(question);
    expect(text()).toMatch(/monter prend effet tout de suite.*différence/i);
    expect(text()).toMatch(/descendre démarre à la fin de votre période déjà payée/i);
    expect(text()).not.toMatch(/jours restants.*ne sont pas remboursés/i);
  });
});
