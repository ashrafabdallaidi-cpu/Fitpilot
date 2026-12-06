import { beforeEach, describe, expect, it } from 'vitest';
import { savedSession } from './savedSession';

const KEY = 'sb-abc-auth-token';
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } } });
});

describe('the sign-in saved on the phone', () => {
  it('is used when the access token has run out and there is no internet', () => {
    store.set(KEY, JSON.stringify({ access_token: 'old', refresh_token: 'r', expires_at: 1, user: { id: 'u1' } }));
    expect(savedSession(KEY)?.user.id).toBe('u1');
  });
  it('is nothing after signing out, or when it is damaged or incomplete', () => {
    expect(savedSession(KEY)).toBeNull();
    store.set(KEY, '{not json');
    expect(savedSession(KEY)).toBeNull();
    store.set(KEY, JSON.stringify({ access_token: 'x', user: { id: 'u1' } }));
    expect(savedSession(KEY)).toBeNull();
    store.set(KEY, JSON.stringify({ refresh_token: 'r' }));
    expect(savedSession(KEY)).toBeNull();
    expect(savedSession('')).toBeNull();
  });
  it('only reads the key it is given', () => {
    store.set('sb-other-auth-token', JSON.stringify({ refresh_token: 'r', user: { id: 'someone-else' } }));
    expect(savedSession(KEY)).toBeNull();
  });
});
