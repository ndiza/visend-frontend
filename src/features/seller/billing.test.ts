import { describe, expect, it } from 'vitest';

import { providerLabel } from './billing';

describe('providerLabel', () => {
  it('affiche « Paiement en ligne » pour chaque prestataire en ligne', () => {
    for (const provider of ['bictorys', 'saspay', 'moneyfusion']) {
      expect(providerLabel(provider)).toBe('Paiement en ligne');
    }
  });

  it('garde les libellés des paiements saisis par l’admin', () => {
    expect(providerLabel('manual-wave')).toBe('Wave');
    expect(providerLabel('cash')).toBe('Espèces');
  });
});
