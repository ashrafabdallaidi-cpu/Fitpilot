import { FitPilot, isNative, type AlarmSpec } from './native';
import { load } from './store';

export interface AlarmPrefs {
  enabled: boolean; wake: string; session: string; prep: boolean; days: number[];
  vibrate: boolean; volume: number; rate: number; language: string; snoozeMinutes: number;
  msgWake: string; msgPrep: string; msgSession: string; voice: string;
}

export const defaultAlarm: AlarmPrefs = {
  enabled: false, wake: '05:15', session: '05:30', prep: true, days: [1, 2, 3, 4, 5, 6, 7],
  vibrate: true, volume: 100, rate: 1, language: 'en-US', snoozeMinutes: 5, voice: '',
  msgWake: "Good morning! It's time to wake up. Get ready for your morning fitness session.",
  msgPrep: 'Your morning workout is approaching. Prepare your clothes, water and running equipment.',
  msgSession: "Your morning training session begins in three, two, one. Let's get started.",
};

export const savedAlarm = (): AlarmPrefs => ({ ...defaultAlarm, ...load<Partial<AlarmPrefs>>('alarm', {}) });

const minutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const clock = (mins: number) => { const x = ((mins % 1440) + 1440) % 1440; return { hour: Math.floor(x / 60), minute: x % 60 }; };

/** Wake-up at `wake`, preparation 5 minutes before the session, start countdown at `session`. */
export function buildAlarms(p: AlarmPrefs): AlarmSpec[] {
  if (!p.enabled || p.days.length === 0) return [];
  const base = { days: p.days, vibrate: p.vibrate, volume: p.volume, rate: p.rate, language: p.language, snoozeMinutes: p.snoozeMinutes };
  const list: AlarmSpec[] = [{ id: 1, kind: 'wake', ...clock(minutes(p.wake)), message: p.msgWake, ...base }];
  if (p.prep) list.push({ id: 2, kind: 'prepare', ...clock(minutes(p.session) - 5), message: p.msgPrep, ...base });
  list.push({ id: 3, kind: 'session', ...clock(minutes(p.session)), message: p.msgSession, ...base });
  return list;
}

export async function syncAlarms(p: AlarmPrefs): Promise<{ exact: boolean; count: number }> {
  if (!isNative) return { exact: true, count: 0 };
  const alarms = buildAlarms(p);
  if (alarms.length === 0) {
    await FitPilot.cancelAlarms();
    return { exact: true, count: 0 };
  }
  return FitPilot.scheduleAlarms({ alarms });
}
