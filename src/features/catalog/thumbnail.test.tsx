import { describe, expect, it } from 'vitest';

import { coverUrl } from './api';
import type { Product } from './api';

const product = (media: Product['media']): Product => ({
  id: 'p1',
  name: 'Montre connectée',
  description: '',
  price_xof: 15_000,
  commission_xof: 3_000,
  stock_available: 12,
  is_available: true,
  media,
});

describe('coverUrl', () => {
  it('utilise la vignette légère quand le serveur la fournit', () => {
    const p = product([
      {
        id: 'm1',
        kind: 'image',
        download_url: '/api/v1/seller/products/p1/media/m1/download',
        thumbnail_url: '/api/v1/seller/products/p1/media/m1/thumbnail',
        size_bytes: 200_000,
      },
    ]);
    expect(coverUrl(p)).toBe('/api/v1/seller/products/p1/media/m1/thumbnail');
  });

  it('se replie sur l’image d’origine si le serveur ne fournit pas de vignette', () => {
    const p = product([
      {
        id: 'm1',
        kind: 'image',
        download_url: '/api/v1/seller/products/p1/media/m1/download',
        size_bytes: 200_000,
      },
    ]);
    expect(coverUrl(p)).toBe('/api/v1/seller/products/p1/media/m1/download');
  });

  it('renvoie null sans aucune image', () => {
    expect(coverUrl(product([]))).toBeNull();
  });
});
