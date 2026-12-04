import { speak, stopSpeaking } from './native';

// One coach voice for the whole app: a firm British male voice, picked by the native layer.
// Nobody chooses it in Settings. It speaks at a steady, slightly slow pace.
export const COACH = { rate: 0.95, volume: 1, language: 'en-GB' } as const;

export const delay = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

/** Speaks, cutting off whatever was being said. Does not wait. */
export function say(text: string): void {
  speak(text, COACH.rate, COACH.volume, COACH.language).catch(() => undefined);
}

/** Speaks and waits until the sentence is finished, but never longer than `maxMs`. */
export async function sayAndWait(text: string, maxMs = 12000): Promise<void> {
  await Promise.race([speak(text, COACH.rate, COACH.volume, COACH.language).catch(() => undefined), delay(maxMs)]);
}

/** Speaks `text`, and makes the whole beat last at least `ms`, so a count keeps an even rhythm. */
export async function beat(text: string, ms: number): Promise<void> {
  const t0 = Date.now();
  await sayAndWait(text, ms + 4000);
  const spent = Date.now() - t0;
  if (spent < ms) await delay(ms - spent);
}

export function hush(): void {
  stopSpeaking().catch(() => undefined);
}
