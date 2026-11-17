import { vi } from 'vitest';

type Reply = { status: number; body?: unknown };
type Handler = (init: RequestInit) => Reply;

/**
 * Remplace fetch par des réponses choisies par le test, selon « MÉTHODE /chemin ».
 * Renvoie la liste des appels reçus pour vérifier ce que l'écran envoie.
 */
export function mockApi(routes: Record<string, Reply | Handler>) {
  const calls: { key: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? 'GET'} ${url.replace('/api/v1', '')}`;
      calls.push({ key, init });
      const route = routes[key];
      const reply: Reply = typeof route === 'function' ? route(init) : (route ?? { status: 404 });
      const body = reply.body === undefined ? null : JSON.stringify(reply.body);
      return Promise.resolve(
        new Response(reply.status === 204 ? null : body, {
          status: reply.status,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }),
  );
  return calls;
}

export const apiError = (status: number, code: string, details: Record<string, unknown> = {}) => ({
  status,
  body: { error: { code, message: code, details, request_id: 'test' } },
});

export function seller(overrides: Record<string, unknown> = {}) {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    role: 'seller',
    username: '+221770000001',
    seller: {
      full_name: 'Awa Diop',
      phone: '+221770000001',
      legal_status: 'individual',
      status: 'pending_review',
      review_note: '',
      phone_verified: false,
      documents_submitted: false,
      payout_wallet: '',
      ...overrides,
    },
  };
}
