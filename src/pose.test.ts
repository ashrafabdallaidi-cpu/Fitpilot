import { describe, expect, it } from 'vitest';
import { RepCounter, angle, measure, type Lm } from './pose';

const feed = (c: RepCounter, angles: (number | null)[], each = 8) => angles.forEach((a) => { for (let i = 0; i < each; i++) c.update(a); });

describe('angle', () => {
  it('measures right angles and straight lines', () => {
    expect(angle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(90);
    expect(angle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: -1, y: 0 })).toBeCloseTo(180);
  });
});

describe('RepCounter', () => {
  it('counts a full squat and ignores a half squat', () => {
    const full = new RepCounter('squat');
    feed(full, [170, 85, 170]);
    expect(full.reps).toBe(1);
    const half = new RepCounter('squat');
    feed(half, [170, 130, 170]);
    expect(half.reps).toBe(0);
  });
  it('counts repeated push-ups and skips frames with no body', () => {
    const c = new RepCounter('pushup');
    feed(c, [165, 70, 165, null, 70, 165]);
    expect(c.reps).toBe(2);
  });
  it('does not count a rep that starts without going down first', () => {
    const c = new RepCounter('squat');
    feed(c, [170, 170, 170]);
    expect(c.reps).toBe(0);
  });
});

describe('measure', () => {
  const body = (vis: number): Lm[] => {
    const lm: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: vis }));
    for (const [h, k, a, x] of [[23, 25, 27, 0.45], [24, 26, 28, 0.55]]) {
      lm[h] = { x, y: 0.4, visibility: vis };
      lm[k] = { x, y: 0.6, visibility: vis };
      lm[a] = { x, y: 0.8, visibility: vis };
    }
    return lm;
  };
  it('reads a standing leg as straight', () => {
    expect(measure('squat', body(0.9), 1)).toBeCloseTo(180, 0);
  });
  it('returns null when joints are not visible', () => {
    expect(measure('squat', body(0.1), 1)).toBeNull();
  });
});
