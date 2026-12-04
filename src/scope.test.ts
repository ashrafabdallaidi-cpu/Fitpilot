import { beforeEach, describe, expect, it } from 'vitest';
import { adoptLegacyData, load, save, setStoreScope } from './store';

let m: Map<string, string>;
beforeEach(() => {
  m = new Map<string, string>();
  setStoreScope(null);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); },
      key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; },
    },
  });
});

describe('storage per account', () => {
  it('keeps two accounts on one phone apart', () => {
    setStoreScope('a'); save('profile', { name: 'A' });
    setStoreScope('b');
    expect(load('profile', null)).toBeNull();
    save('profile', { name: 'B' });
    setStoreScope('a');
    expect(load('profile', null)).toEqual({ name: 'A' });
    setStoreScope(null);
    expect(load('profile', null)).toBeNull();
  });
  it('gives data from older builds to the first account that signs in, once', () => {
    save('sets', [1, 2, 3]); save('profile', { name: 'Owner' }); // unscoped, as older builds saved it
    adoptLegacyData('owner');
    setStoreScope('owner');
    expect(load('sets', [])).toEqual([1, 2, 3]);
    expect(load('profile', null)).toEqual({ name: 'Owner' });
    setStoreScope(null);
    expect(load('sets', [])).toEqual([]); // the old keys are gone
    save('sets', [9]); adoptLegacyData('friend'); // a second account gets nothing
    setStoreScope('friend');
    expect(load('sets', [])).toEqual([]);
  });
});
