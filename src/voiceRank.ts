// Choosing the British male voice. Pure functions, so they are easy to test.

// Google's British English voices carry a code in their name. These codes are the male ones and the female ones.
const MALE_CODES = /(?:^|[-_.])(?:gbb|gbd|rjs)(?:[-_.]|$)/i;
const FEMALE_CODES = /(?:^|[-_.])(?:gba|gbc|gbg|fis)(?:[-_.]|$)/i;
const MALE_NAMES = /\b(?:daniel|arthur|oliver|george|ryan|james|harry|thomas|male)\b/i;
const FEMALE_NAMES = /\b(?:female|kate|serena|stephanie|martha|fiona|libby|sonia|hazel|susan|amy|emma)\b/i;

/** Higher is better. A male British English voice scores above any other voice; others score by language match. */
export function voiceScore(v: { name: string; language: string }): number {
  const lang = v.language.replace('_', '-').toLowerCase();
  let s = 0;
  if (lang === 'en-gb') s += 100;
  else if (lang.startsWith('en')) s += 10;
  if (MALE_CODES.test(v.name) || (MALE_NAMES.test(v.name) && !FEMALE_NAMES.test(v.name))) s += 1000;
  if (FEMALE_CODES.test(v.name) || FEMALE_NAMES.test(v.name)) s -= 1000;
  return s;
}

/** The voice FITPILOT picks for British male coaching, or null when no British English voice exists. */
export function pickCoachVoice<T extends { name: string; language: string }>(voices: T[]): T | null {
  const gb = voices.filter((v) => v.language.replace('_', '-').toLowerCase() === 'en-gb');
  if (gb.length === 0) return null;
  return gb.reduce((best, v) => (voiceScore(v) > voiceScore(best) ? v : best), gb[0]);
}

/** True when the voice is positively identified as male, as opposed to merely not known to be female. */
export const isMaleVoice = (v: { name: string }): boolean => MALE_CODES.test(v.name) || (MALE_NAMES.test(v.name) && !FEMALE_NAMES.test(v.name));
