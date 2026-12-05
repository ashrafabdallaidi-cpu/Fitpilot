import { describe, expect, it } from 'vitest';
import { exercises } from './data/program';
import { buildExerciseSteps } from './steps';
import { cleanName, holdLine, introLine, numWord, perSide, repLine, repsInSet, restLine } from './coachScript';

const ex = (id: string) => exercises.find((e) => e.id === id)!;
const steps = (id: string, week = 1) => buildExerciseSteps(ex(id), week);

describe('coach wording', () => {
  it('names the exercise and the number of reps, then asks the person to get ready', () => {
    const line = introLine(steps('wall-pushup')[0]);
    expect(line).toMatch(/Let's do Wall push-up/);
    expect(line).toMatch(/fifteen reps/); // the top of 10–15
    expect(line).toMatch(/Get ready/);
  });
  it('does not read out the equipment in brackets', () => {
    expect(cleanName('Hammer curl (water jugs)')).toBe('Hammer curl');
    expect(introLine(steps('hammer-curl')[0])).toMatch(/Let's do Hammer curl\./);
  });
  it('keeps later sets short', () => {
    expect(introLine(steps('knee-pushup')[1])).toMatch(/^Set 2\./);
  });
  it('counts every rep and nudges on the last three', () => {
    expect(numWord(7)).toBe('seven');
    expect(numWord(25)).toBe('25');
    expect(repLine(7, 12)).toBe('seven');
    expect(repLine(10, 12)).toBe('ten. Two more.');
    expect(repLine(11, 12)).toBe('eleven. One more.');
    expect(repLine(12, 12)).toBe('twelve. Done.');
  });
  it('counts both sides of a one-sided exercise', () => {
    const dead = steps('dead-bug')[0];
    expect(perSide(dead.target)).toBe(true);
    expect(repsInSet(dead)).toBe(16);
    expect(introLine(dead)).toMatch(/on each side/);
    expect(repsInSet(steps('squat')[0])).toBe(15);
  });
  it('counts a hold down aloud', () => {
    const plank = steps('plank')[0];
    expect(plank.timed).toBe(45);
    expect(introLine(plank)).toMatch(/Hold for 45 seconds/);
    expect(holdLine(3, 45)).toBe('three');
    expect(holdLine(22, 45)).toBe('Halfway.');
    expect(holdLine(30, 45)).toBeNull();
  });
  it('announces the rest and what comes next', () => {
    const s = steps('knee-pushup');
    expect(restLine(s[0], s[1])).toBe('Set 1 done. Rest 60 seconds. Next, set 2 of 2.');
    const w = steps('wall-pushup')[1];
    expect(restLine(w, s[0])).toBe('Wall push-up done. Well done. Rest 45 seconds. Next, Knee push-up.');
  });
});
