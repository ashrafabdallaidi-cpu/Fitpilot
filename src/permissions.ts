// The permissions FITPILOT uses, and how to describe their state. Kept free of browser code so it can be tested.
export const PERMISSIONS = [
  { alias: 'location', label: 'Location (precise)', why: 'Tracks the distance, pace and route of your runs and walks. Choose Precise when Android asks.' },
  { alias: 'camera', label: 'Camera', why: 'Counts your reps when you pick Camera counting. Pictures are never saved or sent.' },
  { alias: 'notifications', label: 'Notifications', why: 'Shows the tracking notification while a run is in progress.' },
] as const;

export type PermissionAlias = (typeof PERMISSIONS)[number]['alias'];

export function stateLabel(state: string | undefined): string {
  if (state === 'granted') return 'Allowed';
  if (state === 'denied') return 'Not allowed';
  if (state === undefined) return 'Checking';
  return 'Not asked yet';
}

/** The Android version from the browser's user-agent text, or null if it is not Android. */
export function androidMajor(userAgent: string): number | null {
  const m = /Android (\d+)/.exec(userAgent);
  return m ? Number(m[1]) : null;
}

/** Phones before Android 13 have no notification permission at all, so notifications are always allowed there. */
export function effectiveState(alias: string, state: string | undefined, major: number | null): string | undefined {
  return alias === 'notifications' && major !== null && major < 13 ? 'granted' : state;
}
