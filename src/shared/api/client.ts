/**
 * Client HTTP minimal de l'API Access Digital Groupe.
 *
 * - Même origine + cookie de session (ADR-0006) : `credentials: 'same-origin'`.
 * - En-tête X-CSRFToken sur les méthodes qui modifient des données.
 * - Erreurs converties à partir du format standard (docs/api/api-standards.md §6).
 * Les types des endpoints seront générés depuis openapi.yaml (ADR-0011) en Phase 4.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;
  readonly requestId: string | null;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown>,
    requestId: string | null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export function readCookie(name: string, cookieString: string = document.cookie): string | null {
  for (const part of cookieString.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
    request_id?: string | null;
  };
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  // FormData (envoi de fichier) : le navigateur fixe lui-même le Content-Type et sa frontière.
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (init.body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!SAFE_METHODS.has(method)) {
    const csrfToken = readCookie('csrftoken');
    if (csrfToken) {
      headers.set('X-CSRFToken', csrfToken);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'same-origin',
  });

  if (response.status === 204) {
    announceSuccess(method, path);
    return undefined as T;
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as ErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'unknown_error',
      error?.message ?? 'Une erreur est survenue.',
      error?.details ?? {},
      error?.request_id ?? response.headers.get('X-Request-ID'),
    );
  }
  announceSuccess(method, path);
  return body as T;
}

/**
 * Une écriture réussie (POST, PATCH, PUT, DELETE) est annoncée à l'écran : la notification
 * « c'est enregistré » (shared/ui/Toaster) traduit la route en message.
 */
function announceSuccess(method: string, path: string) {
  if (SAFE_METHODS.has(method) || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('visend:saved', { detail: { method, path } }));
}
