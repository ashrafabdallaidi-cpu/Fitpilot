import { describe, expect, it } from 'vitest';
import { DIAGRAM, POSES } from './data/poses';
import { exercises } from './data/program';

describe('exercise diagrams', () => {
  it('only refer to real exercises and real templates', () => {
    for (const id of Object.keys(DIAGRAM)) {
      expect(exercises.some((e) => e.id === id)).toBe(true);
      expect(POSES[DIAGRAM[id].t]).toBeDefined();
    }
  });
  it('have complete poses with sensible limb lengths and valid joints', () => {
    for (const t of Object.values(POSES)) {
      for (const p of [t.a, t.b].filter((x): x is number[] => !!x)) {
        expect([14, 18]).toContain(p.length);
        const at = (i: number) => [p[2 * i], p[2 * i + 1]];
        const limbs = [[1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [0, 1], ...(p.length === 18 ? [[2, 7], [7, 8]] : [])];
        for (const [a, b] of limbs) {
          const len = Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
          expect(len).toBeGreaterThan(5);
          expect(len).toBeLessThan(80);
        }
        expect(t.hl).toBeLessThan(p.length / 2);
        if (t.key !== undefined) expect(t.key).toBeLessThan(p.length / 2);
      }
      if (t.b) expect(t.key).toBeDefined();
    }
  });
});
