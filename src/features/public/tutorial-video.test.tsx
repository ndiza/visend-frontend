import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi } from '../../test/api-mock';

// Demande du fondateur (28/12/2026) : une vidéo qui explique la plateforme de A à Z, visible
// par tout le monde sur « Comment ça marche », réglée depuis l'admin.
afterEach(() => {
  vi.unstubAllGlobals();
});

function renderAt(path: string, routes: Record<string, { status: number; body?: unknown }>) {
  const calls = mockApi(routes);
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

describe('Vidéo de présentation sur « Comment ça marche »', () => {
  it('affiche la vidéo YouTube sans cookies quand l’admin en a choisi une', async () => {
    renderAt('/comment-ca-marche', {
      'GET /public/tutorial-video': { status: 200, body: { video_id: 'dQw4w9WgXcQ' } },
    });

    const frame = await screen.findByTitle('Utiliser la plateforme Access Digital Groupe de A à Z');
    expect(frame).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    );
    expect(screen.getByRole('heading', { name: 'Utiliser la plateforme de A à Z' })).toBeVisible();
  });

  it('n’affiche rien sans vidéo, ni si le serveur ne répond pas', async () => {
    renderAt('/comment-ca-marche', {
      'GET /public/tutorial-video': { status: 200, body: { video_id: null } },
    });
    expect(await screen.findByRole('heading', { level: 1 })).toBeVisible();
    expect(screen.queryByTitle(/de A à Z/)).toBeNull();
  });

  it('refuse un identifiant qui n’a pas la forme YouTube', async () => {
    renderAt('/comment-ca-marche', {
      'GET /public/tutorial-video': { status: 200, body: { video_id: '"><script>' } },
    });
    expect(await screen.findByRole('heading', { level: 1 })).toBeVisible();
    expect(screen.queryByTitle(/de A à Z/)).toBeNull();
  });
});

describe('Réglage admin de la vidéo', () => {
  const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
  const BASE = {
    'GET /auth/me': { status: 200, body: ADMIN },
    'GET /admin/settings/receiving-accounts': {
      status: 200,
      body: { wave_number: '', orange_money_number: '' },
    },
  };

  it('l’admin colle un lien YouTube et l’enregistre', async () => {
    const calls = renderAt('/admin/reglages', {
      ...BASE,
      'GET /admin/settings/tutorial-video': { status: 200, body: { video_id: null } },
      'PUT /admin/settings/tutorial-video': { status: 200, body: { video_id: 'dQw4w9WgXcQ' } },
    });

    expect(await screen.findByText('Aucune vidéo pour le moment.')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Lien YouTube de la vidéo'), {
      target: { value: 'https://youtu.be/dQw4w9WgXcQ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer la vidéo/ }));

    expect(
      await screen.findByText('Vidéo enregistrée : elle est visible sur « Comment ça marche ».'),
    ).toBeVisible();
    const put = calls.find((c) => c.key === 'PUT /admin/settings/tutorial-video');
    expect(JSON.parse(put?.init.body as string)).toEqual({ url: 'https://youtu.be/dQw4w9WgXcQ' });
    expect(screen.getByRole('button', { name: 'Retirer la vidéo' })).toBeVisible();
  });

  it('un lien refusé affiche une aide claire', async () => {
    renderAt('/admin/reglages', {
      ...BASE,
      'GET /admin/settings/tutorial-video': { status: 200, body: { video_id: null } },
      'PUT /admin/settings/tutorial-video': { status: 400, body: { error: { code: 'invalid' } } },
    });
    fireEvent.change(await screen.findByLabelText('Lien YouTube de la vidéo'), {
      target: { value: 'https://vimeo.com/1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer la vidéo/ }));
    expect(await screen.findByText(/Collez le lien d’une vidéo YouTube/)).toBeVisible();
  });
});
