import { afterEach, describe, expect, it, vi } from 'vitest';
import { isNetworkError, isOffline, liveSession } from './network';

afterEach(() => vi.unstubAllGlobals());

describe('network helpers', () => {
  it('recognises errors that just mean no connection', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkError(new Error('Load failed'))).toBe(true);
    expect(isNetworkError(new DOMException('This operation was aborted', 'AbortError'))).toBe(true);
    expect(isNetworkError('nutrition_logs: TypeError: Failed to fetch')).toBe(true);
    const retry = new Error('x'); retry.name = 'AuthRetryableFetchError';
    expect(isNetworkError(retry)).toBe(true);
  });
  it('does not hide real faults', () => {
    expect(isNetworkError(new Error('new row violates row-level security policy'))).toBe(false);
    expect(isNetworkError(new Error('canceling statement due to statement timeout'))).toBe(false);
    expect(isNetworkError(null)).toBe(false);
  });
  it('knows when the phone is offline', () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(isOffline()).toBe(true);
    vi.stubGlobal('navigator', { onLine: true });
    expect(isOffline()).toBe(false);
  });
  it('needs a live sign-in, not just a saved one', async () => {
    const sb = (session: unknown, boom = false) => ({ auth: { getSession: () => (boom ? Promise.reject(new Error('x')) : Promise.resolve({ data: { session } })) } }) as never;
    expect(await liveSession(sb({ user: { id: 'u' } }))).toBe(true);
    expect(await liveSession(sb(null))).toBe(false);
    expect(await liveSession(sb(null, true))).toBe(false);
  });
});
