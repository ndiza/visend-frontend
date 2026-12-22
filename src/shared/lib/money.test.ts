import { describe, expect, it } from 'vitest';

import { formatXof, formatXofParts } from './money';

// Intl utilise des espaces insécables : on les normalise pour comparer.
const normalize = (value: string) => value.replace(/[\u00a0\u202f]/g, ' ');

describe('formatXof', () => {
  it('formate un entier avec séparateur de milliers et devise', () => {
    const result = normalize(formatXof(14900));

    expect(result).toMatch(/^14 900 /);
    expect(result).toMatch(/CFA|XOF/);
  });

  // --- Relecture du 03/12 et du 08/12 : espace fine (U+202F) presque invisible --------------
  it('n’utilise jamais l’espace fine (U+202F), presque invisible dans plusieurs polices', () => {
    expect(formatXof(1_325_000)).not.toMatch(/\u202f/);
    expect(normalize(formatXof(1_325_000))).toContain('1 325 000');
  });

  // --- Relecture du 22/12 : une espace normale reste sécable, le montant se coupe -------------
  it('n’utilise jamais d’espace sécable (U+0020), qui coupe le montant en fin de ligne', () => {
    expect(formatXof(15_000)).not.toMatch(/ /);
    expect(formatXof(15_000)).toMatch(/\u00a0/);
  });

  it('formate zéro', () => {
    expect(normalize(formatXof(0))).toMatch(/^0 /);
  });

  it('refuse un montant décimal', () => {
    expect(() => formatXof(99.5)).toThrow(TypeError);
  });

  it('refuse NaN', () => {
    expect(() => formatXof(Number.NaN)).toThrow(TypeError);
  });
});

describe('formatXofParts', () => {
  it('sépare le nombre et l’unité (B7, retour à la ligne entre les deux, jamais au milieu)', () => {
    const { amount, unit } = formatXofParts(124_500_000);
    expect(normalize(amount)).toBe('124 500 000');
    expect(normalize(unit)).toMatch(/CFA|XOF/);
    expect(unit).not.toMatch(/\d/);
    expect(amount).not.toMatch(/\u202f/);
    expect(unit).not.toMatch(/\u202f/);
    // Relecture du 22/12 : le s\u00e9parateur de milliers doit \u00eatre ins\u00e9cable, pas une espace normale.
    expect(amount).not.toMatch(/ /);
    expect(amount).toMatch(/\u00a0/);
  });

  it('refuse un montant décimal', () => {
    expect(() => formatXofParts(99.5)).toThrow(TypeError);
  });
});
