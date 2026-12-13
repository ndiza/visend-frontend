import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';

/**
 * Plan de test lot L4 (DEC-163) : bannière de suspension et formulaire de contestation sur
 * l'accueil vendeur. `HomeBanner.tsx` ne lit pas encore `GET /seller/suspension-appeal` et
 * n'affiche ni le nouveau texte ni le bouton « Contester la suspension » : tous les cas
 * ci-dessous échouent tant que le lot L4 n'est pas codé.
 */

const suspended = (overrides: Record<string, unknown> = {}) =>
  seller({
    phone_verified: true,
    documents_submitted: true,
    status: 'suspended',
    review_note: 'Trop de refus',
    ...overrides,
  });

function renderHome(appeal: Record<string, unknown> | null, me = suspended()) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: me },
    ...sellerSpace({ access: { can_order: false, reason: 'account_suspended', level: null } }),
    'GET /seller/suspension-appeal': {
      status: 200,
      body: {
        suspended: true,
        reason: 'Trop de refus',
        suspended_at: '2026-12-10T09:00:00Z',
        can_appeal: appeal === null,
        current: appeal,
      },
    },
    'POST /seller/suspension-appeal': {
      status: 201,
      body: {
        id: 'ap1',
        text: 'Mon explication',
        created_at: '2026-12-13T10:00:00Z',
        respond_by: '2026-12-18T10:00:00Z',
        status: 'pending',
        response: '',
        responded_at: null,
        overdue: false,
      },
    },
  });
  render(
    <MemoryRouter initialEntries={['/app']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('L4-F-14 : bannière de suspension', () => {
  it('affiche le motif, les commissions gelées, et les boutons attendus', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderHome(null);

    expect(
      await screen.findByText(
        'Votre compte est suspendu. Motif : Trop de refus. Vos commissions sont gelées.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Contester la suspension' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  });
});

describe('L4-F-15, L4-F-16 : formulaire de contestation', () => {
  it('L4-F-15 : soumet le texte et affiche la confirmation avec la date limite', async () => {
    const calls = renderHome(null);
    fireEvent.click(await screen.findByRole('button', { name: 'Contester la suspension' }));

    fireEvent.change(screen.getByLabelText('Expliquez votre situation'), {
      target: { value: 'Mon explication' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(
      await screen.findByText(/Demande envoyée\. Réponse sous 5 jours ouvrés, au plus tard le/),
    ).toBeVisible();
    const sent = calls.find((c) => c.key === 'POST /seller/suspension-appeal');
    expect(sent).toBeDefined();
  });

  it('L4-F-16 : texte obligatoire, aucun appel réseau sans texte', async () => {
    const calls = renderHome(null);
    fireEvent.click(await screen.findByRole('button', { name: 'Contester la suspension' }));

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));

    expect(await screen.findByText(/obligatoire/i)).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /seller/suspension-appeal')).toBe(false);
  });
});

describe('L4-F-17 : contestation déjà en cours', () => {
  it('remplace le bouton par l’état « en cours », non cliquable', async () => {
    renderHome({
      id: 'ap1',
      text: 'Déjà envoyé',
      created_at: '2026-12-12T10:00:00Z',
      respond_by: '2026-12-17T10:00:00Z',
      status: 'pending',
      response: '',
      responded_at: null,
      overdue: false,
    });

    expect(await screen.findByText(/Contestation en cours, réponse au plus tard le/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Contester la suspension' })).toBeNull();
  });
});

describe('L4-F-18 : réponse affichée au vendeur', () => {
  it('montre le texte de la réponse de l’admin', async () => {
    renderHome({
      id: 'ap1',
      text: 'Ma contestation',
      created_at: '2026-12-10T10:00:00Z',
      respond_by: '2026-12-15T10:00:00Z',
      status: 'lifted',
      response: 'Vous avez raison, votre compte est réactivé.',
      responded_at: '2026-12-13T10:00:00Z',
      overdue: false,
    });

    expect(await screen.findByText('Vous avez raison, votre compte est réactivé.')).toBeVisible();
  });
});

describe('L4-F-19 : historique en lecture seule pour un vendeur suspendu', () => {
  it('aucune action d’écriture proposée (pas de « Nouvelle commande »)', async () => {
    renderHome(null);
    await screen.findByText(/Votre compte est suspendu\. Motif :/);

    expect(screen.queryByRole('link', { name: 'Nouvelle commande' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nouvelle commande' })).toBeNull();
  });
});

describe('L4-F-25 : accessibilité de la bannière de suspension', () => {
  it('la bannière est annoncée par un texte, pas seulement par une couleur', async () => {
    renderHome(null);
    const banner = await screen.findByText(/Votre compte est suspendu\. Motif :/);
    // Le conteneur porte un rôle d'alerte (lu par un lecteur d'écran), pas une simple couleur.
    expect(banner.closest('[role="alert"], [role="status"]')).not.toBeNull();
  });
});

// Relecture : `current` ne doit jamais bloquer une nouvelle contestation quand `can_appeal`
// est vrai (après « maintenue », ou après une nouvelle suspension qui suit une levée). Le
// serveur corrigé (DEC-163) ne renvoie plus la contestation d'une AUTRE suspension dans
// `current` ; mais l'écran doit rester correct même si une réponse encore pertinente
// accompagne `can_appeal: true` (ex. juste après « maintenue », avant de recontester).
describe('Relecture : contestation après « maintenue » ou après une nouvelle suspension', () => {
  it('« maintenue » puis nouvelle contestation : la réponse ET le bouton sont visibles ensemble', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: suspended() },
      ...sellerSpace({ access: { can_order: false, reason: 'account_suspended', level: null } }),
      'GET /seller/suspension-appeal': {
        status: 200,
        body: {
          suspended: true,
          reason: 'Trop de refus',
          suspended_at: '2026-12-10T09:00:00Z',
          can_appeal: true,
          current: {
            id: 'ap1',
            text: 'Première contestation',
            created_at: '2026-12-10T10:00:00Z',
            respond_by: '2026-12-15T10:00:00Z',
            status: 'upheld',
            response: 'Suspension maintenue.',
            responded_at: '2026-12-13T10:00:00Z',
            overdue: false,
          },
        },
      },
    });
    render(
      <MemoryRouter initialEntries={['/app']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Suspension maintenue.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Contester la suspension' })).toBeVisible();
  });

  it('nouvelle suspension après une levée : aucune ancienne réponse, bouton disponible', async () => {
    renderHome(null); // le serveur ne renvoie plus l'ancienne contestation « levée »

    await screen.findByText(/Votre compte est suspendu\. Motif :/);

    expect(screen.queryByText(/réactivé/i)).toBeNull();
    expect(screen.getByRole('button', { name: 'Contester la suspension' })).toBeVisible();
  });
});

describe('Chargement : erreur de l’état de contestation', () => {
  it('ne bloque pas l’accueil si `GET /seller/suspension-appeal` échoue', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: suspended() },
      ...sellerSpace({ access: { can_order: false, reason: 'account_suspended', level: null } }),
      'GET /seller/suspension-appeal': apiError(500, 'server_error'),
    });
    render(
      <MemoryRouter initialEntries={['/app']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Compte suspendu')).toBeVisible();
  });
});
