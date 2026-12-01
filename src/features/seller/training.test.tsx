import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const LINK = {
  id: 7,
  level: 2,
  title: 'Closing sur WhatsApp',
  url: 'https://youtu.be/abc',
  position: 0,
  is_active: true,
  updated_at: '2026-11-30T10:00:00Z',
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

describe('Mes formations (vendeur)', () => {
  it('liste les liens par niveau, ouverts dans un nouvel onglet', async () => {
    renderAt('/app/formations', {
      'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) },
      'GET /seller/training-links': {
        status: 200,
        body: [
          { id: 1, level: 1, title: 'Marketing digital', url: 'https://youtu.be/m' },
          { id: 2, level: 2, title: 'Créer sa boutique', url: 'https://drive.google.com/b' },
        ],
      },
      ...sellerSpace(),
    });

    const link = await screen.findByRole('link', { name: 'Créer sa boutique' });
    expect(link).toHaveAttribute('href', 'https://drive.google.com/b');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('heading', { name: 'Niveau 1' })).toBeVisible();
  });

  it('sans abonnement, invite à choisir un niveau', async () => {
    renderAt('/app/formations', {
      'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) },
      'GET /seller/training-links': { status: 200, body: [] },
      ...sellerSpace({ access: { subscription_state: 'trial', level: 1 } }),
    });

    expect(await screen.findByText(/s’ouvrent avec votre abonnement/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Choisir mon niveau' })).toHaveAttribute(
      'href',
      '/app/abonnement',
    );
  });
});

describe('Formations (admin)', () => {
  it('ajoute un lien à un niveau', async () => {
    const calls = renderAt('/admin/formations', {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/training-links': { status: 200, body: [] },
      'POST /admin/training-links': { status: 201, body: LINK },
    });
    await screen.findByText('Aucun lien pour le moment.');
    fireEvent.change(screen.getByLabelText('Niveau du lien'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'Closing sur WhatsApp' } });
    fireEvent.change(screen.getByLabelText('Lien (https://…)'), {
      target: { value: 'https://youtu.be/abc' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByText('Lien ajouté au Niveau 2.')).toBeVisible();
    const sent = calls.find((c) => c.key === 'POST /admin/training-links');
    expect(JSON.parse(sent?.init.body as string)).toEqual({
      level: 2,
      title: 'Closing sur WhatsApp',
      url: 'https://youtu.be/abc',
    });
  });

  it('masque un lien existant', async () => {
    const calls = renderAt('/admin/formations', {
      'GET /auth/me': { status: 200, body: ADMIN },
      'GET /admin/training-links': { status: 200, body: [LINK] },
      'PATCH /admin/training-links/7': { status: 200, body: { ...LINK, is_active: false } },
    });
    const section = (await screen.findByRole('heading', { name: 'Niveau 2' })).closest(
      'section',
    ) as HTMLElement;
    fireEvent.click(within(section).getByRole('button', { name: 'Masquer' }));

    expect(await screen.findByText('« Closing sur WhatsApp » masqué.')).toBeVisible();
    const sent = calls.find((c) => c.key === 'PATCH /admin/training-links/7');
    expect(JSON.parse(sent?.init.body as string)).toEqual({ is_active: false });
  });
});
