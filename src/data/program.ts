import { load, save } from '../store';

export type Group = 'chest' | 'core' | 'glutes' | 'biceps' | 'triceps' | 'forearms' | 'shoulders' | 'neck';
export type Gear = 'none' | 'backpack' | 'jug' | 'chair' | 'towel' | 'stairs';
export type Level = 1 | 2 | 3;
export interface Exercise { id: string; name: string; group: Group; gear: Gear; level: Level; sets: string; rest: number }

// Home only: no gym equipment anywhere in this app.
export const gearLabel: Record<Gear, string> = {
  none: 'Bodyweight',
  backpack: 'Loaded backpack (books, sand or water bottles)',
  jug: 'Water jugs or bottles',
  chair: 'Sturdy chair or sofa edge',
  towel: 'Towel',
  stairs: 'Stairs or a sturdy step',
};

export const groupLabel: Record<Group, string> = {
  chest: 'Chest', core: 'Abdomen and core', glutes: 'Buttocks', biceps: 'Biceps',
  triceps: 'Triceps', forearms: 'Forearms', shoulders: 'Shoulders', neck: 'Neck',
};

type Row = [string, string, Group, Gear, Level, string, number];
const rows: Row[] = [
  ['wall-pushup', 'Wall push-up', 'chest', 'none', 1, '2 × 10–15', 45],
  ['knee-pushup', 'Knee push-up', 'chest', 'none', 1, '3 × 8–12', 60],
  ['incline-pushup', 'Incline push-up (hands on chair)', 'chest', 'chair', 1, '3 × 8–12', 60],
  ['pushup', 'Standard push-up', 'chest', 'none', 2, '3 × 6–12', 75],
  ['close-pushup', 'Close-grip push-up', 'chest', 'none', 2, '3 × 6–10', 75],
  ['decline-pushup', 'Feet-elevated push-up', 'chest', 'chair', 3, '3 × 6–10', 90],
  ['loaded-pushup', 'Backpack push-up', 'chest', 'backpack', 3, '3 × 6–10', 90],
  ['plank', 'Plank', 'core', 'none', 1, '3 × 20–45 s', 45],
  ['dead-bug', 'Dead bug', 'core', 'none', 1, '3 × 8 per side', 45],
  ['reverse-crunch', 'Reverse crunch', 'core', 'none', 1, '3 × 10–15', 45],
  ['bicycle', 'Bicycle crunch', 'core', 'none', 2, '3 × 12–20', 45],
  ['leg-raise', 'Leg raise', 'core', 'none', 2, '3 × 8–12', 60],
  ['mountain', 'Mountain climber', 'core', 'none', 2, '3 × 20–30 s', 45],
  ['squat', 'Squat', 'glutes', 'none', 1, '3 × 12–15', 60],
  ['glute-bridge', 'Glute bridge', 'glutes', 'none', 1, '3 × 12–15', 45],
  ['reverse-lunge', 'Reverse lunge', 'glutes', 'none', 1, '3 × 8–10 per leg', 60],
  ['donkey-kick', 'Donkey kick', 'glutes', 'none', 1, '3 × 12–15 per leg', 45],
  ['fire-hydrant', 'Fire hydrant', 'glutes', 'none', 1, '3 × 12–15 per leg', 45],
  ['kickback', 'Standing kickback', 'glutes', 'none', 1, '3 × 12–15 per leg', 45],
  ['step-up', 'Step-up', 'glutes', 'stairs', 2, '3 × 8–12 per leg', 60],
  ['hip-thrust', 'Hip thrust (backpack on lap)', 'glutes', 'backpack', 2, '3 × 10–15', 75],
  ['goblet-squat', 'Backpack goblet squat', 'glutes', 'backpack', 3, '3 × 10–15', 75],
  ['backpack-curl', 'Backpack curl', 'biceps', 'backpack', 1, '3 × 8–12', 60],
  ['hammer-curl', 'Hammer curl (water jugs)', 'biceps', 'jug', 1, '3 × 8–12', 60],
  ['concentration-curl', 'Concentration curl (jug)', 'biceps', 'jug', 2, '3 × 8–12 per arm', 60],
  ['towel-curl', 'Towel resistance curl', 'biceps', 'towel', 2, '3 × 6–8, hold 5 s', 60],
  ['jug-extension', 'Overhead jug extension', 'triceps', 'jug', 1, '3 × 8–12', 60],
  ['chair-dip', 'Chair dip', 'triceps', 'chair', 2, '3 × 6–12', 75],
  ['wrist-curl', 'Wrist curl (jug)', 'forearms', 'jug', 1, '3 × 12–20', 45],
  ['reverse-wrist-curl', 'Reverse wrist curl (jug)', 'forearms', 'jug', 1, '3 × 12–20', 45],
  ['farmer-carry', 'Farmer’s carry', 'forearms', 'backpack', 1, '3 × 30–45 s', 60],
  ['towel-wring', 'Towel wring', 'forearms', 'towel', 1, '3 × 20–30 s', 45],
  ['backpack-press', 'Backpack overhead press', 'shoulders', 'backpack', 1, '3 × 8–12', 60],
  ['lateral-raise', 'Lateral raise (jugs)', 'shoulders', 'jug', 1, '3 × 10–15', 45],
  ['front-raise', 'Front raise (jugs)', 'shoulders', 'jug', 1, '3 × 10–12', 45],
  ['pike-pushup', 'Pike push-up', 'shoulders', 'none', 2, '3 × 6–10', 75],
  ['chin-tuck', 'Chin tuck', 'neck', 'none', 1, '2 × 10, hold 3 s', 30],
  ['neck-flexion', 'Neck flexion hold (light hand pressure)', 'neck', 'none', 1, '2 × 10 s, gentle', 30],
  ['neck-extension', 'Neck extension hold (light hand pressure)', 'neck', 'none', 1, '2 × 10 s, gentle', 30],
  ['neck-side', 'Side neck hold (light hand pressure)', 'neck', 'none', 1, '2 × 10 s per side', 30],
];
export const exercises: Exercise[] = rows.map(([id, name, group, gear, level, sets, rest]) => ({ id, name, group, gear, level, sets, rest }));

