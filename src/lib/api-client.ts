import { env } from './env';
import { supabase } from './supabase';

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Carries the Spanish message the API already produced, ready to show. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, body: ApiErrorBody['error']) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** On-site capture uses the access link token instead of a session (sprint 3B). */
  accessToken?: string;
}

async function authorizationHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, accessToken, headers, ...rest } = options;

  const response = await fetch(`${env.VITE_API_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { 'x-access-token': accessToken } : await authorizationHeader()),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch(() => {
    throw new ApiError(0, { code: 'network_error', message: 'No pudimos conectarnos con el servidor.' });
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (payload as ApiErrorBody | null)?.error;
    throw new ApiError(response.status, error ?? { code: 'unknown', message: 'Ocurrió un error. Intenta de nuevo.' });
  }

  return (payload as { data: T }).data;
}

/** A file from the API (sprint 6's Excel), with the same session as every other request. */
export async function apiDownload(path: string): Promise<Blob> {
  const response = await fetch(`${env.VITE_API_URL}${path}`, {
    headers: await authorizationHeader(),
  }).catch(() => {
    throw new ApiError(0, {
      code: 'network_error',
      message: 'No pudimos conectarnos con el servidor.',
    });
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(
      response.status,
      payload?.error ?? { code: 'unknown', message: 'Ocurrió un error. Intenta de nuevo.' },
    );
  }
  return response.blob();
}
