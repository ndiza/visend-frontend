import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { apiError, mockApi } from '../../../test/api-mock';

const SELLER = {
  id: 's1',
  full_name: 'Awa Diop',
  phone: '+221770000001',
  legal_status: 'individual',
  status: 'approved',
  review_note: '',
  phone_verified: true,
  documents_submitted: true,
  created_at: '2026-11-17T10:00:00Z',
  ninea: '',
  payout: { wallet: 'wave', phone: '+221770000001', account_name: 'Awa Diop' },
  subscription: { level: null, state: 'none', ends_at: null },
  refusals: {},
};
const PLANS = [
  { level: 1, price_xof: 9_900 },
  { level: 2, price_xof: 14_900 },
  { level: 3, price_xof: 19_900 },
  { level: 4, price_xof: 24_900 },
];
const NONE = {
  current: { level: null, state: 'none', ends_at: null, grace_until: null },
  history: [],
};

function renderDetail(routes: Record<string, unknown>) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: { id: 'a', role: 'admin', username: 'fondateur' } },
    'GET /admin/sellers/s1': { status: 200, body: SELLER },
    'GET /admin/sellers/s1/journal': { status: 200, body: [] },
    'GET /admin/plans': { status: 200, body: PLANS },
    'GET /admin/sellers/s1/subscriptions': { status: 200, body: NONE },
    ...(routes as Record<string, never>),
  });
  render(
    <MemoryRouter initialEntries={['/admin/vendeurs/s1']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Abonnement activé à la main (admin)', () => {
  it('active un abonnement avec référence obligatoire, montant affiché depuis le serveur', async () => {
    const calls = renderDetail({
      'POST /admin/sellers/s1/subscriptions': {
        status: 201,
        body: {
          current: {
            level: 3,
            state: 'active',
            ends_at: '2027-01-17T10:00:00Z',
            grace_until: null,
          },
          history: [
            {
              level: 3,
              price_xof: 39_800,
              starts_at: '2026-11-17T10:00:00Z',
              ends_at: '2027-01-17T10:00:00Z',
              status: 'active',
              created_at: '2026-11-17T10:00:00Z',
              payments: [
                {
                  amount_xof: 39_800,
                  provider: 'manual-orange_money',
                  reference: 'OM-55',
                  paid_at: '2026-11-17T10:00:00Z',
                },
              ],
            },
          ],
        },
      },
    });
    await screen.findByText('Aucun abonnement');
    fireEvent.change(await screen.findByDisplayValue(/Niveau 1/), { target: { value: '3' } });
    fireEvent.change(screen.getByDisplayValue('1 mois'), { target: { value: '2' } });
    fireEvent.click(screen.getByLabelText('Orange Money'));
    click('Activer ou prolonger');
    expect(screen.getByText(/2 mois au niveau 3/)).toBeVisible();
    click('Oui, enregistrer');
    expect(screen.getByText('Recopiez la référence du paiement.')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Référence du paiement'), {
      target: { value: 'OM-55' },
    });
    click('Oui, enregistrer');

    expect(await screen.findByText(/Abonnement niveau 3 enregistré/)).toBeVisible();
    expect(
      JSON.parse(
        calls.find((c) => c.key === 'POST /admin/sellers/s1/subscriptions')?.init.body as string,
      ),
    ).toEqual({
      level: 3,
      months: 2,
      start: 'now',
      method: 'orange_money',
      reference: 'OM-55',
    });
    expect(screen.getByText(/réf\. OM-55/)).toBeVisible();
  });

  it('prévient quand il n’y a rien à prolonger', async () => {
    renderDetail({});
    await screen.findByText('Aucun abonnement');
    fireEvent.click(screen.getByLabelText('À la suite'));
    expect(screen.getByText(/Aucune période en cours à prolonger/)).toBeVisible();
  });

  it('affiche le refus du serveur (référence déjà enregistrée)', async () => {
    renderDetail({ 'POST /admin/sellers/s1/subscriptions': apiError(400, 'duplicate_reference') });
    await screen.findByText('Aucun abonnement');
    click('Activer ou prolonger');
    fireEvent.change(screen.getByLabelText('Référence du paiement'), { target: { value: 'WV-1' } });
    click('Oui, enregistrer');
    expect(await screen.findByText('duplicate_reference')).toBeVisible();
  });
});

describe('Montée de niveau en cours de mois (DEC-130)', () => {
  it('affiche le montant au prorata calculé par le serveur et masque la durée', async () => {
    const end = '2026-12-12T10:00:00Z';
    renderDetail({
      'GET /admin/sellers/s1/subscriptions': {
        status: 200,
        body: {
          current: { level: 1, state: 'active', ends_at: end, grace_until: null },
          history: [],
          options: [
            {
              level: 1,
              kind: 'renew',
              monthly_price_xof: 9_900,
              amount_due_xof: 9_900,
              starts_at: end,
              ends_at: null,
            },
            {
              level: 3,
              kind: 'upgrade',
              monthly_price_xof: 19_900,
              amount_due_xof: 3_334,
              starts_at: null,
              ends_at: end,
            },
          ],
        },
      },
    });
    fireEvent.change(await screen.findByDisplayValue(/Niveau 1/), { target: { value: '3' } });
    fireEvent.click(screen.getByLabelText('Montée de niveau'));

    expect(screen.getByText(/3\s334\sF\sCFA/)).toBeVisible();
    expect(screen.queryByDisplayValue('1 mois')).toBeNull();
  });

  it('prévient quand la montée est impossible (pas d’abonnement en cours)', async () => {
    renderDetail({});
    await screen.findByText('Aucun abonnement');
    fireEvent.click(screen.getByLabelText('Montée de niveau'));
    expect(screen.getByText(/Montée impossible/)).toBeVisible();
  });
});
