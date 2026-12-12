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

describe('Changement de niveau (DEC-161) : plus de montée au prorata', () => {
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
              amount_due_xof: 19_900,
              starts_at: null,
              ends_at: null,
              lost_until: end,
            },
          ],
        },
      },
    };
  }

  // --- L2-F-05 : l'option « Montée de niveau » (prorata) a disparu -----------------------------
  it('L2-F-05 : aucune option « Montée de niveau » dans les choix de début', async () => {
    renderDetail(withCurrentLevel1());
    await screen.findByDisplayValue(/Niveau 1/);

    expect(screen.queryByLabelText('Montée de niveau')).toBeNull();
    expect(screen.queryByText(/Montée de niveau/)).toBeNull();
  });

  // --- L2-F-06 : le début est forcé à « aujourd'hui » dès qu'un niveau différent est choisi ----
  it('L2-F-06 : choisir un niveau différent force le début à aujourd’hui', async () => {
    renderDetail(withCurrentLevel1());
    await screen.findByDisplayValue(/Niveau 1/);

    fireEvent.change(screen.getByDisplayValue(/Niveau 1/), { target: { value: '3' } });

    expect(screen.queryByLabelText('À la suite')).toBeNull();
    expect(screen.getByLabelText(/Aujourd.hui/i)).toBeChecked();
  });

  // --- L2-F-07 : récapitulatif « jours perdus » avant validation -------------------------------
  it('L2-F-07 : affiche « jours restants perdus » avant de valider un changement de niveau', async () => {
    renderDetail(withCurrentLevel1());
    await screen.findByDisplayValue(/Niveau 1/);

    fireEvent.change(screen.getByDisplayValue(/Niveau 1/), { target: { value: '3' } });

    expect(screen.getByText(/jours restants du niveau actuel sont perdus/i)).toBeVisible();
  });

  // --- Relecture du 08/12 (bloquant 3) : le niveau en cours est présélectionné, jamais le
  // Niveau 1 par défaut (qui déclenchait une descente accidentelle sans retour possible). ------
  it('présélectionne le niveau en cours du vendeur (jamais une descente par défaut)', async () => {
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
              starts_at: null,
              ends_at: null,
              lost_until: end,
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
    expect(screen.queryByText(/jours restants du niveau actuel sont perdus/i)).toBeNull();
    expect(screen.getByLabelText('À la suite')).toBeInTheDocument();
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

  // --- Relecture du 08/12 (aller-retour 2, important 3) : rien à perdre pour un vendeur coupé --
  it('n’avertit pas de « jours perdus » pour un vendeur coupé (rien à perdre)', async () => {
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

    expect(screen.queryByText('Changement de niveau')).toBeNull();
    expect(screen.queryByText(/jours restants du niveau actuel sont perdus/i)).toBeNull();
  });

  // --- Relecture I : idem pendant le délai de grâce, rien de payé à perdre ---------------------
  it('n’avertit pas de « jours perdus » pendant le délai de grâce (aucune période active, kind=new)', async () => {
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

    expect(screen.queryByText('Changement de niveau')).toBeNull();
    expect(screen.queryByText(/jours restants du niveau actuel sont perdus/i)).toBeNull();
  });
});
