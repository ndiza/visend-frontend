import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

// Plan de test B6 (photos admin recadrées/agrandies). jsdom ne calcule pas les CSS modules
// (pas de vrai moteur de mise en page) : on analyse donc directement la feuille de style, comme
// le permet explicitement le plan pour B6-03.
// Chemin résolu depuis la racine du dépôt (process.cwd() pendant les tests), pas via
// import.meta.url : le dossier de travail contient des espaces, ce qui casse `new URL(...)`.
const cssPath = path.join(process.cwd(), 'src/features/admin/products/ProductList.module.css');
const css = readFileSync(cssPath, 'utf-8');

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.#]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`Règle "${selector}" introuvable dans ProductList.module.css`);
  return match[1] ?? '';
}

describe('Liste produits admin : cadre des vignettes (B6)', () => {
  it('B6-02 : la vignette de la liste utilise object-fit: contain (pas de recadrage)', () => {
    const body = ruleBody('.thumb img');
    expect(body).toMatch(/object-fit:\s*contain/);
  });

  it('B6-03 : aucun zoom (transform: scale) sur la vignette au survol', () => {
    // Bloc ":hover .thumb img" (le survol applique le zoom à l'image, pas à .row).
    const match = css.match(/:hover\s+\.thumb\s+img\s*\{([^}]*)\}/);
    const body = match ? match[1] : '';
    expect(body).not.toMatch(/transform:\s*scale/);
  });
});
