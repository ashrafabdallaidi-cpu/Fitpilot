// Local cache on the phone. Every key is stored under the signed-in account's id, so two accounts that use
// the same phone never see each other's data. The account itself (name, birth date, body details, history)
// lives in Supabase; this cache only keeps the app working offline.
let scope = '';

/** Called when the signed-in account changes. Pass null when signed out. */
export function setStoreScope(uid: string | null): void {
  scope = uid ? `u:${uid}:` : '';
}

const full = (key: string) => `fp:${scope}${key}`;

export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(full(key));
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(full(key), JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

/**
 * Builds before accounts stored everything unscoped. The first account to sign in on that phone takes that
 * data over (it is the owner's own history); after that the old keys are gone and nobody else can inherit them.
 */
export function adoptLegacyData(uid: string): void {
  try {
    if (localStorage.getItem('fp:legacyClaimed')) return;
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('fp:') && !k.startsWith('fp:u:') && k !== 'fp:legacyClaimed') old.push(k);
    }
    for (const k of old) {
      const name = k.slice(3);
      const value = localStorage.getItem(k);
      if (value !== null && localStorage.getItem(`fp:u:${uid}:${name}`) === null) localStorage.setItem(`fp:u:${uid}:${name}`, value);
      localStorage.removeItem(k);
    }
    localStorage.setItem('fp:legacyClaimed', '1');
  } catch {
    /* storage unavailable */
  }
}
