import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

// Relecture : à 375 px, la page Tarifs débordait horizontalement de 1 px, causé par `.halo`
// (Public.module.css) et `.stickyBar` (PublicLayout.module.css). jsdom ne calcule pas de vraie
// mise en page (pas de layout engine) : on vérifie donc directement la feuille de style, comme
// pour B6 (ProductList.test.tsx).
const cssPath = path.join(process.cwd(), 'src/features/public/PublicLayout.module.css');
const css = readFileSync(cssPath, 'utf-8');

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.#]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`Règle "${selector}" introuvable dans PublicLayout.module.css`);
  return match[1] ?? '';
}

describe('Gabarit public : pas de débordement horizontal à 375 px', () => {
  it('la racine (.shell) coupe le débordement horizontal (overflow-x: clip)', () => {
    const body = ruleBody('.shell');
    expect(body).toMatch(/overflow-x:\s*clip/);
  });

  it("n'affecte pas l'axe vertical (le halo et le défilement de page restent visibles)", () => {
    const body = ruleBody('.shell');
    expect(body).not.toMatch(/overflow-y:\s*(hidden|clip|scroll)/);
  });

  it('.stickyBar reste fixe en bas (position: fixed, bottom: 0), inchangé par le correctif', () => {
    const body = ruleBody('.stickyBar');
    expect(body).toMatch(/position:\s*fixed/);
    expect(body).toMatch(/bottom:\s*0/);
  });
});
