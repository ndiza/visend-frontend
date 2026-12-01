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
    expect(
      screen.getByText('délai moyen de traitement de vos commandes').previousSibling,
    ).toHaveTextContent('24 h');
    expect(screen.getByText(/de rappel avant l’échéance/).previousSibling).toHaveTextContent(
      '5 jours',
    );
  });

  it('n’affiche pas de nombre de niveaux tant que l’API ne l’a pas donné', () => {
    render(<FactsBand levels={null} />);
    expect(screen.queryByText('niveaux d’abonnement')).toBeNull();
  });
});
