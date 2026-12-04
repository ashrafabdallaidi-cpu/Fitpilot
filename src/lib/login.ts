// People sign in with a username and a password. Supabase Auth wants an email address, so a username is
// turned into an address nobody can receive mail at. Typing a real email address works too.
// Kept free of browser code so it can be tested.

export const DEFAULT_LOGIN_DOMAIN = 'fitpilot.invalid';

export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normaliseUsername = (s: string): string => s.trim().toLowerCase();
export const validUsername = (s: string): boolean => USERNAME_RE.test(normaliseUsername(s));

/** The address Supabase signs this person in with, or null when the text is neither a username nor an email. */
export function loginEmail(identifier: string, domain = DEFAULT_LOGIN_DOMAIN): string | null {
  const id = identifier.trim();
  if (id.includes('@')) return EMAIL_RE.test(id) ? id.toLowerCase() : null;
  const u = normaliseUsername(id);
  return USERNAME_RE.test(u) ? `${u}@${domain}` : null;
}

export const isMadeUpAddress = (email: string, domain = DEFAULT_LOGIN_DOMAIN): boolean => email.toLowerCase().endsWith(`@${domain}`);

/** What to show as "signed in as": the username, or the email when that is what they used. */
export const shownLogin = (email: string | undefined, domain = DEFAULT_LOGIN_DOMAIN): string =>
  !email ? '' : isMadeUpAddress(email, domain) ? email.slice(0, email.lastIndexOf('@')) : email;

export const MIN_PASSWORD = 6;
