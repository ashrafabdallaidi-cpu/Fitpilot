import { beforeEach, describe, expect, it } from 'vitest';
import { RUN_PREFS_VERSION, buildPhases, fmtPace, fmtTime, kcalFor, migrateRunPrefs, parsePace, saveRun, runLog, thin } from './runs';
import { kmPerDay } from './report';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

describe('run helpers', () => {
  it('parses and formats pace', () => {
    expect(parsePace('7:30')).toBe(450);
    expect(parsePace('7:75')).toBeNull();
    expect(parsePace('abc')).toBeNull();
    expect(parsePace('1:00')).toBeNull();
    expect(fmtPace(450)).toBe('7:30');
    expect(fmtPace(null)).toBe('--:--');
    expect(fmtTime(3725)).toBe('1:02:05');
    expect(fmtTime(125)).toBe('2:05');
  });
  it('estimates calories', () => {
    expect(kcalFor('run', 2.5, 55)).toBe(138);
    expect(kcalFor('walk', 3, 55)).toBe(83);
  });
  it('builds guided phases with a warm-up and cool-down', () => {
    const p = buildPhases(1);
    expect(p).toHaveLength(17);
    expect(p[0]).toMatchObject({ name: 'Warm-up walk', seconds: 300 });
    expect(p[p.length - 1]).toMatchObject({ name: 'Cool-down walk', seconds: 300 });
    expect(p.filter((x) => x.kind === 'jog')).toHaveLength(8);
  });
  it('thins long routes', () => {
    expect(thin(Array.from({ length: 1000 }, (_, i) => i), 300)).toHaveLength(300);
  });
});

describe('run log', () => {
  it('saves a session once and charts its distance', () => {
    const r = { mode: 'run' as const, startedAt: Date.now(), durationS: 1200, distanceM: 2500, avgPaceSec: 480, kcal: 138, route: [] };
    saveRun(r);
    saveRun(r);
    expect(runLog()).toHaveLength(1);
    const today = kmPerDay()[13];
    expect(today.value).toBe(2.5);
  });
});

describe('run settings', () => {
  const defaults = { mode: 'run', coach: true, guided: false };
  it('starts with guided intervals off', () => {
    expect(migrateRunPrefs({}, RUN_PREFS_VERSION, defaults).guided).toBe(false);
  });
  it('switches guided intervals off once on a phone that saved them on', () => {
    expect(migrateRunPrefs({ guided: true, coach: false }, 1, defaults)).toEqual({ mode: 'run', coach: false, guided: false });
  });
  it('respects the choice once it was made on the current version', () => {
    expect(migrateRunPrefs({ guided: true }, RUN_PREFS_VERSION, defaults).guided).toBe(true);
  });
});
