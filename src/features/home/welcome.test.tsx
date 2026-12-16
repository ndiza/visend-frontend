import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const me = seller({ phone_verified: true, documents_submitted: true, status: 'approved' });

function renderHome(showWelcome: boolean) {
  const calls = mockApi({
    'GET /auth/me': { status: 200, body: me },
    ...sellerSpace({
      access: {
        show_welcome: showWelcome,
        subscription_state: 'active',
        level: 2,
        ends_at: '2026-12-26T10:00:00Z',
      },
    }),
    'POST /seller/welcome/seen': { status: 204 },
  });
  render(
    <MemoryRouter initialEntries={['/app']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return calls;
}

describe('Bienvenue au premier abonnement (DEC-157)', () => {
  it('félicite le vendeur, annonce les formations et se ferme une fois pour toutes', async () => {
    const calls = renderHome(true);

    expect(
      await screen.findByRole('heading', { name: /votre abonnement Niveau 2 est activé/ }),
    ).toBeVisible();
    expect(screen.getByText(/sans limite de commandes et sans frais par commande/)).toBeVisible();
    expect(screen.getByText('Vos formations sont aussi disponibles dès maintenant.')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir mes formations' })).toHaveAttribute(
      'href',
      '/app/formations',
    );

    fireEvent.click(screen.getByRole('button', { name: 'C’est parti' }));
    await vi.waitFor(() =>
      expect(calls.some((c) => c.key === 'POST /seller/welcome/seen')).toBe(true),
    );
  });

  // --- L1-F-09 (DEC-160) : mention complète des frais, sans « bénéfice » -----------------------
  // DEC-173 : Access Digital Groupe paie tous les retours, plus de mention de retenue sur refus.
  it('L1-F-09 : affiche la mention complète des frais par commande, sans retenue sur les refus', async () => {
    renderHome(true);

    expect(
      await screen.findByText(/sans limite de commandes et sans frais par commande/),
    ).toBeVisible();
    expect(screen.getByText(/hors abonnement mensuel/)).toBeVisible();
    expect(
      screen.getByText(/pris en charge par Access Digital Groupe, sans frais pour vous/),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(/b[ée]n[ée]fice/i);
    expect(document.body.textContent ?? '').not.toMatch(/retenue|voir conditions/i);
  });

  it('ne s’affiche pas quand le serveur ne le demande pas', async () => {
    renderHome(false);
    await screen.findAllByText(/Bonjour/);
    expect(screen.queryByText(/est activé/)).toBeNull();
  });
});
