import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../../app/routes';
import { mockApi } from '../../../test/api-mock';

/**
 * Plan de test lot L4 (DEC-163) : bloc contestation et réponse sur la fiche vendeur admin.
 * `SellerDetailPage.tsx` n'affiche pas encore `appeal` : ces tests échouent tant que le lot L4
 * n'est pas codé (conception §3.5 : `GET admin/sellers/<id>` ajoute `appeal`).
 */

const BASE_SELLER = {
  id: 's1',
  full_name: 'Awa Diop',
  phone: '+221770000001',
  legal_status: 'individual',
  status: 'suspended',
  review_note: 'Trop de refus',
  phone_verified: true,
  documents_submitted: true,
  created_at: '2026-11-17T10:00:00Z',
  ninea: '',
  payout: {
    wallet: 'wave',
    phone: '+221770000001',
    account_name: 'Awa Diop',
    changed_at: null,
    hold_until: null,
  },
  subscription: { level: 1, state: 'active', ends_at: '2027-01-01T00:00:00Z' },
  refusals: {},
};

function renderDetail(appeal: Record<string, unknown> | null) {
  mockApi({
    'GET /auth/me': { status: 200, body: { id: 'a', role: 'admin', username: 'fondateur' } },
    'GET /admin/sellers/s1': { status: 200, body: { ...BASE_SELLER, appeal } },
    'GET /admin/sellers/s1/journal': { status: 200, body: [] },
    'GET /admin/plans': { status: 200, body: [] },
    'GET /admin/sellers/s1/subscriptions': {
      status: 200,
      body: {
        current: { level: 1, state: 'active', ends_at: null, grace_until: null },
        history: [],
      },
    },
  });
  render(
    <MemoryRouter initialEntries={['/admin/vendeurs/s1']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('L4-F-20 : fiche vendeur admin, bloc contestation', () => {
  it('affiche la contestation, la date limite et le formulaire de réponse', async () => {
    renderDetail({
      id: 'ap1',
      text: 'Je conteste la suspension.',
      created_at: '2026-12-10T10:00:00Z',
      respond_by: '2026-12-17T10:00:00Z',
      status: 'pending',
      response: '',
      responded_at: null,
      overdue: false,
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Awa Diop' })).toBeVisible();
    expect(screen.getByText('Je conteste la suspension.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Suspension levée' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Suspension maintenue' })).toBeVisible();
    expect(screen.getByLabelText('Votre réponse')).toBeVisible();
  });
});

describe('L4-F-21 : étiquette « en retard » en texte', () => {
  it('affiche le texte « en retard », pas seulement une couleur', async () => {
    renderDetail({
      id: 'ap1',
      text: 'Je conteste.',
      created_at: '2026-12-01T10:00:00Z',
      respond_by: '2026-12-08T10:00:00Z',
      status: 'pending',
      response: '',
      responded_at: null,
      overdue: true,
    });

    expect(await screen.findByText(/en retard/i)).toBeVisible();
  });
});

// Relecture : `appeal: null` (vendeur suspendu de nouveau sans nouvelle contestation, ou
// jamais suspendu) ne doit ni faire planter l'écran ni afficher de bloc contestation.
describe('Relecture : fiche vendeur admin sans contestation en cours (`appeal: null`)', () => {
  it('aucun bloc contestation, aucune erreur, le reste de la fiche reste affiché', async () => {
    renderDetail(null);

    expect(await screen.findByRole('heading', { level: 1, name: 'Awa Diop' })).toBeVisible();
    expect(screen.queryByText(/Contestation de la suspension/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Suspension levée' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Suspension maintenue' })).toBeNull();
    expect(screen.queryByLabelText('Votre réponse')).toBeNull();
  });
});
