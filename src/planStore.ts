import { schedule as DEFAULT_PLAN, type Day, type Group } from './data/program';
import { load, save } from './store';

// The weekly plan. Index = Date.getDay(), Sunday first, the same as the built-in plan. Until it is edited, the built-in plan is used.
const KEY = 'plan';
export const PLAN_GROUPS: Group[] = ['chest', 'back', 'core', 'glutes', 'biceps', 'triceps', 'forearms', 'shoulders', 'neck'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Monday first, as people read a week. The values are Date.getDay() numbers. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function validPlan(p: unknown): p is Day[] {
  return Array.isArray(p) && p.length === 7 && p.every((d) =>
    d && typeof d.title === 'string' && d.title.length > 0 && d.title.length <= 60 && typeof d.run === 'boolean' &&
    Array.isArray(d.groups) && d.groups.every((g: unknown) => PLAN_GROUPS.includes(g as Group)));
}

export function getSchedule(): Day[] {
  const p = load<unknown>(KEY, null);
  return validPlan(p) ? p : DEFAULT_PLAN;
}

export const isCustomPlan = (): boolean => validPlan(load<unknown>(KEY, null));
export function savePlan(p: Day[]): void { if (validPlan(p)) save(KEY, p); }
export function resetPlan(): void { save(KEY, null); }

const word = (g: Group) => g; // titles use the short names: chest, core, glutes...
const list = (gs: Group[]) => (gs.length <= 1 ? gs.map(word).join('') : `${gs.slice(0, -1).map(word).join(', ')} and ${word(gs[gs.length - 1])}`);

/** The name a day gets when the person does not type one. */
export function autoTitle(d: { run: boolean; groups: Group[] }): string {
  if (d.groups.length >= 6) return d.run ? 'Jog and full body' : 'Full body';
  if (d.run && d.groups.length) return `Jog and ${list(d.groups)}`;
  if (d.run) return 'Jog and running practice';
  if (d.groups.length) { const s = list(d.groups); return s.charAt(0).toUpperCase() + s.slice(1); }
  return 'Active recovery: walk and stretch';
}

/** Muscle groups planned on two days in a row. The built-in plan never does this, because muscles recover best with a day between. */
export function backToBack(p: Day[]): { day: number; next: number; groups: Group[] }[] {
  const out: { day: number; next: number; groups: Group[] }[] = [];
  p.forEach((d, i) => {
    const next = (i + 1) % 7;
    const shared = d.groups.filter((g) => p[next].groups.includes(g));
    if (shared.length) out.push({ day: i, next, groups: shared });
  });
  return out;
}
