import { fireEvent, render, screen, within } from '@testing-library/react';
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
  it('refuse un simple nom de moyen de paiement comme référence (28/12)', async () => {
    const calls = renderDetail({});
    await screen.findByText('Aucun abonnement');
    click('Activer ou prolonger');
    fireEvent.change(screen.getByLabelText('Identifiant de la transaction'), {
      target: { value: 'WAVE' },
    });
    click('Oui, enregistrer');

    expect(screen.getByText(/« WAVE » n’est pas une référence/)).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /admin/sellers/s1/subscriptions')).toBe(false);
  });

  it('propose une référence unique pour un paiement en espèces', async () => {
    renderDetail({});
    await screen.findByText('Aucun abonnement');
    fireEvent.click(screen.getByLabelText('Espèces'));
    click('Activer ou prolonger');

    expect(screen.getByLabelText<HTMLInputElement>('Identifiant de la transaction').value).toMatch(
      /^ESP-AWA-DIOP-\d{2}-\d{2}$/,
    );
  });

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
    expect(screen.getByText('Recopiez l’identifiant de la transaction.')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Identifiant de la transaction'), {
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
    fireEvent.change(screen.getByLabelText('Identifiant de la transaction'), {
      target: { value: 'WV-1' },
    });
    click('Oui, enregistrer');
    expect(await screen.findByText('duplicate_reference')).toBeVisible();
  });
});

