import { beforeEach, describe, expect, it } from 'vitest';
import { PROGRAMME_DAYS, programmeNow } from './programme';
import { save } from './store';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const at = (iso: string) => new Date(`${iso}T12:00:00`);
const dates = (n: number) => Array.from({ length: n }, (_, k) => new Date(2026, 0, 1 + k).toISOString().slice(0, 10));

describe('days covered', () => {
  it('starts on day 1 with nothing covered', () => {
    expect(programmeNow(at('2026-01-09'))).toEqual({ covered: 0, day: 1, week: 1, trainedToday: false });
  });
  it('counts a day once however many things were done on it, and whatever kind they were', () => {
    save('sets', [{ date: '2026-01-01' }, { date: '2026-01-01' }, { date: '2026-01-03' }]);
    save('workouts', [{ date: '2026-01-03' }]);
    save('runs', [{ date: '2026-01-05', mode: 'walk' }]);
    expect(programmeNow(at('2026-01-09'))).toEqual({ covered: 3, day: 4, week: 1, trainedToday: false });
  });
  it('is day 3, not day 4, when today is already one of the covered days', () => {
    save('sets', [{ date: '2026-01-01' }, { date: '2026-01-03' }]);
    save('runs', [{ date: '2026-01-05', mode: 'run' }]);
    expect(programmeNow(at('2026-01-05'))).toEqual({ covered: 3, day: 3, week: 1, trainedToday: true });
  });
  it('does not move on just because the calendar does', () => {
    save('sets', [{ date: '2026-01-01' }]);
    expect(programmeNow(at('2026-01-02')).day).toBe(2);
    expect(programmeNow(at('2026-03-20')).day).toBe(2);
  });
  it('moves to week 2 after seven covered days', () => {
    save('sets', dates(7).map((date) => ({ date })));
    expect(programmeNow(at('2026-06-01'))).toMatchObject({ covered: 7, day: 8, week: 2 });
  });
  it('stops at 84 days and week 12', () => {
    save('sets', dates(90).map((date) => ({ date })));
    expect(programmeNow(at('2026-06-01'))).toEqual({ covered: PROGRAMME_DAYS, day: PROGRAMME_DAYS, week: 12, trainedToday: false });
  });
});
