import { describe, expect, it } from 'vitest';

import { formatXof } from './money';

// Intl utilise des espaces insécables : on les normalise pour comparer.
const normalize = (value: string) => value.replace(/[\u00a0\u202f]/g, ' ');

describe('formatXof', () => {
  it('formate un entier avec séparateur de milliers et devise', () => {
    const result = normalize(formatXof(14900));

    expect(result).toMatch(/^14 900 /);
    expect(result).toMatch(/CFA|XOF/);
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
