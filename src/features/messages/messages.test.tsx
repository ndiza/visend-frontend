import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const SELLER_ID = '11111111-1111-1111-1111-111111111111';

const MSG = (over: Record<string, unknown>) => ({
  id: 'm1',
  sender: 'seller',
  text: 'Bonjour',
  attachment: null,
  order: null,
  created_at: '2026-12-01T10:00:00Z',
  read_at: null,
  ...over,
});

function renderAt(path: string, routes: Record<string, unknown>) {
  const calls = mockApi(routes as Record<string, never>);
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Messages (vendeur)', () => {
  it('montre la discussion en bulles et envoie un message avec une commande jointe', async () => {
    const calls = renderAt('/app/messages', {
      'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) },
      ...sellerSpace(),
      'GET /seller/messages/unread': { status: 200, body: { unread: 0 } },
      'GET /seller/messages': {
        status: 200,
        body: [
          MSG({ id: 'm1', text: 'Mon colis ?', read_at: '2026-12-01T10:05:00Z' }),
          MSG({
            id: 'm2',
            sender: 'admin',
            text: 'Il part demain',
            attachment: { kind: 'image', url: '/api/v1/messages/m2/file' },
          }),
        ],
      },
      'GET /seller/orders': {
        status: 200,
        body: {
          count: 1,
          next: null,
          results: [
            {
              id: 'o1',
              code: 'VS-44DGVD',
              customer: { name: 'Fatou Sall' },
              created_at: '2026-12-01T14:05:00Z',
            },
          ],
        },
      },
      'POST /seller/messages': {
        status: 201,
        body: MSG({
          id: 'm3',
          text: 'Merci',
          order: {
            id: 'o1',
            code: 'VS-44DGVD',
            customer_name: 'Fatou Sall',
            created_at: '2026-12-01T14:05:00Z',
          },
        }),
      },
    });

    const log = await screen.findByRole('log', { name: 'Messages' });
    expect(await within(log).findByText('Mon colis ?')).toBeVisible();
    expect(within(log).getByText(/Lu/)).toBeVisible();
    expect(within(log).getByText('Équipe ADG')).toBeVisible();
    expect(within(log).getByRole('img', { name: 'Photo jointe' })).toHaveAttribute(
      'src',
      '/api/v1/messages/m2/file',
    );

    expect(
      await screen.findByRole('option', { name: 'Fatou Sall · 1 déc. à 14:05 · VS-44DGVD' }),
    ).toBeInTheDocument();
    fireEvent.change(await screen.findByLabelText('Joindre une commande'), {
      target: { value: 'o1' },
    });
    fireEvent.change(screen.getByLabelText('Votre message'), { target: { value: 'Merci' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(await within(log).findByText('Merci')).toBeVisible();
    expect(
      within(log).getAllByRole('link', {
        name: 'Commande Fatou Sall · 1 déc. à 14:05 · VS-44DGVD',
      })[0],
    ).toHaveAttribute('href', '/app/commandes/o1');
    const sent = calls.find((c) => c.key === 'POST /seller/messages');
    const body = sent?.init.body as FormData;
    expect(body.get('text')).toBe('Merci');
    expect(body.get('order_id')).toBe('o1');
  });
});

describe('Messages (admin)', () => {
  it('liste les discussions avec les non-lus et ouvre celle d’un vendeur', async () => {
    renderAt(`/admin/messages/${SELLER_ID}`, {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/messages/unread': { status: 200, body: { unread: 2 } },
      'GET /admin/conversations': {
        status: 200,
        body: [
          {
            seller_id: SELLER_ID,
            seller_name: 'Awa Diop',
            seller_phone: '+221770000001',
            last_text: 'Mon colis ?',
            last_sender: 'seller',
            last_at: '2026-12-01T10:00:00Z',
            unread: 2,
          },
        ],
      },
      [`GET /admin/conversations/${SELLER_ID}/messages`]: {
        status: 200,
        body: [MSG({ text: 'Mon colis ?' })],
      },
    });

    const list = await screen.findByRole('list', { name: 'Discussions' });
    expect(await within(list).findByText('Awa Diop')).toBeVisible();
    expect(within(list).getByLabelText('2 non lus')).toBeVisible();
    const thread = screen.getByRole('region', { name: 'Discussion' });
    expect(await within(thread).findByText('Mon colis ?', { selector: 'p' })).toBeVisible();
    expect(within(thread).getByText('+221770000001')).toBeVisible();
  });
});

describe('Stock par catégorie (admin)', () => {
  it('montre les produits publiés, le stock et le niveau de chaque produit', async () => {
    renderAt('/admin/stock-categories', {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/messages/unread': { status: 200, body: { unread: 0 } },
      'GET /admin/catalog/overview': {
        status: 200,
        body: [
          {
            category: { id: 'c1', name: 'High-Tech' },
            published_count: 2,
            total_count: 2,
            stock_total: 15,
            products: [
              {
                id: 'p1',
                name: 'Montre',
                status: 'published',
                stock_available: 12,
                low_stock: false,
                visible_from_level: 1,
              },
              {
                id: 'p2',
                name: 'Drone',
                status: 'published',
                stock_available: 0,
                low_stock: true,
                visible_from_level: 3,
              },
            ],
          },
        ],
      },
    });

    expect(await screen.findByText('High-Tech', { selector: 'strong' })).toBeVisible();
    expect(screen.getByText(/2/, { selector: 'b' })).toBeVisible();
    const drone = screen.getByRole('link', { name: 'Drone' }).closest('tr') as HTMLElement;
    expect(within(drone).getByText('0 · rupture')).toBeVisible();
    expect(within(drone).getByText('Niveau 3')).toBeVisible();
  });
});
