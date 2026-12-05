import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { Brand } from './brand';
import { getProfile } from './data/profile';
import { ProfileEditor } from './profileEditor';
import { pullMeasurements, pullProfile } from './profileCloud';

/**
 * Sits between sign-in and the app. Loads the signed-in user's profile from Supabase, and shows first-time
 * set-up until they have filled it in. If the network is down it falls back to the copy from their last visit.
 */
export function ProfileGate({ children }: { children: ReactNode }) {
  const { session, signOut } = useAuth();
  const uid = session?.user.id;
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [, setRev] = useState(0);

  useEffect(() => {
    const sb = supabase;
    if (!sb || !uid) return;
    let live = true;
    setState('loading');
    pullProfile(sb, uid)
      .then(async (err) => {
        if (!err) await pullMeasurements(sb, uid).catch(() => null); // a failed read just leaves this phone's own copy
        return err;
      })
      .catch((e: unknown) => (e instanceof Error ? e.message : 'Could not reach your account.'))
      .then((err) => {
        if (!live) return;
        if (err && !getProfile().onboarded) { setError(err); setState('failed'); } // nothing to fall back on
        else setState('ready');
      });
    return () => { live = false; };
  }, [uid, attempt]);

  if (state === 'loading') {
    return <main className="screen"><Brand /><p className="dim">Loading your profile</p></main>;
  }
  if (state === 'failed') {
    return (
      <main className="screen">
        <Brand />
        <div className="card">
          <h2 style={{ margin: 0 }}>Could not load your profile</h2>
          <p className="msg err" role="alert">{error}</p>
          <p className="dim">Check your connection and try again.</p>
          <button className="btn" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
        <button className="link" onClick={signOut}>Sign out</button>
      </main>
    );
  }
  if (!getProfile().onboarded) {
    return (
      <main className="screen">
        <Brand />
        <h1>Welcome</h1>
        <ProfileEditor onboarding onSaved={() => setRev((n) => n + 1)} />
        <button className="link" onClick={signOut}>Sign out</button>
      </main>
    );
  }
  return <>{children}</>;
}
