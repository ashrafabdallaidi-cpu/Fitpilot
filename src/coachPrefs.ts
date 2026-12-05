import { load, save } from './store';

/** Seconds between one counted rep and the next. Slower suits slow, controlled reps. */
export const REP_SECONDS_CHOICES = [2, 2.5, 3, 4, 5] as const;
export const DEFAULT_REP_SECONDS = 2.5;

export function repSeconds(): number {
  const v = load<number>('repSeconds', DEFAULT_REP_SECONDS);
  return (REP_SECONDS_CHOICES as readonly number[]).includes(v) ? v : DEFAULT_REP_SECONDS;
}

export function setRepSeconds(n: number): void {
  if ((REP_SECONDS_CHOICES as readonly number[]).includes(n)) save('repSeconds', n);
}

export const repMs = (): number => repSeconds() * 1000;
