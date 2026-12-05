import { describe, expect, it } from 'vitest';
import { DEFAULT_LOGIN_DOMAIN, isMadeUpAddress, loginEmail, shownLogin, validUsername } from './login';

describe('username sign-in', () => {
  it('turns a username into the address Supabase signs in with', () => {
    expect(loginEmail('Ashraf', 'x.test')).toBe('ashraf@x.test');
    expect(loginEmail('  ash.raf_07 ', 'x.test')).toBe('ash.raf_07@x.test');
    expect(loginEmail('ashraf')).toBe(`ashraf@${DEFAULT_LOGIN_DOMAIN}`);
  });
  it('accepts a real email as it is, lower-cased', () => {
    expect(loginEmail('Me@Example.com', 'x.test')).toBe('me@example.com');
  });
  it('rejects names that are too short, too long or use odd characters', () => {
    expect(loginEmail('ab', 'x.test')).toBeNull();
    expect(loginEmail('a'.repeat(31), 'x.test')).toBeNull();
    expect(loginEmail('two words', 'x.test')).toBeNull();
    expect(loginEmail('-start', 'x.test')).toBeNull();
    expect(loginEmail('not@valid', 'x.test')).toBeNull();
    expect(validUsername('abc')).toBe(true);
    expect(validUsername('ab')).toBe(false);
  });
  it('shows the username, not the made-up address', () => {
    expect(shownLogin('ashraf@x.test', 'x.test')).toBe('ashraf');
    expect(shownLogin('me@example.com', 'x.test')).toBe('me@example.com');
    expect(shownLogin(undefined, 'x.test')).toBe('');
    expect(isMadeUpAddress('ashraf@x.test', 'x.test')).toBe(true);
    expect(isMadeUpAddress('me@example.com', 'x.test')).toBe(false);
  });
});
