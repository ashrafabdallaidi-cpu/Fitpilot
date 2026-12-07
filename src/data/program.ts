export type Group = 'chest' | 'back' | 'core' | 'glutes' | 'biceps' | 'triceps' | 'forearms' | 'shoulders' | 'neck';
export type Gear = 'none' | 'backpack' | 'jug' | 'chair' | 'towel' | 'stairs' | 'dumbbell' | 'bench' | 'cable' | 'machine' | 'bar';
export type Level = 1 | 2 | 3;
export interface Exercise { id: string; name: string; group: Group; gear: Gear; level: Level; sets: string; rest: number }

// Home exercises need no gym. Gym exercises (dumbbells, bench, cables, machines, a bar) are in the library and can be coached, but the built-in plan only uses home ones.
export const gearLabel: Record<Gear, string> = {
  none: 'Bodyweight',
  backpack: 'Loaded backpack (books, sand or water bottles)',
  jug: 'Water jugs or bottles',
  chair: 'Sturdy chair or sofa edge',
  towel: 'Towel',
  stairs: 'Stairs or a sturdy step',
  dumbbell: 'Gym: dumbbells',
  bench: 'Gym: dumbbells and a bench',
  cable: 'Gym: cable machine',
  machine: 'Gym: machine',
  bar: 'Gym: pull-up bar',
};

export const GYM_GEAR: Gear[] = ['dumbbell', 'bench', 'cable', 'machine', 'bar'];
export const isGym = (e: { gear: Gear }): boolean => GYM_GEAR.includes(e.gear);

export const groupLabel: Record<Group, string> = {
  chest: 'Chest', back: 'Back', core: 'Abdomen and core', glutes: 'Buttocks', biceps: 'Biceps',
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
  // Gym exercises
  ['db-goblet-squat', 'Goblet squat (dumbbell)', 'glutes', 'dumbbell', 2, '3 × 12–15', 75],
  ['leg-press', 'Leg press', 'glutes', 'machine', 1, '3 × 10–15', 90],
  ['romanian-deadlift', 'Romanian deadlift (dumbbells)', 'glutes', 'dumbbell', 2, '3 × 8–12', 90],
  ['incline-db-press', 'Incline dumbbell press', 'chest', 'bench', 2, '3 × 10–12', 90],
  ['db-bench-press', 'Dumbbell bench press', 'chest', 'bench', 2, '3 × 8–12', 90],
  ['lat-pulldown', 'Lat pulldown', 'back', 'machine', 1, '3 × 10–12', 75],
  ['seated-cable-row', 'Seated cable row', 'back', 'cable', 1, '3 × 10–12', 75],
  ['db-row', 'One-arm dumbbell row', 'back', 'dumbbell', 2, '3 × 8–12 per arm', 60],
  ['pull-up', 'Pull-up', 'back', 'bar', 3, '3 × 4–8', 90],
  ['db-shoulder-press', 'Seated dumbbell shoulder press', 'shoulders', 'bench', 2, '3 × 10–12', 75],
  ['db-curl', 'Dumbbell curl', 'biceps', 'dumbbell', 1, '3 × 10–12', 60],
  ['triceps-pushdown', 'Triceps pushdown (cable)', 'triceps', 'cable', 1, '3 × 10–15', 60],
  ['side-plank', 'Side plank', 'core', 'none', 2, '3 × 30–45 s per side', 45],
  // Back and leg exercises that need no gym
  ['superman', 'Superman', 'back', 'none', 1, '3 × 10–12', 45],
  ['bird-dog', 'Bird dog', 'back', 'none', 1, '3 × 8 per side', 45],
  ['backpack-row', 'Backpack bent-over row', 'back', 'backpack', 1, '3 × 10–12', 60],
  ['wall-sit', 'Wall sit', 'glutes', 'none', 1, '3 × 20–40 s', 45],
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
    items: exercises.filter((e) => e.group === group && e.level <= cap && !isGym(e)).sort((a, b) => b.level - a.level).slice(0, perGroup),
  }));
}

// Default beginner progression. Milestone 5 calibrates it with a baseline run.
export function runIntervals(week: number) {
  const jog = Math.min(60 + 45 * (week - 1), 600);
  const walk = Math.max(120 - 6 * (week - 1), 60);
  return { jog, walk, rounds: Math.max(3, Math.round(1500 / (jog + walk))) };
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
