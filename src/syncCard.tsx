import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { pending, runSync } from './sync';
import { load } from './store';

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
    window.addEventListener('fp-sync-now', go);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('online', go);
      window.removeEventListener('fp-sync-now', go);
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
    return () => window.removeEventListener('fp-synced', f);
  }, []);
  const sb = supabase;
  if (!sb || !session) return null;
  const uid = session.user.id;
  const last = load<number | null>('lastSync', null);
  const error = load<string>('syncError', '');
  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Backup and sync</h2>
      <div className="row"><span>Waiting to upload</span><b>{pending()}</b></div>
      <div className="row"><span>Last sync</span><b>{last ? new Date(last).toLocaleString() : 'Never'}</b></div>
      {error && <p className="msg err" role="alert">{error}</p>}
      <button className="btn" disabled={busy} onClick={async () => { setBusy(true); await runSync(sb, uid); setBusy(false); }}>{busy ? 'Syncing' : 'Sync now'}</button>
      <p className="dim" style={{ marginTop: 8 }}>Everything works offline. Uploads happen automatically when you are online.</p>
    </div>
  );
}
