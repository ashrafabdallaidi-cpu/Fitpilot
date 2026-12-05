import { useEffect, useState } from 'react';

/** Changes whenever the profile is replaced from Supabase, so screens that read it can redraw. */
export function useProfileRevision(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const bump = () => setN((x) => x + 1);
    window.addEventListener('fp-profile', bump);
    return () => window.removeEventListener('fp-profile', bump);
  }, []);
  return n;
}
