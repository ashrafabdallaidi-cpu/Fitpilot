import { phaseOf, plan, type Day, type Exercise } from './data/program';

export interface Step { ex: Exercise; setNo: number; total: number; target: string; timed: number | null; hi: number }

/** Flattens a day's plan into one entry per set. Foundation weeks cap every exercise at 2 sets. */
export function buildSteps(day: Day, week: number): Step[] {
  const cap = phaseOf(week).id === 1 ? 2 : 3;
  const out: Step[] = [];
  for (const group of plan(day, week)) {
    for (const ex of group.items) {
      const m = /^(\d+) × (.+)$/.exec(ex.sets);
      const total = Math.min(m ? Number(m[1]) : 3, cap);
      const target = m ? m[2] : ex.sets;
      const n = /(\d+)(?:–(\d+))?/.exec(target);
      const hi = n ? Number(n[2] ?? n[1]) : 10;
      const timed = /^\d+(?:–\d+)? s\b/.test(target) ? hi : null; // seconds-based holds get a countdown
      for (let setNo = 1; setNo <= total; setNo++) out.push({ ex, setNo, total, target, timed, hi });
    }
  }
  return out;
}
