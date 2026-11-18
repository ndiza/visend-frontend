import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { formatXof } from '../../shared/lib/money';
import { mockApi } from '../../test/api-mock';

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const CITIES = [
  {
    id: 1,
    name: 'Dakar',
    is_dakar: true,
    transport_fee_xof: 0,
    is_active: true,
    updated_at: '2026-11-17T10:00:00Z',
  },
  {
    id: 2,
    name: 'Thiès',
    is_dakar: false,
    transport_fee_xof: 2_500,
    is_active: true,
    updated_at: '2026-11-17T10:00:00Z',
  },
];

function renderAt(path: string, routes: Record<string, unknown>) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: ADMIN },
    ...(routes as Record<string, never>),
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const xof = (n: number) => formatXof(n).replace(/\s+/g, ' ');
const sent = (calls: ReturnType<typeof mockApi>, key: string) =>
  JSON.parse(calls.find((c) => c.key === key)?.init.body as string) as unknown;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Villes et transport', () => {
  const routes = {
    'GET /admin/cities?page_size=100': {
      status: 200,
      body: { count: 2, next: null, results: CITIES },
    },
  };

  it('Dakar est gratuit, sans champ de tarif', async () => {
    renderAt('/admin/villes', routes);
    expect(await screen.findByText('Dakar · livraison gratuite pour le client')).toBeVisible();
    expect(screen.getAllByLabelText(/Tarif actuel/)).toHaveLength(1);
  });

  it('change un tarif après confirmation, en précisant que seules les nouvelles commandes sont concernées', async () => {
    const calls = renderAt('/admin/villes', {
      ...routes,
      'PATCH /admin/cities/2': { status: 200, body: { ...CITIES[1], transport_fee_xof: 3_000 } },
    });
    fireEvent.change(await screen.findByLabelText(/Tarif actuel/), { target: { value: '3000' } });
    click('Enregistrer le tarif');
    expect(
      screen.getByText(new RegExp(`Passer Thiès de ${xof(2_500)} à ${xof(3_000)}`)),
    ).toBeVisible();
    click('Oui, enregistrer');

    expect(await screen.findByText('Tarif de Thiès enregistré.')).toBeVisible();
    expect(sent(calls, 'PATCH /admin/cities/2')).toEqual({ transport_fee_xof: 3_000 });
  });

  it('ajoute une ville dans Dakar avec un tarif à 0', async () => {
    const calls = renderAt('/admin/villes', {
      ...routes,
      'POST /admin/cities': { status: 201, body: { ...CITIES[0], id: 3, name: 'Pikine' } },
    });
    fireEvent.change(await screen.findByLabelText('Nom de la ville'), {
      target: { value: 'Pikine' },
    });
    fireEvent.click(screen.getByLabelText(/Dans Dakar/));
    click('Ajouter');

    expect(await screen.findByText('Ville « Pikine » ajoutée.')).toBeVisible();
    expect(sent(calls, 'POST /admin/cities')).toEqual({
      name: 'Pikine',
      is_dakar: true,
      transport_fee_xof: 0,
      is_active: true,
    });
  });
});

describe('Journal global', () => {
  it('liste les actions avec l’objet, le montant, l’auteur, et filtre par catégorie', async () => {
    const entry = {
      action: 'order.cash_remitted',
      label: 'Espèces reçues',
      actor: 'fondateur',
      at: '2026-11-17T21:13:00Z',
      before: {},
      after: { amount_xof: 40_000 },
      object: 'Commande de fatou',
      link: '/admin/commandes/o1',
    };
    const calls = renderAt('/admin/journal', {
      'GET /admin/journal?page=1': {
        status: 200,
        body: { count: 1, next: null, results: [entry] },
      },
      'GET /admin/journal?category=money&page=1': {
        status: 200,
        body: { count: 1, next: null, results: [entry] },
      },
    });

    expect(await screen.findByRole('link', { name: 'Commande de fatou' })).toHaveAttribute(
      'href',
      '/admin/commandes/o1',
    );
    expect(screen.getByText(xof(40_000))).toBeVisible();
    expect(screen.getByText(/fondateur · mardi 17 novembre/)).toBeVisible();
    click('Argent');
    await screen.findByRole('button', { name: 'Argent', pressed: true });
    expect(calls.some((c) => c.key === 'GET /admin/journal?category=money&page=1')).toBe(true);
  });
});

describe('Détails du journal', () => {
  it('décrit un manquant, le choix du vendeur et un changement de tarif', async () => {
    const { describeEntry } = await import('./journalText');
    const base = { label: '', actor: 'x', at: '2026-11-17T10:00:00Z', before: {} };
    expect(
      describeEntry({ ...base, action: 'order.items_missing', after: { missing: { Montre: 1 } } }),
    ).toEqual(['manquants : Montre × 1']);
    expect(
      describeEntry({ ...base, action: 'order.seller_choice', after: { choice: 'send_rest' } }),
    ).toEqual(['choix : envoyer le reste']);
    expect(
      describeEntry({
        ...base,
        action: 'city.updated',
        before: { transport_fee_xof: 2_500 },
        after: { transport_fee_xof: 3_000 },
      }).map((t) => t.replace(/\s+/g, ' ')),
    ).toEqual([`tarif ${xof(2_500)} → ${xof(3_000)}`]);
  });
});

describe('Réglage du stock bas', () => {
  it('enregistre le seuil', async () => {
    const calls = renderAt('/admin/reglages', {
      'GET /admin/settings/receiving-accounts': {
        status: 200,
        body: { wave_number: '', orange_money_number: '' },
      },
      'GET /admin/settings/catalog': { status: 200, body: { low_stock_threshold: 5 } },
      'PUT /admin/settings/catalog': { status: 200, body: { low_stock_threshold: 8 } },
    });
    fireEvent.change(await screen.findByLabelText('Seuil de stock bas'), {
      target: { value: '8' },
    });
    click('Enregistrer le seuil');
    expect(await screen.findByText('Seuil enregistré : 8.')).toBeVisible();
    expect(sent(calls, 'PUT /admin/settings/catalog')).toEqual({ low_stock_threshold: 8 });
  });
});
