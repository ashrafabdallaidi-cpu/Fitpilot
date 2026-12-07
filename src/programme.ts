import { allSets, isoToday } from './log';
import { runLog } from './runs';
import { workoutLog } from './workouts';

export const PROGRAMME_DAYS = 84;

/** Every day something was finished and confirmed: a coached workout, a ticked exercise, a run or a walk. */
export function coveredDates(): Set<string> {
  return new Set([...allSets().map((s) => s.date), ...runLog().map((r) => r.date), ...workoutLog().map((w) => w.date)]);
}

/**
 * Where the person is in the 84-day programme. It moves on when a day is covered, not when the calendar does:
 * three days covered makes today day 4, however long that took. Week and phase follow the same count.
 */
export function programmeNow(now = new Date()) {
  const dates = coveredDates();
  const trainedToday = dates.has(isoToday(now));
  const covered = Math.min(dates.size, PROGRAMME_DAYS);
  const day = Math.min(dates.size + (trainedToday ? 0 : 1), PROGRAMME_DAYS);
  const week = Math.min(Math.ceil(day / 7), 12);
  return { covered, day, week, trainedToday };
}
