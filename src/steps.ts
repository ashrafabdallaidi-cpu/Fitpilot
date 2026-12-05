import { phaseOf, plan, type Day, type Exercise } from './data/program';

export interface Step { ex: Exercise; setNo: number; total: number; target: string; timed: number | null; lo: number; hi: number }

/** One entry per set of one exercise. Foundation weeks cap every exercise at 2 sets. */
export function buildExerciseSteps(ex: Exercise, week: number): Step[] {
  const cap = phaseOf(week).id === 1 ? 2 : 3;
  const m = /^(\d+) × (.+)$/.exec(ex.sets);
  const total = Math.min(m ? Number(m[1]) : 3, cap);
  const target = m ? m[2] : ex.sets;
  const n = /(\d+)(?:–(\d+))?/.exec(target);
  const lo = n ? Number(n[1]) : 10;
  const hi = n ? Number(n[2] ?? n[1]) : 10;
  const timed = /^\d+(?:–\d+)? s\b/.test(target) ? hi : null; // seconds-based holds get a countdown
  return Array.from({ length: total }, (_, k) => ({ ex, setNo: k + 1, total, target, timed, lo, hi }));
}

/** Flattens a day's plan into one entry per set. `perGroup` is how many exercises each muscle group gets. */
export function buildSteps(day: Day, week: number, perGroup = 2): Step[] {
  const out: Step[] = [];
  for (const group of plan(day, week, perGroup)) {
    for (const ex of group.items) out.push(...buildExerciseSteps(ex, week));
  }
  return out;
}
