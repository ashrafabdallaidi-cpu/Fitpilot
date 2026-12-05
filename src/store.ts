// Milestone 1 storage only. Milestone 10 replaces this with native SQLite + sync.
export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem('fp:' + key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem('fp:' + key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

/** Forgets everything FITPILOT keeps on this phone. Used when a different person signs in. */
export function clearAll(): void {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('fp:')).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}
