import type { Session } from '@supabase/supabase-js';

/**
 * The sign-in Supabase keeps on this phone. After about an hour its access token has run out, and starting the app with no
 * internet means it cannot be renewed, so Supabase reports "no session" and the app would show the sign-in screen, where
 * nobody can sign in offline. The saved sign-in is still the person's, so the app opens with it. It renews itself once the
 * phone is online again, and if the account was really signed out or revoked, that removes this copy too.
 */
export function savedSession(storageKey: string): Session | null {
  if (!storageKey) return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<Session> | null;
    return s && typeof s.refresh_token === 'string' && s.refresh_token && s.user && typeof s.user.id === 'string' ? (s as Session) : null;
  } catch {
    return null;
  }
}
