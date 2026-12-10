import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, api, withQuery } from './api';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = 'hestia_csrf=; Max-Age=0; path=/';
});

describe('withQuery', () => {
  it('drops empty filters and encodes the rest', () => {
    expect(
      withQuery('/api/residents', {
        page: 2,
        search: 'ana clara',
        status: undefined,
        empty: '',
        missing: null,
        active: false,
      }),
    ).toBe('/api/residents?page=2&search=ana+clara&active=false');
  });

  it('returns the path unchanged when there are no filters', () => {
    expect(withQuery('/api/notices')).toBe('/api/notices');
  });
});

describe('ApiError', () => {
  it('reads the structured error payload', () => {
    const error = new ApiError(422, {
      error: { code: 'validation_error', message: 'Revise os campos.', fields: ['email'] },
    });
    expect(error.status).toBe(422);
    expect(error.code).toBe('validation_error');
    expect(error.message).toBe('Revise os campos.');
    expect(error.fields).toEqual(['email']);
  });

  it('falls back to a generic message without a body', () => {
    const error = new ApiError(500, null);
    expect(error.code).toBe('unknown_error');
    expect(error.message).toMatch(/não foi possível/i);
    expect(error.fields).toEqual([]);
  });
});

describe('api client', () => {
  it('sends GET requests with credentials and no CSRF header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.get('/api/health')).resolves.toEqual({ ok: true });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe('include');
    expect(init.method).toBe('GET');
    expect(new Headers(init.headers).has('X-CSRF-Token')).toBe(false);
  });

  it('adds the CSRF header from the readable cookie on mutations', async () => {
    document.cookie = 'hestia_csrf=token-value; path=/';
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { id: 'abc' }));
    vi.stubGlobal('fetch', fetchMock);

    await api.post('/api/notices', { title: 'Teste' });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ title: 'Teste' }));
    const headers = new Headers(init.headers);
    expect(headers.get('X-CSRF-Token')).toBe('token-value');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('returns undefined for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(api.delete('/api/vehicles/1')).resolves.toBeUndefined();
  });

  it('throws ApiError with the parsed body on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(404, {
          error: { code: 'not_found', message: 'Recurso não encontrado.', fields: [] },
        }),
      ),
    );

    await expect(api.get('/api/missing')).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
      message: 'Recurso não encontrado.',
    });
  });
});
