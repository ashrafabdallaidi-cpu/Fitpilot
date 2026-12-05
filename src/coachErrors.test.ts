import { describe, expect, it } from 'vitest';
import { explainCoachFailure } from './coachErrors';

describe('why Ask the coach failed', () => {
  it('says when there is no connection', () => {
    expect(explainCoachFailure({ status: null, offline: true })).toMatch(/No connection/);
  });
  it('says when the function was never deployed', () => {
    expect(explainCoachFailure({ status: 404 })).toMatch(/not been deployed.*supabase functions deploy coach/);
  });
  it('says when the Gemini key is missing', () => {
    expect(explainCoachFailure({ status: 500, message: 'The coach is not configured.' })).toMatch(/no Gemini key.*GEMINI_API_KEY/);
  });
  it('separates a rejected key from a used-up allowance and a wrong model', () => {
    expect(explainCoachFailure({ status: 502, upstream: 403 })).toMatch(/rejected/);
    expect(explainCoachFailure({ status: 502, upstream: 429 })).toMatch(/allowance is used up/);
    expect(explainCoachFailure({ status: 502, upstream: 404 })).toMatch(/model name/);
    expect(explainCoachFailure({ status: 502 })).toMatch(/did not answer/);
  });
  it('asks the person to sign in again on a 401', () => {
    expect(explainCoachFailure({ status: 401 })).toMatch(/sign in again/);
  });
  it('passes on the function’s own message for a bad question', () => {
    expect(explainCoachFailure({ status: 400, message: 'Ask a question of up to 500 characters.' })).toBe('Ask a question of up to 500 characters.');
  });
  it('still says something sensible for anything else', () => {
    expect(explainCoachFailure({ status: null })).toMatch(/could not be reached/);
    expect(explainCoachFailure({ status: 503 })).toMatch(/error 503/);
  });
});
