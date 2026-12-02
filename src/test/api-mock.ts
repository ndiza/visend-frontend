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
    email: 'awa@example.com',
    seller: {
      full_name: 'Awa Diop',
      phone: '+221770000001',
      legal_status: 'individual',
      status: 'pending_review',
      review_note: '',
      phone_verified: false,
      documents_submitted: false,
      payout_wallet: '',
      email_verified: true,
      payout_set: true,
      ...overrides,
    },
  };
}

export function access(overrides: Record<string, unknown> = {}) {
  return {
    level: 2,
    commission_below_xof: 15_000,
    trial_only: false,
    subscription_state: 'active',
    ends_at: '2026-12-12T10:00:00Z',
    grace_until: '2026-12-15T10:00:00Z',
    can_order: true,
    reason: 'ok',
    renewal_reminder: null,
    can_upgrade: true,
    ...overrides,
  };
}

/** Réponses par défaut de l'espace vendeur (accès, commissions, commandes). */
export function sellerSpace(
  overrides: {
    access?: Record<string, unknown>;
    money?: Record<string, unknown>;
    orders?: unknown[];
    indicators?: Record<string, unknown>;
    notifications?: unknown[];
    announcements?: unknown[];
  } = {},
) {
  return {
    'GET /seller/access': { status: 200, body: access(overrides.access) },
    'GET /seller/notifications': { status: 200, body: overrides.notifications ?? [] },
    'GET /seller/announcements': { status: 200, body: overrides.announcements ?? [] },
    'GET /seller/commissions/summary': {
      status: 200,
      body: {
        due_xof: 12_000,
        paid_xof: 45_500,
        next_due_at: '2026-11-18T15:00:00Z',
        outstanding_charges_xof: 0,
        ...overrides.money,
      },
    },
    'GET /seller/orders/summary': { status: 200, body: overrides.orders ?? [] },
    'GET /seller/commissions/timeline?scale=month': {
      status: 200,
      body: {
        scale: 'month',
        points: [
          { start: '2026-10-01', amount_xof: 4_000, orders: 1 },
          { start: '2026-11-01', amount_xof: 9_500, orders: 2 },
        ],
      },
    },
    'GET /seller/catalog/sections': { status: 200, body: [] },
    'GET /seller/commissions': {
      status: 200,
      body: { count: 0, next: null, previous: null, results: [] },
    },
    'GET /seller/payouts': {
      status: 200,
      body: { count: 0, next: null, previous: null, results: [] },
    },
    'GET /seller/indicators': {
      status: 200,
      body: {
        orders_this_month: 0,
        orders_attempted: 0,
        orders_delivered: 0,
        delivery_success_percent: null,
        last_30_days_attempted: 0,
        last_30_days_delivered: 0,
        last_30_days_success_percent: null,
        subscription_days_left: null,
        sales_this_month_xof: 0,
        commission_this_month_xof: 0,
        orders_trend_percent: null,
        sales_trend_percent: null,
        commission_trend_percent: null,
        ...overrides.indicators,
      },
    },
  };
}
