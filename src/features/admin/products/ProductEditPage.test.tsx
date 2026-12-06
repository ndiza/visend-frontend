import { readFileSync } from 'node:fs';
import path from 'node:path';

import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { mockApi } from '../../../test/api-mock';

// Plan de test B6 (photos admin recadrées/agrandies), fiche produit.
// Chemin résolu depuis la racine du dépôt : le dossier de travail contient des espaces, ce qui
// casse `new URL(..., import.meta.url)` dans cet environnement de test.
const cssPath = path.join(process.cwd(), 'src/features/admin/Admin.module.css');
const css = readFileSync(cssPath, 'utf-8');

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const PRODUCT = {
  id: 'p1',
  name: 'Montre connectée',
  description: 'Écran couleur.',
  price_xof: 25_000,
  commission_xof: 5_000,
  purchase_price_xof: 14_000,
  in_public_preview: true,
  category: null,
  stock_available: 12,
  status: 'published',
  created_at: '2026-11-17T10:00:00Z',
  updated_at: '2026-11-17T10:00:00Z',
  media: [
    {
      id: 'm1',
      kind: 'image',
      url: '/api/v1/admin/products/p1/media/m1',
      size_bytes: 25_000,
      sort_order: 0,
    },
  ],
  visible_from_level: 1,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Fiche produit admin : cadre des médias (B6)', () => {
  it('B6-01 : la règle CSS du cadre média (.mediaFrame img/video) impose object-fit: contain', () => {
    // jsdom ne calcule pas les CSS modules : on vérifie la feuille de style elle-même, comme
    // le prévoit le plan pour B6 quand le calcul réel n'est pas disponible.
    const match = css.match(/\.mediaFrame img,\s*\n?\s*\.mediaFrame video\s*\{([^}]*)\}/);
    const body = match ? match[1] : '';
    expect(body).toMatch(/object-fit:\s*contain/);
  });

  it("B6-01 (rendu) : la photo du produit est bien à l'intérieur du cadre .mediaFrame", async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/categories': { status: 200, body: [] },
      'GET /admin/products/p1': { status: 200, body: PRODUCT },
      'GET /admin/products/p1/stock-movements': { status: 200, body: [] },
      'GET /admin/products/p1/journal': { status: 200, body: [] },
    });
    render(
      <MemoryRouter initialEntries={['/admin/produits/p1']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    const img = await screen.findByAltText('Photo 1 de Montre connectée');
    // La classe du parent direct doit correspondre à la règle "mediaFrame" lue ci-dessus
    // (confirme que c'est bien cette règle qui s'applique à l'image affichée).
    expect(img.parentElement?.className ?? '').toMatch(/mediaFrame/);
  });
});
