import { ApiError } from './api-client';

/// What to tell the user when a request fails: the API's own Spanish message when there is one.
export function requestErrorMessage(error: unknown): string | null {
  if (!error) return null;
  return error instanceof ApiError ? error.message : 'Ocurrió un error. Intenta de nuevo.';
}
