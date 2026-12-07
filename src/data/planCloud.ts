import type { SupabaseClient, User } from '@supabase/supabase-js';
import { load, save } from '../store';
import { getSchedule, savePlan, validPlan } from '../planStore';
import type { Day } from './program';

// The edited plan is kept on the person's account, so it follows them to a new phone.

export function planFromMeta(meta: Record<string, unknown> | undefined): Day[] | null {
  const p = meta?.fp_plan;
  return validPlan(p) ? p : null;
}

export async function pushPlan(sb: SupabaseClient, plan: Day[]): Promise<string | null> {
  const { error } = await sb.auth.updateUser({ data: { fp_plan: plan } });
  return error ? error.message : null;
}

/** Uploads a plan that is waiting to go up, otherwise takes the one on the account. */
export async function syncPlan(sb: SupabaseClient, user: User): Promise<void> {
  if (load<boolean>('planDirty', false)) {
    const err = await pushPlan(sb, getSchedule());
    if (!err) save('planDirty', false);
    return;
  }
  const cloud = planFromMeta(user.user_metadata as Record<string, unknown> | undefined);
  if (cloud) savePlan(cloud);
}
