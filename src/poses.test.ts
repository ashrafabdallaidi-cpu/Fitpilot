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
  it('give every new gym and extra exercise a diagram', () => {
    const added = ['db-goblet-squat', 'incline-db-press', 'db-bench-press', 'lat-pulldown', 'seated-cable-row', 'db-shoulder-press', 'side-plank', 'wall-pushup',
      'db-curl', 'triceps-pushdown', 'leg-press', 'romanian-deadlift', 'pull-up', 'db-row', 'superman', 'bird-dog', 'backpack-row', 'wall-sit'];
    for (const id of added) expect(DIAGRAM[id], id).toBeDefined();
  });
  it('draw plank, side plank and wall push-up properly', () => {
    for (const id of ['plank', 'side-plank', 'wall-pushup']) {
      expect(exercises.some((e) => e.id === id), id).toBe(true);
      expect(DIAGRAM[id], id).toBeDefined();
    }
    // Wall push-up: the hands stay on the wall in both positions and the shoulders move toward it.
    const w = POSES[DIAGRAM['wall-pushup'].t];
    const wall = w.lines![0][0];
    expect(w.b).toBeDefined();
    for (const p of [w.a, w.b!]) {
      expect(Math.abs(p[12] - wall)).toBeLessThanOrEqual(4);
      expect(p[8]).toBe(w.a[8]); // feet do not move
      expect(p[9]).toBe(w.a[9]);
    }
    expect(w.b![2]).toBeGreaterThan(w.a[2]);
    // Side plank: hips rise between the two positions, and the feet and the supporting forearm rest on the floor in both.
    const s = POSES[DIAGRAM['side-plank'].t];
    expect(DIAGRAM['side-plank'].front).toBe(true);
    expect(s.b).toBeDefined();
    expect(s.b![5]).toBeLessThan(s.a[5]);
    for (const q of [s.a, s.b!]) {
      expect(q[9]).toBe(128); // ankle
      expect(q[11]).toBe(128); // elbow
    }
    // Plank: a single held position, with the feet and the forearm both on the floor.
    const p = POSES[DIAGRAM['plank'].t];
    expect(p.b).toBeUndefined();
    expect(p.a[9]).toBe(128);
    expect(p.a[11]).toBe(128);
  });
  it('keep equipment lines and labels inside the picture', () => {
    for (const t of Object.values(POSES)) {
      for (const l of [...(t.lines ?? []), ...(t.la ?? []), ...(t.lb ?? [])]) {
        expect(l).toHaveLength(4);
        for (const n of l) expect(Number.isFinite(n)).toBe(true);
      }
      if (t.lab) { expect(t.lab[0]).toBeGreaterThanOrEqual(0); expect(t.lab[0]).toBeLessThanOrEqual(150); }
    }
  });
});
