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
    name: 'Plateau',
    zone: 1,
    is_dakar: true,
    transport_fee_xof: 1_500,
    is_active: true,
    updated_at: '2026-11-17T10:00:00Z',
  },
  {
    id: 2,
    name: 'Thiès',
    zone: 0,
    is_dakar: false,
    transport_fee_xof: 2_500,
    is_active: true,
    updated_at: '2026-11-17T10:00:00Z',
  },
];
const ZONES = [0, 1, 2, 3, 4, 5].map((number) => ({
  number,
  label: number === 0 ? 'Hors de Dakar' : `Zone ${number}`,
  is_dakar: number > 0,
  fee_xof: [2_500, 1_500, 2_000, 2_000, 2_000, 2_500][number] ?? 0,
  updated_at: '2026-11-17T10:00:00Z',
}));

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

describe('Zones et tarifs de livraison', () => {
  const routes = {
    'GET /admin/cities?page_size=100': {
      status: 200,
      body: { count: 2, next: null, results: CITIES },
    },
    'GET /admin/delivery-zones': { status: 200, body: ZONES },
  };

  it('montre les 5 zones de Dakar, le forfait hors Dakar et les lieux rangés par zone', async () => {
    renderAt('/admin/villes', routes);
    expect(await screen.findByRole('heading', { name: 'Quartiers · Zone 1' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Villes hors de Dakar' })).toBeVisible();
    expect(screen.getAllByLabelText(/Nouveau tarif/)).toHaveLength(6);
    expect(screen.getByLabelText('Zone de Plateau')).toHaveValue('1');
  });

  it('change le tarif d’une zone après confirmation, pour les nouvelles commandes', async () => {
    const calls = renderAt('/admin/villes', {
      ...routes,
      'PATCH /admin/delivery-zones/1': { status: 200, body: { ...ZONES[1], fee_xof: 1_800 } },
    });
    fireEvent.change(await screen.findByLabelText('Nouveau tarif Zone 1 (F CFA)'), {
      target: { value: '1800' },
    });
    click('Enregistrer le tarif Zone 1');
    expect(
      screen.getByText(new RegExp(`Passer Zone 1 de ${xof(1_500)} à ${xof(1_800)}`)),
    ).toBeVisible();
    click('Oui, enregistrer');

    expect(await screen.findByText('Tarif Zone 1 enregistré.')).toBeVisible();
    expect(sent(calls, 'PATCH /admin/delivery-zones/1')).toEqual({ fee_xof: 1_800 });
  });

  it('change la zone d’un quartier', async () => {
    const calls = renderAt('/admin/villes', {
      ...routes,
      'PATCH /admin/cities/1': { status: 200, body: { ...CITIES[0], zone: 2 } },
    });
    fireEvent.change(await screen.findByLabelText('Zone de Plateau'), { target: { value: '2' } });

    expect(await screen.findByText('Plateau passe en Zone 2.')).toBeVisible();
    expect(sent(calls, 'PATCH /admin/cities/1')).toEqual({ zone: 2 });
  });

  it('ajoute un quartier dans une zone de Dakar', async () => {
    const calls = renderAt('/admin/villes', {
      ...routes,
      'POST /admin/cities': { status: 201, body: { ...CITIES[0], id: 3, name: 'Ouakam' } },
    });
    fireEvent.change(await screen.findByLabelText('Nom du lieu'), {
      target: { value: 'Ouakam' },
    });
    fireEvent.change(screen.getByLabelText('Zone du nouveau lieu'), { target: { value: '4' } });
    click('Ajouter');

    expect(await screen.findByText('« Ouakam » ajouté en Zone 4.')).toBeVisible();
    expect(sent(calls, 'POST /admin/cities')).toEqual({
      name: 'Ouakam',
      zone: 4,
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
