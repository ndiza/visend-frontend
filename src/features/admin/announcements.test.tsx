import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const NEWS = {
  id: 3,
  title: 'Arrivage de montres',
  body: 'Nouvelles montres connectées\ndisponibles dès lundi.',
  is_active: true,
  created_at: '2026-12-02T09:00:00Z',
  updated_at: '2026-12-02T09:00:00Z',
};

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

describe('Communiqués ADG (admin)', () => {
  it('publie un communiqué avec un titre et un message', async () => {
    const calls = renderAt('/admin/communiques', {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/announcements': { status: 200, body: [] },
      'POST /admin/announcements': { status: 201, body: NEWS },
    });
    await screen.findByText('Aucun communiqué pour le moment.');
    fireEvent.change(screen.getByLabelText('Titre'), {
      target: { value: ' Arrivage de montres ' },
    });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Dès lundi.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publier' }));

    expect(await screen.findByText('Communiqué publié.')).toBeVisible();
    const post = calls.find((c) => c.key === 'POST /admin/announcements');
    expect(JSON.parse(post?.init.body as string)).toEqual({
      title: 'Arrivage de montres',
      body: 'Dès lundi.',
    });
  });

  it('masque un communiqué en ligne', async () => {
    const calls = renderAt('/admin/communiques', {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/announcements': { status: 200, body: [NEWS] },
      'PATCH /admin/announcements/3': { status: 200, body: { ...NEWS, is_active: false } },
    });
    const row = (await screen.findByText('Arrivage de montres')).closest('li') as HTMLElement;
    expect(within(row).getByText('En ligne')).toBeVisible();
    fireEvent.click(within(row).getByRole('button', { name: 'Masquer' }));

    expect(await screen.findByText('« Arrivage de montres » masqué.')).toBeVisible();
    const patch = calls.find((c) => c.key === 'PATCH /admin/announcements/3');
    expect(JSON.parse(patch?.init.body as string)).toEqual({ is_active: false });
  });

  it('apparaît dans le menu de gestion', async () => {
    renderAt('/admin', {
      'GET /auth/me': { status: 200, body: ADMIN },
    });
    expect((await screen.findAllByRole('link', { name: /Communiqués/ }))[0]).toHaveAttribute(
      'href',
      '/admin/communiques',
    );
  });
});

describe('Communiqués ADG (accueil vendeur)', () => {
  const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });

  it('affiche les derniers communiqués', async () => {
    renderAt('/app', {
      'GET /auth/me': { status: 200, body: me },
      ...sellerSpace({ announcements: [NEWS] }),
    });
    const news = await screen.findByRole('region', { name: 'Communiqués ADG' });
    expect(within(news).getByText('Arrivage de montres')).toBeVisible();
    expect(within(news).getByText(/disponibles dès lundi/)).toBeVisible();
  });

  it('sans communiqué, le bloc n’apparaît pas', async () => {
    renderAt('/app', {
      'GET /auth/me': { status: 200, body: me },
      ...sellerSpace(),
    });
    await screen.findByRole('region', { name: /Mon abonnement/ });
    expect(screen.queryByRole('region', { name: 'Communiqués ADG' })).toBeNull();
  });
});
