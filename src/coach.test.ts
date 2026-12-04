import { describe, expect, it } from 'vitest';
import { exercises } from './data/program';
import { buildExerciseSteps, parseTarget } from './steps';
import { plainName, repsPerSet, restLine, word, workTimeline } from './coach';

const ex = (id: string) => exercises.find((e) => e.id === id)!;

describe('coach counting', () => {
  it('names the exercise and the number, counts in, then counts every rep up to the target', () => {
    const step = buildExerciseSteps(ex('knee-pushup'), 6)[0]; // 3 × 8–12: the coach counts to 12
    const ev = workTimeline(step);
    expect(ev[0].say).toMatch(/Knee push-up/);
    expect(ev[0].say).toMatch(/twelve reps/);
    expect(ev.filter((e) => e.rep === undefined && ['three', 'two', 'one'].includes(e.say ?? ''))).toHaveLength(3);
    const reps = ev.filter((e) => e.rep !== undefined).map((e) => e.rep);
    expect(reps).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(ev[ev.length - 1].end).toBe(true);
  });
  it('never goes back in time, and the intro finishes before the count-in', () => {
    for (const id of ['pushup', 'plank', 'dead-bug', 'towel-curl']) {
      const ev = workTimeline(buildExerciseSteps(ex(id), 4)[0]);
      for (let i = 1; i < ev.length; i++) expect(ev[i].at).toBeGreaterThanOrEqual(ev[i - 1].at);
      expect(ev[1].at).toBeGreaterThan(2500);
    }
  });
  it('encourages near the end of a long set', () => {
    const say = workTimeline(buildExerciseSteps(ex('knee-pushup'), 6)[0]).map((e) => e.say ?? '').join(' | ');
    expect(say).toMatch(/six\. Halfway/);
    expect(say).toMatch(/ten\. Two more/);
    expect(say).toMatch(/eleven\. One more/);
    expect(say).toMatch(/twelve\. That is the set/);
  });
  it('counts both sides for per-side exercises and says when to switch', () => {
    const step = buildExerciseSteps(ex('dead-bug'), 4)[0]; // 3 × 8 per side
    expect(repsPerSet(step)).toBe(16);
    const ev = workTimeline(step);
    expect(ev.filter((e) => e.rep !== undefined)).toHaveLength(16);
    expect(ev.some((e) => /Switch sides/.test(e.say ?? ''))).toBe(true);
    expect(ev[0].say).toMatch(/on each side/);
  });
  it('counts a hold down second by second and ends at zero', () => {
    const step = buildExerciseSteps(ex('plank'), 4)[0];
    expect(step.timed).not.toBeNull();
    const ev = workTimeline(step);
    const lefts = ev.filter((e) => e.left !== undefined).map((e) => e.left as number);
    expect(lefts[0]).toBe(step.timed);
    expect(lefts[lefts.length - 1]).toBe(0);
    expect(ev.some((e) => e.say === 'Halfway.')).toBe(true);
    expect(ev[ev.length - 1].end).toBe(true);
  });
  it('slows the count when each rep is held', () => {
    const slow = workTimeline(buildExerciseSteps(ex('towel-curl'), 4)[0]).filter((e) => e.rep !== undefined);
    const fast = workTimeline(buildExerciseSteps(ex('knee-pushup'), 6)[0]).filter((e) => e.rep !== undefined);
    expect(slow[1].at - slow[0].at).toBeGreaterThan(fast[1].at - fast[0].at);
  });
  it('reads the prescription of each exercise', () => {
    expect(parseTarget(ex('knee-pushup'), 3)).toMatchObject({ total: 3, lo: 8, hi: 12, timed: null, perSide: false });
    expect(parseTarget(ex('knee-pushup'), 2).total).toBe(2);
    expect(parseTarget(ex('reverse-lunge'), 3)).toMatchObject({ perSide: true, hi: 10 });
    expect(parseTarget(ex('towel-curl'), 3)).toMatchObject({ holdSec: 5, timed: null });
    expect(parseTarget(ex('plank'), 3).timed).not.toBeNull();
  });
  it('speaks numbers and names plainly, and announces the rest', () => {
    expect(word(12)).toBe('twelve');
    expect(word(45)).toBe('45');
    expect(plainName('Incline push-up (hands on chair)')).toBe('Incline push-up');
    const [a, b] = buildExerciseSteps(ex('knee-pushup'), 6);
    expect(restLine(a, b)).toMatch(/Rest for 60 seconds\. Next up, Knee push-up/);
  });
});
