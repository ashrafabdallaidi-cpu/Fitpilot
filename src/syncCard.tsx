import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { pending, runSync } from './sync';
import { load } from './store';
import { isOffline } from './lib/network';

/** Uploads in the background: at start, every 5 minutes, when the app returns to view, and when the phone comes back online. */
export function useAutoSync() {
  const { session } = useAuth();
  const uid = session?.user.id;
  useEffect(() => {
    const sb = supabase;
    if (!sb || !uid) return;
    const go = () => { void runSync(sb, uid); };
    const visible = () => { if (document.visibilityState === 'visible') go(); };
    go();
    const id = window.setInterval(go, 5 * 60_000);
    window.addEventListener('online', go);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('online', go);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [uid]);
}

export function SyncCard() {
  const { session } = useAuth();
  const [, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const f = () => setTick((t) => t + 1);
    window.addEventListener('fp-synced', f);
    window.addEventListener('online', f);
    window.addEventListener('offline', f);
    return () => {
      window.removeEventListener('fp-synced', f);
      window.removeEventListener('online', f);
      window.removeEventListener('offline', f);
    };
  }, []);
  const sb = supabase;
  if (!sb || !session) return null;
  const uid = session.user.id;
  const last = load<number | null>('lastSync', null);
  const error = load<string>('syncError', '');
  const offline = isOffline() || load<boolean>('unreachable', false);
  const onPhone = load<string | null>('restoredFor', null) === uid;
  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Backup and sync</h2>
      <div className="row"><span>Connection</span><b>{offline ? 'Offline' : 'Online'}</b></div>
      <div className="row"><span>Waiting to upload</span><b>{pending()}</b></div>
      <div className="row"><span>Saved history on this phone</span><b>{onPhone ? 'Yes' : 'Connect once'}</b></div>
      <div className="row"><span>Last sync</span><b>{last ? new Date(last).toLocaleString() : 'Never'}</b></div>
      {error && <p className="msg err" role="alert">{error}</p>}
      <button className="btn" disabled={busy} onClick={async () => { setBusy(true); await runSync(sb, uid); setBusy(false); }}>{busy ? 'Syncing' : 'Sync now'}</button>
      <p className="dim" style={{ marginTop: 8 }}>Everything works offline, like downloaded music. Uploads happen by themselves when you are online.</p>
    </div>
  );
}
