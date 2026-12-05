import { beforeEach, describe, expect, it } from 'vitest';
import { CHOICES, suggestGroup } from './nextGroup';
import { logSet } from './log';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const done = (exerciseId: string) => logSet({ exerciseId, reps: 10, seconds: null, weightKg: null, difficulty: null, source: 'manual' });

describe('what the coach suggests after a run', () => {
  it('offers the muscle group planned for today', () => {
    expect(suggestGroup(2)).toBe('chest'); // Tuesday: chest, arms and core
    expect(suggestGroup(1)).toBe('glutes'); // Monday: jog and glutes
  });
  it('on a day with no strength plan, offers the group trained least this week', () => {
    done('pushup'); done('pushup'); done('squat'); done('plank');
    const pick = suggestGroup(3); // Wednesday has no strength work
    expect(['chest', 'glutes', 'core']).not.toContain(pick);
    expect(CHOICES.some((c) => c.group === pick)).toBe(true);
  });
  it('never suggests neck work by itself', () => {
    for (let d = 0; d < 7; d++) expect(suggestGroup(d)).not.toBe('neck');
  });
});
