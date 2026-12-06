import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Where Supabase keeps the saved sign-in on this phone. Same rule Supabase itself uses. */
export const authStorageKey = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : '';

/**
 * Every request gives up after 25 seconds. On a weak connection a request can otherwise hang for minutes, and the sync
 * waits for it, so nothing would upload again until the app was restarted. A timeout counts as "offline" and is retried.
 */
const REQUEST_LIMIT_MS = 25_000;
const withTimeout: typeof fetch = (input, init) => {
  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), REQUEST_LIMIT_MS);
  const signal = init?.signal && typeof AbortSignal.any === 'function' ? AbortSignal.any([init.signal, timer.signal]) : (init?.signal ?? timer.signal);
  return fetch(input, { ...init, signal }).finally(() => clearTimeout(stop));
};

// null when the build has no Supabase values: the app then runs in local-only mode.
export const supabase = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true }, global: { fetch: withTimeout } })
  : null;
