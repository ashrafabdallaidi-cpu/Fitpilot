import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { load, save, setStoreUser } from './store';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});
afterEach(() => {
  setStoreUser(null);
  delete (globalThis as { window?: unknown }).window;
});

describe('per-account storage', () => {
  it('keeps each account separate on one phone', () => {
    setStoreUser('anna');
    save('profile', { name: 'Anna' });
    setStoreUser('ben');
    expect(load('profile', null)).toBeNull();
    save('profile', { name: 'Ben' });
    setStoreUser('anna');
    expect(load<{ name: string } | null>('profile', null)?.name).toBe('Anna');
    setStoreUser('ben');
    expect(load<{ name: string } | null>('profile', null)?.name).toBe('Ben');
  });
  it('signals new uploadable data, but not bookkeeping or unrelated keys', () => {
    const target = new EventTarget();
    (globalThis as { window?: unknown }).window = target;
    let fired = 0;
    target.addEventListener('fp-dirty', () => { fired++; });
    save('sets', [1]);
    save('workouts', [1]);
    expect(fired).toBe(2);
    save('sets', [1, 2], true); // the sync's own id bookkeeping
    save('profile', {});
    save('voice', {});
    expect(fired).toBe(2);
  });
});
