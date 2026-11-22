import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { mockApi, seller, sellerSpace } from '../../test/api-mock';

const NOTIFICATIONS = [
  {
    id: 12,
    kind: 'payout',
    title: 'Versement envoyé',
    link: '/app/commissions',
    amount_xof: 12_000,
    created_at: '2026-11-20T10:00:00Z',
  },
  {
    id: 11,
    kind: 'order',
    title: 'Commande AB12CD : Livrée',
    link: '/app/commandes/o1',
    amount_xof: null,
    created_at: '2026-11-19T10:00:00Z',
  },
];

function renderAt(path: string) {
  mockApi({
    'GET /auth/me': {
      status: 200,
      body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
    },
    ...sellerSpace({ notifications: NOTIFICATIONS }),
  });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe('Cloche de notifications', () => {
  it('compte les nouvelles, les liste avec leur lien, puis les marque vues', async () => {
    renderAt('/app/commissions');
    const bell = await screen.findByRole('button', { name: 'Notifications, 2 nouvelles' });

    fireEvent.click(bell);
    const panel = screen.getByRole('region', { name: 'Notifications' });
    expect(
      within(panel).getByRole('link', { name: /Versement envoyé : 12\s000\sF/ }),
    ).toHaveAttribute('href', '/app/commissions');
    expect(within(panel).getByRole('link', { name: /Commande AB12CD : Livrée/ })).toHaveAttribute(
      'href',
      '/app/commandes/o1',
    );
    // Ouvrir la cloche marque tout comme vu.
    expect(screen.getByRole('button', { name: 'Notifications' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });
});

describe('Centre d’aide', () => {
  it('cherche dans les questions et propose WhatsApp', async () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221770000000');
    renderAt('/app/aide');
    expect(await screen.findByRole('heading', { name: 'Aide' })).toBeVisible();
    expect(screen.getByText('Comment est versée ma commission ?')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Rechercher dans l’aide'), {
      target: { value: 'COMMISSION' },
    });
    expect(screen.getByText('Comment est versée ma commission ?')).toBeVisible();
    expect(screen.queryByText('Puis-je changer de niveau ?')).toBeNull();

    fireEvent.change(screen.getByLabelText('Rechercher dans l’aide'), {
      target: { value: 'zzzz' },
    });
    expect(screen.getByText(/Aucune réponse trouvée/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Écrire sur WhatsApp' })).toBeVisible();
  });
});
