import { FitPilot, isNative, speak } from './native';

/** The coach: a firm British male voice. It is chosen automatically, so it is not a setting anywhere. */
export const COACH_VOICE = { rate: 0.95, volume: 1, language: 'en-GB' } as const;

export function say(text: string): void {
  speak(text, COACH_VOICE.rate, COACH_VOICE.volume, COACH_VOICE.language).catch(() => undefined);
}

export function stopSay(): void {
  if (isNative) FitPilot.stopSpeaking().catch(() => undefined);
  else if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
