import { exercises, groupLabel, type Group } from './data/program';
import { getSchedule } from './planStore';
import { allSets, isoToday } from './log';

// What the coach offers after a run. "Thighs" are the squat and lunge exercises, which live under the buttocks group.
export const CHOICES: { group: Group; label: string }[] = [
  { group: 'chest', label: 'Chest' },
  { group: 'back', label: 'Back' },
  { group: 'core', label: 'Stomach and core' },
  { group: 'glutes', label: 'Thighs and glutes' },
  { group: 'biceps', label: 'Biceps' },
  { group: 'triceps', label: 'Triceps' },
  { group: 'shoulders', label: 'Shoulders' },
  { group: 'forearms', label: 'Forearms' },
  { group: 'neck', label: 'Neck (gentle)' },
];
export const labelOf = (g: Group) => CHOICES.find((c) => c.group === g)?.label ?? groupLabel[g];

/** Today's planned muscle group if there is one, otherwise the one trained least in the last week. */
export function suggestion(dayIndex = new Date().getDay(), now = new Date()): { group: Group; reason: 'plan' | 'least' } {
  const planned = getSchedule()[dayIndex].groups.find((g) => CHOICES.some((c) => c.group === g && g !== 'neck'));
  if (planned) return { group: planned, reason: 'plan' };
  const since = new Date(now); since.setDate(since.getDate() - 7);
  const from = isoToday(since);
  const groupOf = new Map(exercises.map((e) => [e.id, e.group] as const));
  const count = new Map<Group, number>(CHOICES.filter((c) => c.group !== 'neck').map((c) => [c.group, 0]));
  for (const s of allSets()) {
    const g = groupOf.get(s.exerciseId);
    if (g && s.date >= from && count.has(g)) count.set(g, (count.get(g) ?? 0) + 1);
  }
  return { group: [...count.entries()].sort((a, b) => a[1] - b[1])[0][0], reason: 'least' };
}

export const suggestGroup = (dayIndex = new Date().getDay(), now = new Date()): Group => suggestion(dayIndex, now).group;

