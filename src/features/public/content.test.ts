import { describe, expect, it } from 'vitest';

import { FAQ, JOURNEY } from './content';

/** DEC-116 : inscription par e-mail, compte actif tout de suite, plus de pièce d'identité. */
describe('Textes publics de l’inscription', () => {
  const texts = [...FAQ.map((f) => f.a), ...JOURNEY.map((j) => j.text)].join(' ');

  it('ne parlent plus de carte d’identité, de code SMS ni de validation par l’équipe', () => {
    expect(texts).not.toMatch(/carte d’identité|code reçu par SMS|valid(é|e) par notre équipe/);
  });

  it('annoncent un compte actif tout de suite', () => {
    expect(texts).toMatch(/actif tout de suite/);
  });
});
