// The account on Supabase is where a user's profile and logs live. This file is only the working copy on the
// device: it is kept per account, so two people signing in on one phone never see each other's data, and it
// lets a run or workout recorded without signal wait until it can be uploaded.

let prefix = 'fp:';

/** Called when someone signs in or out. Every key then belongs to that account. */
export function setStoreUser(id: string | null): void {
  prefix = id ? `fp:${id}:` : 'fp:';
}

// Changing any of these means there is something new to upload
const UPLOADED = new Set(['sets', 'runs', 'food', 'water', 'measures', 'workouts']);

export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(prefix + key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

/** `quiet` skips the "something changed" signal, for bookkeeping the sync itself does. */
export function save(key: string, value: unknown, quiet = false): void {
  try {
    localStorage.setItem(prefix + key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
  if (!quiet && UPLOADED.has(key) && typeof window !== 'undefined') window.dispatchEvent(new Event('fp-dirty'));
}
