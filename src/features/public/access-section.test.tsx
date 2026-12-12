import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AccessPillars, FactsBand } from './AccessSection';

/** DEC-117 : identité « Access Digital », sans chiffre inventé. */
describe('Section Access Digital', () => {
  it('présente les trois accès', () => {
    render(<AccessPillars />);
    expect(screen.getByRole('heading', { name: /Votre accès au commerce digital/ })).toBeVisible();
    for (const title of ['Accès aux produits', 'Accès à vos clients', 'Accès à vos gains']) {
      expect(screen.getByRole('heading', { name: title })).toBeVisible();
    }
  });

  it('affiche les faits confirmés et le nombre de niveaux venu de l’API', () => {
    render(<FactsBand levels={4} />);
    expect(screen.getByText('de frais par commande').previousSibling).toHaveTextContent(
      /^0\sF\sCFA$/,
    );
    expect(screen.getByText('niveaux d’abonnement').previousSibling).toHaveTextContent('4');
    expect(screen.getByText(/de rappel avant l’échéance/).previousSibling).toHaveTextContent(
      '5 jours',
    );
  });

  // --- L1-F-04 (DEC-160) : « 24 h » toujours suivi de « ouvrées » et « après l'encaissement »
  it('n’affiche jamais « 24 h » seul : la promesse mentionne l’encaissement', () => {
    render(<FactsBand levels={4} />);
    expect(screen.queryByText('délai moyen de traitement de vos commandes')).toBeNull();
    expect(
      screen.getByText(/Commission versée sous 24 h ouvrées après l’encaissement/),
    ).toBeVisible();
  });

  // --- L1-F-05 : mention des frais hors abonnement, sans clic, à côté de « 0 F CFA »
  it('affiche la mention « hors abonnement mensuel » juste à côté de « 0 F CFA »', () => {
    render(<FactsBand levels={4} />);
    const fee = screen.getByText('de frais par commande').closest('div');
    expect(fee).not.toBeNull();
    expect(fee).toHaveTextContent(/hors abonnement mensuel/);
    expect(fee).toHaveTextContent(/refus hors de Dakar/);
    const link = screen.getByRole('link', { name: /voir conditions/i });
    expect(link).toBeVisible();
    // Relecture du 08/12 (aller-retour 2, important 4) : la page « Comment ça marche » porte
    // réellement les cas particuliers (refus hors de Dakar), pas « Tarifs ».
    expect(link.getAttribute('href')).toBe('/comment-ca-marche#cases');
  });

  it('n’affiche pas de nombre de niveaux tant que l’API ne l’a pas donné', () => {
    render(<FactsBand levels={null} />);
    expect(screen.queryByText('niveaux d’abonnement')).toBeNull();
  });
});
