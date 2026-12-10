/**
 * Thin fetch wrapper for the Héstia API.
 *
 * Security notes:
 * - The session lives in an HttpOnly cookie, so JavaScript never sees the JWT.
 * - Mutating requests carry the double-submit CSRF token from the readable
 *   `hestia_csrf` cookie in the `X-CSRF-Token` header.
 * - Requests always opt into credentials so the cookie is sent even when the
 *   frontend is served from a different subdomain.
 */

import type { ApiErrorBody } from '@/types';

export const CSRF_COOKIE = 'hestia_csrf';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fields: string[];

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.error.message ?? 'Não foi possível concluir a solicitação.');
    this.name = 'ApiError';
    this.code = body?.error.code ?? 'unknown_error';
    this.status = status;
    this.fields = body?.error.fields ?? [];
  }
}

let csrfToken: string | null = null;

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const entry = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

/** Fetch a fresh CSRF pair. Safe to call repeatedly. */
export async function refreshCsrf(): Promise<string> {
  const response = await fetch('/api/auth/csrf', { credentials: 'include', cache: 'no-store' });
  if (!response.ok) {
    throw new ApiError(response.status, null);
  }
  const body = (await response.json()) as { csrf_token: string };
  csrfToken = body.csrf_token;
  return body.csrf_token;
}

/** Allow the auth provider to sync the token after login/me responses. */
export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

async function ensureCsrf(): Promise<string> {
  const cookie = readCookie(CSRF_COOKIE);
  if (cookie) {
    csrfToken = cookie;
    return cookie;
  }
  if (csrfToken) {
    return csrfToken;
  }
  return refreshCsrf();
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers = new Headers({ Accept: 'application/json' });

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (method !== 'GET') {
    headers.set('X-CSRF-Token', await ensureCsrf());
  }

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'include',
    signal: options.signal,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, payload as ApiErrorBody | null);
  }
  return payload as T;
}

export type QueryValue = string | number | boolean | null | undefined;

/** Build a query string while dropping empty filters. */
export function withQuery(path: string, params: Record<string, QueryValue> | object = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
