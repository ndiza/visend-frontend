import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { mockApi } from '../../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };

const order = {
  id: 'o1',
  code: 'AD-7K3M9P',
  status: 'shipping',
  status_label: 'En livraison',
  customer: {
    name: 'Fatou Sall',
    phone: '+221761234567',
    phone_2: '',
    address: 'Quartier Escale',
    landmark: '',
    comment: '',
    preferred_delivery_slot: '',
  },
  delivery: { city: 'Thiès', is_dakar: false, transport_fee_xof: 2_500 },
  items: [
    {
      product_id: 'p1',
      product_name: 'Montre',
      quantity: 2,
      quantity_kept: null,
      quantity_missing: 0,
      unit_price_xof: 25_000,
      unit_commission_xof: 5_000,
    },
  ],
  carrier: { kind: 'external_carrier', name: '' },
};

function renderLabel() {
  mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    'GET /admin/orders/o1': { status: 200, body: order },
  });
  render(
    <MemoryRouter initialEntries={['/admin/commandes/o1/etiquette']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('Étiquette du colis (DEC-184)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('imprime le numéro WhatsApp du support avec le code de commande', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderLabel();
    const label = await screen.findByRole('article', { name: 'Étiquette du colis' });
    expect(label).toHaveTextContent(
      /appelez Access Digital Groupe au \+221\s?77\s?000\s?00\s?00 \(WhatsApp\)/,
    );
    expect(label).toHaveTextContent('en donnant le code AD-7K3M9P');
  });

  it('sans numéro réglé, n’imprime pas de numéro inventé', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '');
    renderLabel();
    const label = await screen.findByRole('article', { name: 'Étiquette du colis' });
    expect(label).not.toHaveTextContent('WhatsApp');
    expect(label).toHaveTextContent('appelez Access Digital Groupe en donnant le code AD-7K3M9P');
  });
});
