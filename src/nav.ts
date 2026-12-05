import type { Group } from './data/program';

// Lets a screen send the user to the Workouts tab with a muscle group already chosen.
let wanted: Group | null = null;

export function goToMuscle(group: Group): void {
  wanted = group;
  window.dispatchEvent(new CustomEvent('fp-goto', { detail: 'workouts' }));
}

/** The muscle group the user asked for, once. */
export function takeWantedMuscle(): Group | null {
  const g = wanted;
  wanted = null;
  return g;
}
