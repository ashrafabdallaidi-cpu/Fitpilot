import { supabase } from './lib/supabase';
import { runSync } from './sync';

/** Uploads right away (after a run or a workout) instead of waiting for the 5 minute timer. Never throws. */
export async function syncNow(): Promise<void> {
  const sb = supabase;
  if (!sb) return;
  try {
    const { data } = await sb.auth.getSession();
    const uid = data.session?.user.id;
    if (uid) await runSync(sb, uid);
  } catch { /* the timer tries again */ }
}
