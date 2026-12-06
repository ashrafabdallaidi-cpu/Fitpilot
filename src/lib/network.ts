import type { SupabaseClient } from '@supabase/supabase-js';

/** True when the phone says it has no connection. Flight mode, no data, no wifi. */
export const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/** True when an error only means the network is down, too slow or cut off, so it is not a fault to show as an error. */
export function isNetworkError(e: unknown): boolean {
  const text = e instanceof Error ? `${e.name} ${e.message}` : typeof e === 'string' ? e : '';
  return /failed to fetch|fetch failed|networkerror|network request failed|network error|load failed|abort|offline|err_internet|err_network|retryable/i.test(text);
}

/**
 * True when Supabase will accept requests for this person right now: the saved sign-in is still valid or could be refreshed
 * just now. Without it, requests go out as an anonymous visitor, and reading would return nothing instead of failing, which
 * must never be mistaken for "this account has no data".
 */
export async function liveSession(sb: SupabaseClient): Promise<boolean> {
  try {
    const { data } = await sb.auth.getSession();
    return !!data.session;
  } catch {
    return false;
  }
}
