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

// Lot L4 (DEC-162) : statut d'écriture, plusieurs fichiers, erreurs de quota. Aucun écran ne
// lit encore `GET /seller/messages/status` ni `attachments[]` : tous les cas ci-dessous
// échouent tant que `SellerMessagesPage`/`AdminMessagesPage`/`ChatThread` ne sont pas codés.
const STATUS_URL = 'GET /seller/messages/status';

function status(overrides: Record<string, unknown> = {}) {
  return {
    can_write: true,
    reason: 'ok',
    max_files_per_message: 5,
    files_left_today: 30,
    bytes_left_today: 157_286_400,
    max_image_bytes: 10 * 1024 * 1024,
    max_video_bytes: 100 * 1024 * 1024,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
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

describe('L4-F-01 à L4-F-04 : messagerie réservée aux abonnés (DEC-162)', () => {
  function renderMessages(statusBody: Record<string, unknown>, history: unknown[] = []) {
    return renderAt('/app/messages', {
      'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) },
      ...sellerSpace(),
      'GET /seller/messages/unread': { status: 200, body: { unread: 0 } },
      [STATUS_URL]: { status: 200, body: statusBody },
      'GET /seller/messages': { status: 200, body: history },
      'GET /seller/orders': { status: 200, body: { count: 0, next: null, results: [] } },
    });
  }

  it('L4-F-01 : le champ de saisie disparaît pour un vendeur non abonné/suspendu', async () => {
    // Le lien WhatsApp n'existe que si le numéro du support est configuré : le test le fixe
    // lui-même au lieu de dépendre d'un `.env.local` présent sur la machine.
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderMessages(status({ can_write: false, reason: 'no_subscription' }));

    expect(
      await screen.findByText(
        'La messagerie est réservée aux abonnés. Contactez-nous sur WhatsApp.',
      ),
    ).toBeVisible();
    expect(screen.queryByLabelText('Votre message')).toBeNull();
    expect(screen.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
  });

  it('L4-F-02 : le bouton WhatsApp pointe vers le bon numéro', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderMessages(status({ can_write: false, reason: 'account_suspended' }));

    const link = await screen.findByRole('link', { name: /WhatsApp/ });
    expect(link).toHaveAttribute('href', expect.stringContaining('https://wa.me/221770000000'));
  });

  it('L4-F-03 : la zone d’écriture normale s’affiche pour un vendeur abonné', async () => {
    renderMessages(status({ can_write: true, reason: 'ok' }));

    expect(await screen.findByLabelText('Votre message')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeVisible();
  });

  it('L4-F-04 : l’historique reste visible même si can_write est faux', async () => {
    renderMessages(status({ can_write: false, reason: 'no_subscription' }), [
      MSG({ text: 'Ancien message' }),
    ]);

    const log = await screen.findByRole('log', { name: 'Messages' });
    expect(await within(log).findByText('Ancien message')).toBeVisible();
  });
});

describe('L4-F-05 à L4-F-10 : plusieurs fichiers et quotas (DEC-162)', () => {
  function renderComposer() {
    return renderAt('/app/messages', {
      'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) },
      ...sellerSpace(),
      'GET /seller/messages/unread': { status: 200, body: { unread: 0 } },
      [STATUS_URL]: { status: 200, body: status() },
      'GET /seller/messages': { status: 200, body: [] },
      'GET /seller/orders': { status: 200, body: { count: 0, next: null, results: [] } },
    });
  }

  const file = (name: string) => new File(['x'], name, { type: 'image/png' });

  it('L4-F-05 : compteur « 3/5 fichiers » avec aperçus', async () => {
    renderComposer();
    const input = await screen.findByLabelText('Joindre une photo ou une vidéo');

    fireEvent.change(input, { target: { files: [file('a.png'), file('b.png'), file('c.png')] } });

    expect(await screen.findByText('3/5 fichiers')).toBeVisible();
  });

  it('L4-F-06 : erreur « 5 fichiers maximum » avant l’envoi', async () => {
    renderComposer();
    const input = await screen.findByLabelText('Joindre une photo ou une vidéo');

    fireEvent.change(input, {
      target: { files: [1, 2, 3, 4, 5, 6].map((n) => file(`p${n}.png`)) },
    });

    expect(await screen.findByText(/5 fichiers maximum/)).toBeVisible();
  });

  it('L4-F-07 : erreur de quota journalier (fichiers) traduite', async () => {
    renderComposer();
    const input = await screen.findByLabelText('Joindre une photo ou une vidéo');
    fireEvent.change(input, { target: { files: [file('a.png')] } });

    mockApi({
      'POST /seller/messages': {
        status: 400,
        body: {
          error: {
            code: 'daily_file_limit',
            message: 'daily_file_limit',
            details: { limit: 30, resets_at: '2026-12-14T00:00:00Z' },
            request_id: 'test',
          },
        },
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(
      await screen.findByText(
        'Limite de 30 fichiers par jour atteinte. Vous pourrez en envoyer de nouveau demain.',
      ),
    ).toBeVisible();
  });

  it('L4-F-08 : erreur de volume journalier traduite', async () => {
    renderComposer();
    const input = await screen.findByLabelText('Joindre une photo ou une vidéo');
    fireEvent.change(input, { target: { files: [file('a.png')] } });
    mockApi({
      'POST /seller/messages': {
        status: 400,
        body: {
          error: {
            code: 'daily_volume_limit',
            message: 'daily_volume_limit',
            details: { bytes_left: 1_000, resets_at: '2026-12-14T00:00:00Z' },
            request_id: 'test',
          },
        },
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(await screen.findByText(/volume.*jour/i)).toBeVisible();
  });

  it('L4-F-09 (A-11) : vérifie le total avant l’envoi, sans appel réseau', async () => {
    const calls = renderComposer();
    const input = await screen.findByLabelText('Joindre une photo ou une vidéo');
    const big = new File([new Uint8Array(120 * 1024 * 1024)], 'video.mp4', { type: 'video/mp4' });

    fireEvent.change(input, { target: { files: [big] } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(await screen.findByText('Envoyez les vidéos en plusieurs messages.')).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /seller/messages')).toBe(false);
  });

  it('L4-F-10 : une réponse 413 du proxy est traduite en message compréhensible', async () => {
    renderComposer();
    const input = await screen.findByLabelText('Joindre une photo ou une vidéo');
    fireEvent.change(input, { target: { files: [file('a.png')] } });
    mockApi({ 'POST /seller/messages': { status: 413, body: {} } });

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toMatch(/413|Request Entity Too Large/i);
  });
});

describe('L4-F-11, L4-F-12 : admin/employé sans restriction (DEC-162)', () => {
  it('L4-F-11 : plusieurs pièces jointes affichées dans la bulle du message', async () => {
    renderAt(`/admin/messages/${SELLER_ID}`, {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/messages/unread': { status: 200, body: { unread: 0 } },
      'GET /admin/conversations': {
        status: 200,
        body: [
          {
            seller_id: SELLER_ID,
            seller_name: 'Awa Diop',
            seller_phone: '+221770000001',
            last_text: 'Photos',
            last_sender: 'seller',
            last_at: '2026-12-01T10:00:00Z',
            unread: 0,
          },
        ],
      },
      [`GET /admin/conversations/${SELLER_ID}/messages`]: {
        status: 200,
        body: [
          MSG({
            text: 'Voici',
            attachment: null,
            attachments: [
              { id: 'a1', kind: 'image', url: '/api/v1/messages/files/a1' },
              { id: 'a2', kind: 'image', url: '/api/v1/messages/files/a2' },
            ],
          }),
        ],
      },
    });

    const thread = await screen.findByRole('region', { name: 'Discussion' });
    // Correction d'une erreur manifeste du plan de test : `region` existe dès le montage
    // (indépendamment du chargement des messages) ; il faut attendre les images elles-mêmes
    // (comme le fait déjà le test « Messages (admin) » plus haut dans ce fichier), sinon
    // l'assertion s'exécute avant la fin du chargement de la discussion.
    expect(await within(thread).findAllByRole('img', { name: 'Photo jointe' })).toHaveLength(2);
  });

  it('L4-F-12 : aucun blocage affiché côté admin pour un vendeur non abonné', async () => {
    renderAt(`/admin/messages/${SELLER_ID}`, {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/messages/unread': { status: 200, body: { unread: 0 } },
      'GET /admin/conversations': { status: 200, body: [] },
      [`GET /admin/conversations/${SELLER_ID}/messages`]: { status: 200, body: [] },
    });

    await screen.findByRole('region', { name: 'Discussion' });
    expect(screen.queryByText(/réservée aux abonnés/)).toBeNull();
    expect(screen.getByLabelText('Votre message')).toBeVisible();
  });
});

describe('L4-F-13 : non-régression, nouveau contrat `attachments[]`', () => {
  it('une seule pièce jointe arrivée via `attachments[]` (sans `attachment`) reste affichée', async () => {
    renderAt('/app/messages', {
      'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) },
      ...sellerSpace(),
      'GET /seller/messages/unread': { status: 200, body: { unread: 0 } },
      [STATUS_URL]: { status: 200, body: status() },
      'GET /seller/messages': {
        status: 200,
        body: [
          {
            id: 'm9',
            sender: 'admin',
            text: 'Voici',
            attachment: null,
            attachments: [{ id: 'a1', kind: 'image', url: '/api/v1/messages/files/a1' }],
            order: null,
            created_at: '2026-12-01T10:00:00Z',
            read_at: null,
          },
        ],
      },
      'GET /seller/orders': { status: 200, body: { count: 0, next: null, results: [] } },
    });

    const log = await screen.findByRole('log', { name: 'Messages' });
    expect(await within(log).findByRole('img', { name: 'Photo jointe' })).toHaveAttribute(
      'src',
      '/api/v1/messages/files/a1',
    );
  });
});
