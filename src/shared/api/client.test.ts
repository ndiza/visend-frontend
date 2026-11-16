import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiFetch, readCookie } from './client';

function mockFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
});

describe('readCookie', () => {
  it('lit un cookie existant', () => {
    expect(readCookie('csrftoken', 'a=1; csrftoken=abc%3D; b=2')).toBe('abc=');
  });

  it('renvoie null si le cookie est absent', () => {
    expect(readCookie('csrftoken', 'a=1')).toBeNull();
  });
});

describe('apiFetch', () => {
  it('envoie la requête en même origine avec le cookie de session', async () => {
    const fetchMock = mockFetch(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const data = await apiFetch<{ ok: boolean }>('/ping');

    expect(data).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/ping');
    expect(init.credentials).toBe('same-origin');
    expect(new Headers(init.headers).has('X-CSRFToken')).toBe(false);
  });

  it('ajoute le jeton CSRF sur une méthode qui modifie des données', async () => {
    document.cookie = 'csrftoken=jeton-test';
    const fetchMock = mockFetch(new Response(null, { status: 204 }));

    await apiFetch('/orders', { method: 'POST', body: '{}' });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('X-CSRFToken')).toBe('jeton-test');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('convertit le format d’erreur standard en ApiError', async () => {
    mockFetch(
      new Response(
        JSON.stringify({
          error: {
            code: 'product_not_found',
            message: 'Produit introuvable.',
            details: {},
            request_id: 'req-1',
          },
        }),
        { status: 404 },
      ),
    );

    const promise = apiFetch('/seller/products/x');

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 404,
      code: 'product_not_found',
      requestId: 'req-1',
    });
  });

  it('produit une erreur générique si la réponse n’est pas du JSON', async () => {
    mockFetch(new Response('Bad Gateway', { status: 502 }));

    await expect(apiFetch('/x')).rejects.toMatchObject({ status: 502, code: 'unknown_error' });
  });
});
