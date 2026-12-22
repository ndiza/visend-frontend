import { ApiError } from '../api/client';

/**
 * Relecture du 22/12 (B-7) : pour une erreur de validation (400), DRF renvoie un message
 * générique (« Requête invalide. ») mais détaille le champ en cause dans `details`
 * (ex. `{ "title": ["Ce champ ne peut être vide."] }`). On préfère ce détail quand il existe.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback;
  return firstFieldError(err.details) ?? err.message ?? fallback;
}

function firstFieldError(details: Record<string, unknown>): string | null {
  for (const value of Object.values(details)) {
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  }
  return null;
}
