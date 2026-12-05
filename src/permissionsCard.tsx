import { useEffect, useState } from 'react';
import { FitPilot, isNative, type PermissionName, type PermissionState } from './native';

const ITEMS: { name: PermissionName; label: string; why: string }[] = [
  { name: 'location', label: 'Location (precise)', why: 'Tracks the distance and route of your runs and walks. Choose Precise when Android asks.' },
  { name: 'camera', label: 'Camera', why: 'Counts your reps when you pick Camera counting. Pictures are never saved or sent.' },
  { name: 'notifications', label: 'Notifications', why: 'Shows the tracking notification while a run is in progress.' },
];

/** Shows each permission the app uses and lets the user allow it. */
export function PermissionsCard() {
  const [state, setState] = useState<Partial<Record<PermissionName, PermissionState>>>({});
  const [busy, setBusy] = useState<PermissionName | null>(null);

  const refresh = () => FitPilot.checkPermissions().then(setState).catch(() => undefined);
  useEffect(() => { if (isNative) void refresh(); }, []);

  async function allow(name: PermissionName) {
    setBusy(name);
    try { setState(await FitPilot.requestPermissions({ permissions: [name] })); } catch { /* the user dismissed it */ }
    await refresh();
    setBusy(null);
  }

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Permissions</h2>
      {!isNative && <p className="dim" style={{ marginTop: 6 }}>Permissions are managed in the Android app.</p>}
      {isNative && ITEMS.map(({ name, label, why }) => {
        const s = state[name];
        const ok = s === 'granted';
        return (
          <div key={name} style={{ marginTop: 14 }}>
            <div className="row"><span>{label}</span><b>{s === undefined ? '…' : ok ? 'Allowed' : s === 'denied' ? 'Blocked' : 'Not allowed yet'}</b></div>
            <p className="dim" style={{ marginTop: 4 }}>{why}</p>
            {!ok && s !== undefined && (
              s === 'denied'
                ? <button className="btn" onClick={() => FitPilot.openAppSettings().catch(() => undefined)}>Open app settings</button>
                : <button className="btn" disabled={busy === name} onClick={() => allow(name)}>{busy === name ? 'Asking' : `Allow ${label.split(' ')[0].toLowerCase()}`}</button>
            )}
          </div>
        );
      })}
      {isNative && <button className="link" onClick={() => FitPilot.openAppSettings().catch(() => undefined)}>Open all app permissions</button>}
    </div>
  );
}
