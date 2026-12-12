import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';

function renderAccount(
  meOverrides: Record<string, unknown> = {},
  routes: Record<string, unknown> = {},
) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: seller(meOverrides) },
    ...sellerSpace({ access: {} }),
    ...routes,
  });
  render(
    <MemoryRouter initialEntries={['/app/compte']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Compte de versement (DEC-158)', () => {
  // --- L3-F-02 : premier compte, pas de parcours en 2 étapes ----------------------------------
  it('L3-F-02 : premier compte (jamais enregistré) : un seul appel, pas de mot de passe ni code', async () => {
    const calls = renderAccount(
      { payout_set: false, payout_wallet: '' },
      { 'PUT /seller/payout-account': { status: 200, body: seller({ payout_set: true }) } },
    );

    await screen.findByText('Recevoir mes commissions');
    expect(screen.queryByLabelText(/Mot de passe/i)).toBeNull();
    fireEvent.change(screen.getByLabelText('Numéro du compte'), {
      target: { value: '77 000 00 02' },
    });
    fireEvent.change(screen.getByLabelText('Nom du titulaire'), {
      target: { value: 'Awa Diop' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer le compte/ }));

    await vi.waitFor(() =>
      expect(calls.some((c) => c.key === 'PUT /seller/payout-account')).toBe(true),
    );
    expect(calls.some((c) => c.key.includes('payout-account/change'))).toBe(false);
  });

  // --- L3-F-01 : compte déjà enregistré : mot de passe, puis code ------------------------------
  it('L3-F-01 : un compte existant demande le mot de passe avant le code', async () => {
    renderAccount(
      { payout_set: true, payout_wallet: 'wave' },
      {
        'POST /seller/payout-account/change': {
          status: 202,
          body: {
            changed: true,
            email_hint: 'a•••@gmail.com',
            expires_at: null,
            resend_after_seconds: 60,
          },
        },
      },
    );

    await screen.findByText('Recevoir mes commissions');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier le compte' }));
    fireEvent.change(screen.getByLabelText('Numéro du compte'), {
      target: { value: '77 000 00 09' },
    });
    fireEvent.change(screen.getByLabelText('Nom du titulaire'), {
      target: { value: 'Awa D. Diop' },
    });

    // Étape 1 : mot de passe, pas encore de code.
    expect(screen.getByLabelText(/Mot de passe/i)).toBeVisible();
    expect(screen.queryByText(/Saisissez le code reçu/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Mot de passe/i), { target: { value: 'Mdp-test-123' } });
    fireEvent.click(screen.getByRole('button', { name: /Continuer|Enregistrer/i }));

    // Étape 2 : code envoyé à l'adresse masquée.
    expect(
      await screen.findByText(/Saisissez le code reçu à l.adresse a•••@gmail.com/i),
    ).toBeVisible();
  });

  // --- L3-F-03 : mot de passe incorrect --------------------------------------------------------
  it('L3-F-03 : un mot de passe incorrect est affiché, sans passer à l’étape du code', async () => {
    renderAccount(
      { payout_set: true, payout_wallet: 'wave' },
      { 'POST /seller/payout-account/change': apiError(400, 'invalid_password') },
    );

    await screen.findByText('Recevoir mes commissions');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier le compte' }));
    fireEvent.change(screen.getByLabelText('Numéro du compte'), {
      target: { value: '77 000 00 09' },
    });
    fireEvent.change(screen.getByLabelText('Nom du titulaire'), {
      target: { value: 'Awa D. Diop' },
    });
    fireEvent.change(screen.getByLabelText(/Mot de passe/i), { target: { value: 'mauvais' } });
    fireEvent.click(screen.getByRole('button', { name: /Continuer|Enregistrer/i }));

    expect(await screen.findByText('Mot de passe incorrect.')).toBeVisible();
    expect(screen.queryByText(/Saisissez le code reçu/i)).toBeNull();
  });

  // --- L3-F-06 : mention « en attente de vérification » ---------------------------------------
  // Relecture (DEC-158) : reprend le libellé exact de la décision, « en attente de
  // vérification jusqu'au … », pas une reformulation.
  it('L3-F-06 : affiche le blocage de 72 h quand payout_hold_until est dans le futur', async () => {
    renderAccount({
      payout_set: true,
      payout_wallet: 'wave',
      payout_hold_until: new Date(Date.now() + 48 * 3600e3).toISOString(),
    });

    await screen.findByText('Recevoir mes commissions');
    expect(screen.getByText(/en attente de vérification jusqu’au/i)).toBeVisible();
  });

  /** Amène le formulaire jusqu'à l'étape du code (mot de passe accepté par le serveur). */
  async function reachCodeStep() {
    await screen.findByText('Recevoir mes commissions');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier le compte' }));
    fireEvent.change(screen.getByLabelText('Numéro du compte'), {
      target: { value: '77 000 00 09' },
    });
    fireEvent.change(screen.getByLabelText('Nom du titulaire'), {
      target: { value: 'Awa D. Diop' },
    });
    fireEvent.change(screen.getByLabelText(/Mot de passe/i), { target: { value: 'Mdp-test-123' } });
    fireEvent.click(screen.getByRole('button', { name: /Continuer|Enregistrer/i }));
    await screen.findByText(/Saisissez le code reçu/i);
  }

  // --- L3-F-04 : code faux : message d'erreur, essais restants, reste à l'étape du code --------
  it('L3-F-04 : un code faux affiche l’erreur et les essais restants, sans quitter l’étape', async () => {
    renderAccount(
      { payout_set: true, payout_wallet: 'wave' },
      {
        'POST /seller/payout-account/change': {
          status: 202,
          body: {
            changed: true,
            email_hint: 'a•••@gmail.com',
            expires_at: null,
            resend_after_seconds: 60,
          },
        },
        'POST /seller/payout-account/change/confirm': apiError(400, 'invalid_code', {
          attempts_left: 4,
        }),
      },
    );
    await reachCodeStep();

    fireEvent.change(screen.getByLabelText('Code reçu par e-mail'), {
      target: { value: '000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer le code' }));

    expect(await screen.findByText('Code incorrect.')).toBeVisible();
    expect(screen.getByText('Essais restants : 4.')).toBeVisible();
    expect(screen.getByLabelText('Code reçu par e-mail')).toBeVisible();
  });

  // --- L3-F-05 : renvoi du code après le délai -------------------------------------------------
  it('L3-F-05 : le renvoi est désactivé puis redevient possible après le délai', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const calls = renderAccount(
        { payout_set: true, payout_wallet: 'wave' },
        {
          'POST /seller/payout-account/change': {
            status: 202,
            body: {
              changed: true,
              email_hint: 'a•••@gmail.com',
              expires_at: null,
              resend_after_seconds: 2,
            },
          },
          'POST /seller/payout-account/change/resend': {
            status: 202,
            body: {
              changed: true,
              email_hint: 'a•••@gmail.com',
              expires_at: null,
              resend_after_seconds: 2,
            },
          },
        },
      );
      await reachCodeStep();

      const resendButton = screen.getByRole('button', { name: /Renvoyer le code/ });
      expect(resendButton).toBeDisabled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2100);
      });
      expect(resendButton).not.toBeDisabled();

      fireEvent.click(resendButton);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(calls.some((c) => c.key === 'POST /seller/payout-account/change/resend')).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  // --- Relecture du 08/12 (important 11) : toujours pouvoir sortir sans attendre un e-mail -----
  it('un bouton « Annuler » ramène à l’affichage du compte, au formulaire', async () => {
    renderAccount({ payout_set: true, payout_wallet: 'wave' });

    await screen.findByText('Recevoir mes commissions');
    fireEvent.click(screen.getByRole('button', { name: 'Modifier le compte' }));
    expect(screen.getByLabelText(/Mot de passe/i)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByLabelText(/Mot de passe/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Modifier le compte' })).toBeVisible();
  });

  it('un bouton « Annuler » ramène à l’affichage du compte, à l’étape du code', async () => {
    renderAccount(
      { payout_set: true, payout_wallet: 'wave' },
      {
        'POST /seller/payout-account/change': {
          status: 202,
          body: {
            changed: true,
            email_hint: 'a•••@gmail.com',
            expires_at: '2026-12-06T12:15:00Z',
            resend_after_seconds: 60,
          },
        },
      },
    );
    await reachCodeStep();
    expect(screen.getByLabelText('Code reçu par e-mail')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByText(/Saisissez le code reçu/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Modifier le compte' })).toBeVisible();
  });

  // --- Relecture du 08/12 (important 12 / mineur 9) : heure d'expiration du code ---------------
  it('affiche l’heure d’expiration du code', async () => {
    renderAccount(
      { payout_set: true, payout_wallet: 'wave' },
      {
        'POST /seller/payout-account/change': {
          status: 202,
          body: {
            changed: true,
            email_hint: 'a•••@gmail.com',
            expires_at: '2026-12-06T12:15:00Z',
            resend_after_seconds: 60,
          },
        },
      },
    );
    await reachCodeStep();

    expect(screen.getByText(/Code valable jusqu.à/i)).toBeVisible();
    expect(screen.getByLabelText('Code reçu par e-mail')).toHaveAttribute(
      'autocomplete',
      'one-time-code',
    );
    expect(screen.getByLabelText('Code reçu par e-mail')).toHaveAttribute('maxlength', '6');
  });
});
