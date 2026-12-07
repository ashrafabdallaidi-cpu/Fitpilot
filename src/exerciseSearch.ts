import { exercises, gearLabel, groupLabel, isGym, type Exercise, type Group } from './data/program';

export type Place = 'all' | 'home' | 'gym';

const LEVELS = ['', 'beginner', 'intermediate', 'advanced'];
// Words people type that are not in the muscle group's name.
const ALSO: Record<Group, string> = {
  chest: 'pecs', back: 'lats upper back', core: 'abs stomach abdomen', glutes: 'glutes butt legs thighs quads hamstrings',
  biceps: 'arms', triceps: 'arms', forearms: 'arms grip', shoulders: 'delts', neck: '',
};

/** Everything a person might type to find an exercise: name, muscle, equipment, level, and whether it is a gym or home one. */
const text = (e: Exercise): string =>
  [e.name, e.group, groupLabel[e.group], ALSO[e.group], e.gear, gearLabel[e.gear], LEVELS[e.level], isGym(e) ? 'gym' : 'home'].join(' ').toLowerCase();

/** Exercises that match every word of the query. An empty query matches everything. `place` narrows to home or gym exercises. */
export function searchExercises(query: string, place: Place = 'all', list: Exercise[] = exercises): Exercise[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((e) => (place === 'all' || (place === 'gym') === isGym(e)) && words.every((w) => text(e).includes(w)));
}
