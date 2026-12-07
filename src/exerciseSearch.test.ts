import { describe, expect, it } from 'vitest';
import { searchExercises } from './exerciseSearch';

const ids = (q: string, place?: 'all' | 'home' | 'gym') => searchExercises(q, place).map((e) => e.id);

describe('exercise search', () => {
  it('finds an exercise by part of its name', () => {
    expect(ids('pulldown')).toEqual(['lat-pulldown']);
    expect(ids('goblet')).toEqual(expect.arrayContaining(['goblet-squat', 'db-goblet-squat']));
  });
  it('needs every word to match, in any order', () => {
    const r = ids('press dumbbell');
    expect(r).toEqual(expect.arrayContaining(['incline-db-press', 'db-bench-press', 'db-shoulder-press']));
    expect(r).not.toContain('backpack-press');
  });
  it('understands muscle and equipment words', () => {
    expect(ids('back')).toEqual(expect.arrayContaining(['lat-pulldown', 'seated-cable-row', 'superman']));
    expect(ids('abs')).toContain('plank');
    expect(ids('legs')).toEqual(expect.arrayContaining(['leg-press', 'squat']));
    expect(ids('cable')).toEqual(expect.arrayContaining(['seated-cable-row', 'triceps-pushdown']));
  });
  it('separates gym from home', () => {
    expect(ids('gym').length).toBeGreaterThan(5);
    expect(ids('gym')).not.toContain('pushup');
    expect(ids('', 'home')).not.toContain('lat-pulldown');
    expect(ids('', 'home')).toContain('pushup');
    expect(ids('', 'gym')).toEqual(expect.arrayContaining(['lat-pulldown', 'incline-db-press']));
    expect(ids('', 'gym')).not.toContain('plank');
  });
  it('ignores case and extra spaces, and returns nothing for nonsense', () => {
    expect(ids('  LAT   Pulldown ')).toEqual(['lat-pulldown']);
    expect(ids('zzzz')).toEqual([]);
  });
  it('returns everything for an empty search', () => {
    expect(ids('').length).toBe(searchExercises('', 'home').length + searchExercises('', 'gym').length);
  });
});
