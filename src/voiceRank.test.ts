import { describe, expect, it } from 'vitest';
import { isMaleVoice, pickCoachVoice, voiceScore } from './voiceRank';

const v = (name: string, language = 'en-GB') => ({ name, language });

describe('British male coach voice', () => {
  it('picks a male British voice over female and American ones', () => {
    const list = [v('en-gb-x-gba-local'), v('en-us-x-tpd-local', 'en-US'), v('en-gb-x-gbd-local'), v('en-gb-x-gbc-local')];
    expect(pickCoachVoice(list)?.name).toBe('en-gb-x-gbd-local');
  });
  it('knows the male codes and the female codes', () => {
    for (const n of ['en-gb-x-gbb-local', 'en-gb-x-gbd-network', 'en-gb-x-rjs-local']) expect(isMaleVoice(v(n))).toBe(true);
    for (const n of ['en-gb-x-gba-local', 'en-gb-x-gbc-local', 'en-gb-x-gbg-local', 'en-gb-x-fis-local']) expect(isMaleVoice(v(n))).toBe(false);
  });
  it('works with browser voice names too', () => {
    const list = [v('Kate', 'en-GB'), v('Daniel', 'en-GB'), v('Samantha', 'en-US')];
    expect(pickCoachVoice(list)?.name).toBe('Daniel');
    expect(isMaleVoice(v('Google UK English Female'))).toBe(false);
    expect(isMaleVoice(v('Google UK English Male'))).toBe(true);
  });
  it('accepts language tags written with an underscore', () => {
    expect(pickCoachVoice([v('en-gb-x-rjs-local', 'en_GB')])?.name).toBe('en-gb-x-rjs-local');
  });
  it('returns null when no British voice exists, and still returns a voice when none is known male', () => {
    expect(pickCoachVoice([v('en-us-x-tpd-local', 'en-US'), v('sw-ke-x-abc', 'sw-KE')])).toBeNull();
    expect(pickCoachVoice([v('en-gb-x-gba-local')])?.name).toBe('en-gb-x-gba-local');
    expect(pickCoachVoice([])).toBeNull();
  });
  it('scores a male British voice above any other', () => {
    expect(voiceScore(v('en-gb-x-gbd-local'))).toBeGreaterThan(voiceScore(v('en-gb-x-gba-local')));
    expect(voiceScore(v('en-gb-x-gbd-local'))).toBeGreaterThan(voiceScore(v('en-us-x-tpd-local', 'en-US')));
  });
});
