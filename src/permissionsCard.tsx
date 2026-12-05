import { useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { FitPilot, isNative } from './native';
import { PERMISSIONS, androidMajor, effectiveState, stateLabel } from './permissions';

/** Shows which permissions are on, lets you turn one on, and opens Android's full permission page for the app. */
export function PermissionsCard() {
  const [states, setStates] = useState<Record<string, string> | null>(null);
  const [note, setNote] = useState('');
  const major = androidMajor(navigator.userAgent);

  const refresh = () => FitPilot.checkPermissions().then(setStates).catch(() => undefined);
  useEffect(() => {
    if (!isNative) return;
    void refresh();
    // Coming back from Android's settings page: show what changed
    let remove: (() => void) | undefined;
    CapApp.addListener('appStateChange', (s) => { if (s.isActive) void refresh(); }).then((h) => { remove = () => { void h.remove(); }; }).catch(() => undefined);
    return () => remove?.();
  }, []);
  if (!isNative) return null;

  async function allow(alias: string) {
    setNote('');
    await FitPilot.requestPermissions({ permissions: [alias] }).catch(() => null);
    const next = await FitPilot.checkPermissions().catch(() => null);
    if (next) setStates(next);
    if (next && next[alias] !== 'granted') setNote('Android did not turn it on. Tap Open all app permissions and switch it on there.');
  }

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Permissions</h2>
      {PERMISSIONS.map(({ alias, label, why }) => {
        const state = effectiveState(alias, states?.[alias], major);
        return (
          <div key={alias}>
            <div className="row">
              <span>{label}</span>
              <b>{stateLabel(state)}</b>
            </div>
            <p className="dim" style={{ marginTop: 0 }}>{why}</p>
            {state !== undefined && state !== 'granted' && <button className="mini" onClick={() => void allow(alias)}>Allow</button>}
          </div>
        );
      })}
      {note && <p className="msg err" role="status">{note}</p>}
      <button className="link" onClick={() => FitPilot.openAppSettings().catch(() => undefined)}>Open all app permissions</button>
    </div>
  );
}
