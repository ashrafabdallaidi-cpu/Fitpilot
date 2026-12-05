import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_REP_SECONDS, repMs, repSeconds, setRepSeconds } from './coachPrefs';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

describe('time between counted reps', () => {
  it('starts at two and a half seconds', () => {
    expect(repSeconds()).toBe(DEFAULT_REP_SECONDS);
    expect(repMs()).toBe(2500);
  });
  it('remembers a choice', () => {
    setRepSeconds(4);
    expect(repSeconds()).toBe(4);
    expect(repMs()).toBe(4000);
  });
  it('ignores a value that is not one of the choices', () => {
    setRepSeconds(0.1);
    setRepSeconds(60);
    expect(repSeconds()).toBe(DEFAULT_REP_SECONDS);
  });
});