export const phases = [
  { id: 1, name: 'Foundation', weeks: '1–4', focus: 'Technique and consistency', levelCap: 1 as Level },
  { id: 2, name: 'Strength and endurance', weeks: '5–8', focus: 'More strength and stamina', levelCap: 2 as Level },
  { id: 3, name: 'Muscle development', weeks: '9–12', focus: 'Progressive loading and conditioning', levelCap: 3 as Level },
];
export const phaseOf = (week: number) => phases[week <= 4 ? 0 : week <= 8 ? 1 : 2];

export interface Day { title: string; run: boolean; groups: Group[] }
// Index = Date.getDay(), Sunday first. Neck work is two short gentle blocks a week.
export const schedule: Day[] = [
  { title: 'Active recovery: walk and stretch', run: false, groups: [] },
  { title: 'Jog and glutes', run: true, groups: ['glutes'] },
  { title: 'Chest, arms and core', run: false, groups: ['chest', 'triceps', 'biceps', 'core', 'neck'] },
  { title: 'Jog and running practice', run: true, groups: [] },
  { title: 'Glutes, shoulders and core', run: false, groups: ['glutes', 'shoulders', 'core'] },
  { title: 'Jog and running practice', run: true, groups: [] },
  { title: 'Full body: arms, glutes and more', run: false, groups: ['chest', 'glutes', 'biceps', 'triceps', 'forearms', 'shoulders', 'neck'] },
];

export function plan(day: Day, week: number, perGroup = 2) {
  const cap = phaseOf(week).levelCap;
  return day.groups.map((group) => ({
    group,
    items: exercises.filter((e) => e.group === group && e.level <= cap).sort((a, b) => b.level - a.level).slice(0, perGroup),
  }));
}

// Default beginner progression. Milestone 5 calibrates it with a baseline run.
export function runIntervals(week: number) {
  const jog = Math.min(60 + 45 * (week - 1), 600);
  const walk = Math.max(120 - 6 * (week - 1), 60);
  return { jog, walk, rounds: Math.max(3, Math.round(1500 / (jog + walk))) };
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const localISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function programmeDay(now = new Date()) {
  const today = localISO(now);
  const start = load<string>('start', today);
  save('start', start);
  const elapsed = Math.max(0, Math.round((Date.parse(today) - Date.parse(start)) / 864e5));
  return { day: Math.min(elapsed, 83) + 1, week: Math.min(Math.floor(elapsed / 7) + 1, 12) };
}