describe('Changement de niveau (DEC-168) : montée au prorata, descente à l’échéance', () => {
  const end = '2026-12-12T10:00:00Z';

  function withCurrentLevel1() {
    return {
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
              amount_due_xof: 3_200,
              starts_at: '2026-12-06T10:00:00Z',
              ends_at: end,
            },
          ],
        },
      },
    };
  }

  // --- Une montée se fait tout de suite, au prorata : plus de choix de début ni de durée -------
  it('une montée force « Montée immédiate » et affiche la différence à payer', async () => {
    renderDetail(withCurrentLevel1());
    await screen.findByDisplayValue(/Niveau 1/);

    fireEvent.change(screen.getByDisplayValue(/Niveau 1/), { target: { value: '3' } });

    expect(screen.queryByLabelText('Aujourd’hui')).toBeNull();
    expect(screen.queryByLabelText('À la suite')).toBeNull();
    expect(screen.queryByLabelText('Durée')).toBeNull(); // la durée ne s'applique pas
    const notice = screen.getByText('Montée immédiate').closest('div') as HTMLElement;
    expect(within(notice).getByText(/12 décembre 2026/)).toBeVisible();
    expect(within(notice).getByText(/3\s?200/)).toBeVisible();
    expect(screen.queryByText(/jours restants/i)).toBeNull();
    expect(screen.queryByText(/perdus?/i)).toBeNull();
  });

  it('envoie start="upgrade" sans mois pour une montée', async () => {
    const calls = renderDetail({
      ...withCurrentLevel1(),
      'POST /admin/sellers/s1/subscriptions': {
        status: 201,
        body: {
          current: { level: 3, state: 'active', ends_at: end, grace_until: null },
          history: [
            {
              level: 3,
              price_xof: 3_200,
              starts_at: '2026-12-06T10:00:00Z',
              ends_at: end,
              status: 'active',
              created_at: '2026-12-06T10:00:00Z',
              payments: [
                { amount_xof: 3_200, provider: 'manual-wave', reference: 'WV-UP-1', paid_at: null },
              ],
            },
          ],
        },
      },
    });
    await screen.findByDisplayValue(/Niveau 1/);
    fireEvent.change(screen.getByDisplayValue(/Niveau 1/), { target: { value: '3' } });
    fireEvent.click(screen.getByLabelText('Wave'));
    click('Activer ou prolonger');
    fireEvent.change(screen.getByLabelText('Identifiant de la transaction'), {
      target: { value: 'WV-UP-1' },
    });
    click('Oui, enregistrer');

    await screen.findByText(/Abonnement niveau 3 enregistré/);
    expect(
      JSON.parse(
        calls.find((c) => c.key === 'POST /admin/sellers/s1/subscriptions')?.init.body as string,
      ),
    ).toEqual({ level: 3, months: 1, start: 'upgrade', method: 'wave', reference: 'WV-UP-1' });
  });

  // --- Relecture du 12/12 (bloquant 5) : un renouvellement au même niveau en cours ne doit --
  // --- plus proposer « Aujourd'hui » (jours perdus ou double paiement côté serveur) ---------
  it('retire « Aujourd’hui » pour un renouvellement au même niveau déjà en cours', async () => {
    renderDetail(withCurrentLevel1());
    await screen.findByDisplayValue(/Niveau 1/);

    expect(screen.queryByLabelText('Aujourd’hui')).toBeNull();
    expect(screen.getByLabelText('À la suite')).toBeChecked();
  });

  // --- Relecture du 12/12 (bloquant 4) : pendant le délai de grâce, un changement de niveau --
  // --- ne doit plus proposer « À la suite » (le serveur l'exige « Aujourd'hui ») ------------
  it('retire « À la suite » pour un changement de niveau pendant le délai de grâce', async () => {
    renderDetail({
      'GET /admin/sellers/s1/subscriptions': {
        status: 200,
        body: {
          current: { level: 2, state: 'grace', ends_at: end, grace_until: '2026-12-17T10:00:00Z' },
          history: [],
          options: [
            {
              level: 2,
              kind: 'new',
              monthly_price_xof: 14_900,
              amount_due_xof: 14_900,
              starts_at: null,
              ends_at: null,
            },
            {
              level: 3,
              kind: 'new',
              monthly_price_xof: 19_900,
              amount_due_xof: 19_900,
              starts_at: null,
              ends_at: null,
            },
          ],
        },
      },
    });
    await screen.findByDisplayValue(/Niveau 2/);

    // Même niveau pendant la grâce : « À la suite » reste proposée (renouvellement).
    expect(screen.getByLabelText('À la suite')).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue(/Niveau 2/), { target: { value: '3' } });

    expect(screen.queryByLabelText('À la suite')).toBeNull();
    expect(screen.getByLabelText('Aujourd’hui')).toBeChecked();
  });

  // --- Une descente est forcée à « À la suite » : le niveau actuel est gardé jusque-là --------
  it('présélectionne le niveau en cours du vendeur et force « À la suite » pour une descente', async () => {
    renderDetail({
      'GET /admin/sellers/s1/subscriptions': {
        status: 200,
        body: {
          current: { level: 2, state: 'active', ends_at: end, grace_until: null },
          history: [],
          options: [
            {
              level: 1,
              kind: 'downgrade',
              monthly_price_xof: 9_900,
              amount_due_xof: 9_900,
              starts_at: end,
              ends_at: '2027-01-12T10:00:00Z',
            },
            {
              level: 2,
              kind: 'renew',
              monthly_price_xof: 14_900,
              amount_due_xof: 14_900,
              starts_at: end,
              ends_at: null,
            },
          ],
        },
      },
    });

    await screen.findByDisplayValue(/Niveau 2/);
    fireEvent.change(screen.getByDisplayValue(/Niveau 2/), { target: { value: '1' } });

    expect(screen.queryByLabelText('Aujourd’hui')).toBeNull();
    expect(screen.queryByLabelText('À la suite')).toBeNull();
    expect(screen.getByText(/Descente de niveau/)).toBeVisible();
    expect(screen.getByText(/reste actif jusqu.*12 décembre 2026/i)).toBeVisible();
    expect(screen.queryByText(/jours restants/i)).toBeNull();
    expect(screen.queryByText(/sans remboursement/i)).toBeNull();
  });

  // --- Relecture du 08/12 (important 8) : l'historique admin montre aussi « Remplacée » --------
  it('affiche « Remplacée le … » dans l’historique admin pour une période remplacée', async () => {
    renderDetail({
      'GET /admin/sellers/s1/subscriptions': {
        status: 200,
        body: {
          current: { level: 3, state: 'active', ends_at: end, grace_until: null },
          history: [
            {
              level: 1,
              price_xof: 9_900,
              starts_at: '2026-11-06T10:00:00Z',
              ends_at: '2026-12-06T10:00:00Z',
              status: 'replaced',
              replaced_at: '2026-12-06T10:00:00Z',
              created_at: '2026-11-06T10:00:00Z',
              payments: [],
            },
          ],
        },
      },
    });

    await screen.findByDisplayValue(/Niveau 3/);
    expect(await screen.findByText(/Remplacée le 6 décembre 2026/)).toBeVisible();
  });

  // --- Un vendeur coupé (kind="new" pour tout niveau) n'a aucun avertissement -------------------
  it('n’affiche aucun avertissement de changement de niveau pour un vendeur coupé (kind=new)', async () => {
    renderDetail({
      'GET /admin/sellers/s1/subscriptions': {
        status: 200,
        body: {
          // Coupé (DEC-145) : le niveau reste connu, mais l'état n'est ni actif ni en grâce.
          current: { level: 2, state: 'expired', ends_at: end, grace_until: null },
          history: [],
          options: [
            {
              level: 1,
              kind: 'new',
              monthly_price_xof: 9_900,
              amount_due_xof: 9_900,
              starts_at: null,
              ends_at: null,
            },
          ],
        },
      },
    });

    await screen.findByDisplayValue(/Niveau 2/);
    fireEvent.change(screen.getByDisplayValue(/Niveau 2/), { target: { value: '1' } });

    expect(screen.queryByText('Montée immédiate')).toBeNull();
    expect(screen.queryByText('Descente de niveau')).toBeNull();
    expect(screen.getByLabelText('Aujourd’hui')).toBeChecked();
  });

  // --- Relecture I : idem pendant le délai de grâce, rien de payé à perdre ---------------------
  it('n’affiche aucun avertissement pendant le délai de grâce (aucune période active, kind=new)', async () => {
    renderDetail({
      'GET /admin/sellers/s1/subscriptions': {
        status: 200,
        body: {
          // Délai de grâce (DEC-124) : le niveau reste connu mais aucune période payée n'est
          // en cours ; le serveur renvoie donc kind="new" pour tout niveau (rien à perdre).
          current: { level: 2, state: 'grace', ends_at: end, grace_until: '2026-12-11T10:00:00Z' },
          history: [],
          options: [
            {
              level: 1,
              kind: 'new',
              monthly_price_xof: 9_900,
              amount_due_xof: 9_900,
              starts_at: null,
              ends_at: null,
            },
          ],
        },
      },
    });

    await screen.findByDisplayValue(/Niveau 2/);
    fireEvent.change(screen.getByDisplayValue(/Niveau 2/), { target: { value: '1' } });

    expect(screen.queryByText('Montée immédiate')).toBeNull();
    expect(screen.queryByText('Descente de niveau')).toBeNull();
  });
});
