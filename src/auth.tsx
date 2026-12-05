import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { App as CapApp } from '@capacitor/app';
import { Brand } from './brand';
import { setStoreUser } from './store';

// The web dashboard returns to its own address; the Android app returns through its custom link
const RESET_REDIRECT = import.meta.env.VITE_TARGET === 'web' ? window.location.origin : 'com.ashraf.fitpilot://auth';

interface AuthState {
  session: Session | null;
  ready: boolean;
  signOut: () => Promise<void>;
  recovering: boolean;
  endRecovery: () => void;
}
const Ctx = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const c = useContext(Ctx);
  if (!c) throw new Error('AuthProvider is missing');
  return c;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    // The device's working copy follows whoever is signed in, so it is switched before anything renders for them
    const apply = (s: Session | null) => { setStoreUser(s?.user.id ?? null); setSession(s); };
    sb.auth.getSession().then(({ data }) => apply(data.session)).catch(() => undefined).finally(() => setReady(true));
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      apply(s);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // The password-reset email opens the app through com.ashraf.fitpilot://auth with tokens in the link
  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    const handle = async (url: string) => {
      const params = new URLSearchParams(url.includes('#') ? url.split('#')[1] : (url.split('?')[1] ?? ''));
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      if (params.get('type') !== 'recovery' || !accessToken || !refreshToken) return;
      const { error } = await sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      if (!error) setRecovering(true);
    };
    let remove: (() => void) | undefined;
    CapApp.addListener('appUrlOpen', (e) => { void handle(e.url); }).then((h) => { remove = () => { void h.remove(); }; }).catch(() => undefined);
    CapApp.getLaunchUrl().then((r) => { if (r?.url) void handle(r.url); }).catch(() => undefined);
    return () => remove?.();
  }, []);

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
  };

  return <Ctx.Provider value={{ session, ready, signOut, recovering, endRecovery: () => setRecovering(false) }}>{children}</Ctx.Provider>;
}

type Mode = 'signin' | 'signup' | 'reset';

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit() {
    const sb = supabase;
    if (!sb) return;
    setMsg(null);
    if (!email.includes('@')) return setMsg({ ok: false, text: 'Enter a valid email address.' });
    if (mode === 'signup' && !name.trim()) return setMsg({ ok: false, text: 'Enter your name.' });
    if (mode !== 'reset' && password.length < 8) return setMsg({ ok: false, text: 'Password must be at least 8 characters.' });
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() } } });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: 'Account created. Check your email to confirm it, then sign in.' });
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: RESET_REDIRECT });
        if (error) throw error;
        setMsg({ ok: true, text: 'If that email has an account, a reset link is on its way.' });
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Reset password';
  return (
    <main className="screen">
      <Brand />
      <p className="dim">{mode === 'signup' ? 'Create your account. You will add your details next.' : 'Sign in to your account.'}</p>
      <div className="card">
        <h2 style={{ margin: 0 }}>{title}</h2>
        {mode === 'signup' && (
          <>
            <label className="lbl" htmlFor="name">Name</label>
            <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </>
        )}
        <label className="lbl" htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {mode !== 'reset' && (
          <>
            <label className="lbl" htmlFor="pw">Password</label>
            <input id="pw" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          </>
        )}
        {msg && <p className={`msg ${msg.ok ? 'ok' : 'err'}`} role="status">{msg.text}</p>}
        <button className="btn" disabled={busy} onClick={submit}>{busy ? 'Please wait' : mode === 'reset' ? 'Send reset link' : title}</button>
      </div>
      {mode !== 'signin' && <button className="link" onClick={() => setMode('signin')}>I already have an account</button>}
      {mode === 'signin' && <button className="link" onClick={() => setMode('signup')}>Create an account</button>}
      {mode === 'signin' && <button className="link" onClick={() => setMode('reset')}>Forgot password</button>}
    </main>
  );
}

export function NewPasswordScreen() {
  const { endRecovery } = useAuth();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function submit() {
    const sb = supabase;
    if (!sb) return;
    if (pw.length < 8) return setMsg('Password must be at least 8 characters.');
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setMsg(error.message);
    endRecovery();
  }

  return (
    <main className="screen">
      <h1>Set a new password</h1>
      <div className="card">
        <label className="lbl" htmlFor="np">New password</label>
        <input id="np" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {msg && <p className="msg err" role="alert">{msg}</p>}
        <button className="btn" disabled={busy} onClick={submit}>{busy ? 'Please wait' : 'Save password'}</button>
      </div>
    </main>
  );
}

/** Shown when the build was made without the Supabase address and key. The app cannot store anything without them. */
export function ConfigMissing() {
  return (
    <main className="screen">
      <Brand />
      <div className="card">
        <h2 style={{ margin: 0 }}>Not connected</h2>
        <p className="dim" style={{ marginTop: 6 }}>
          This build has no Supabase connection. In GitHub, add VITE_SUPABASE_URL as a repository variable and VITE_SUPABASE_ANON_KEY as a repository secret, then build the app again.
        </p>
      </div>
    </main>
  );
}
