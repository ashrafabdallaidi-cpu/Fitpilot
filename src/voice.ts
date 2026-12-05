import { speak, type MusicMode } from './native';
import { load, save } from './store';

/** How the coach sounds. The default is a British English male voice. */
export interface VoicePrefs {
  language: string; // BCP-47 tag
  rate: number; // speaking speed, 1 is normal
  volume: number; // 0-100
  voice: string; // a specific installed voice, or '' to let FITPILOT choose
  tempo: number; // seconds between spoken reps
  music: MusicMode; // what a music app does while the coach speaks
}

export const defaultVoice: VoicePrefs = { language: 'en-GB', rate: 1, volume: 100, voice: '', tempo: 2.5, music: 'pause' };
export const TEMPOS = [2, 2.5, 3, 4] as const;

export const voicePrefs = (): VoicePrefs => ({ ...defaultVoice, ...load<Partial<VoicePrefs>>('voice', {}) });
export const saveVoicePrefs = (p: VoicePrefs) => save('voice', p);

/**
 * Says something in the coach's voice with the saved settings. Never throws. Music from another app is paused (or
 * lowered) while the coach speaks and comes back afterwards. `keepQuietMs` keeps it quiet a little longer, for a phrase
 * that another one follows closely, so the music does not start and stop between rep counts.
 */
export function coachSay(text: string, keepQuietMs?: number): void {
  const v = voicePrefs();
  speak(text, v.rate, v.volume / 100, v.language, keepQuietMs, v.music).catch(() => undefined);
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
/** Numbers are spelled out so every voice reads them as one clear word. */
export const countWord = (n: number): string => WORDS[n] ?? String(n);
