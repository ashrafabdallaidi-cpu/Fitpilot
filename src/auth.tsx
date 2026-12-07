import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { authStorageKey, supabase } from './lib/supabase';
import { isOffline } from './lib/network';
import { savedSession } from './lib/savedSession';
import { App as CapApp } from '@capacitor/app';
import { Logo } from './brand';
import { clearAll, load, save } from './store';
import { DEFAULT_LOGIN_DOMAIN, MIN_PASSWORD, loginEmail } from './lib/login';
import { ACTIVITY, GOALS } from './calories';
import { HEIGHT_RANGE, WEIGHT_RANGE, getProfile, inRange, parseNum, type Activity, type Experience, type Goal, type Profile, type Sex } from './data/profile';
import { metaOf, pullProfile } from './data/profileCloud';
import { syncPlan } from './data/planCloud';
import { DobPicker, validDob } from './dobPicker';

// The web dashboard returns to its own address; the Android app returns through its custom link
const RESET_REDIRECT = import.meta.env.VITE_TARGET === 'web' ? window.location.origin : 'com.ashraf.fitpilot://auth';
// Usernames are turned into addresses on this domain. Set VITE_LOGIN_DOMAIN to use your own.
export const LOGIN_DOMAIN = ((import.meta.env.VITE_LOGIN_DOMAIN as string | undefined) ?? '').trim() || DEFAULT_LOGIN_DOMAIN;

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

// Set just before an account is created, so the new account never inherits what an earlier person left on this phone
let creatingAccount = false;

/** Makes sure the data on this phone belongs to whoever just signed in. */
function adoptPhone(uid: string) {
  const owner = load<string | null>('owner', null);
  if (creatingAccount || (owner && owner !== uid)) clearAll();
  creatingAccount = false;
  save('owner', uid);
}

const within = <T,>(p: Promise<T>, ms: number): Promise<T | undefined> =>
  Promise.race([p, new Promise<undefined>((resolve) => { setTimeout(() => resolve(undefined), ms); })]);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [booted, setBooted] = useState(!supabase);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [recovering, setRecovering] = useState(false);
  const uid = session?.user.id ?? null;

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    // Starting with no internet must still open the app: wait only briefly for Supabase, then use the sign-in saved on the phone
    // With no connection at all the wait is only long enough for a still-valid saved sign-in, which Supabase reads from the phone
    within(sb.auth.getSession().then(({ data }) => data.session).catch(() => null), isOffline() ? 400 : 4000)
      .then((s) => setSession(s ?? savedSession(authStorageKey)))
      .finally(() => setBooted(true));
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      setSession(s ?? (event === 'INITIAL_SESSION' ? savedSession(authStorageKey) : null));
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Once per sign-in: claim this phone, then load the person's details from Supabase
  useEffect(() => {
    const sb = supabase;
    if (!sb || !session) { setLoadedFor(null); return; }
    const user = session.user;
    let live = true;
    adoptPhone(user.id);
    // The details first, then the weekly plan: both live on the account
    const pulling = pullProfile(sb, user).catch(() => undefined).then(() => syncPlan(sb, user)).catch(() => undefined);
    void pulling.then(() => { if (live) window.dispatchEvent(new Event('fp-profile')); });
    // A phone that already has the person's details opens almost at once, and with no internet it does not wait at all.
    // Only a phone with no details yet waits for them.
    const wait = isOffline() ? 0 : getProfile().dob ? 2500 : 8000;
    void within(pulling, wait).then(() => { if (live) setLoadedFor(user.id); });
    return () => { live = false; };
  }, [uid]);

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

  // The data stays on the phone after signing out, so signing back in is instant. It is cleared when a different person signs in.
  const signOut = async () => {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      // No internet: sign out of this phone anyway. The sign-in is revoked on the server the next time it is online.
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
  };

  const ready = booted && (!session || loadedFor === session.user.id);
  return <Ctx.Provider value={{ session, ready, signOut, recovering, endRecovery: () => setRecovering(false) }}>{children}</Ctx.Provider>;
}

type Mode = 'signin' | 'signup' | 'reset';

interface Details {
  name: string; dob: string; sex: Sex | ''; height: string; weight: string; goal: Goal; activity: Activity;
  experience: Experience; runningAbility: string; conditions: string;
}
const blank: Details = { name: '', dob: '', sex: '', height: '', weight: '', goal: 'maintain', activity: 'light', experience: '', runningAbility: '', conditions: '' };

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('signin');
  const [step, setStep] = useState<1 | 2>(1);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [d, setD] = useState<Details>(blank);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fail = (text: string) => { setMsg({ ok: false, text }); return false; };
  const setDetail = (k: keyof Details) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const go = (m: Mode) => { setMode(m); setStep(1); setMsg(null); };

  const friendly = (e: unknown, madeUp: boolean): string => {
    const text = e instanceof Error ? e.message : '';
    if (/invalid login|invalid credentials/i.test(text)) return madeUp ? 'Wrong username or password.' : 'Wrong email or password.';
    if (/already registered|already exists/i.test(text)) return 'That username is taken. Choose another one.';
    if (/not confirmed/i.test(text)) return 'This account has to be confirmed first. Switch off “Confirm email” in Supabase, then try again.';
    if (madeUp && /email/i.test(text) && /invalid|valid/i.test(text)) return 'Supabase did not accept a username-based sign-up. Sign up with an email address instead, or see the README (“Username sign-in”).';
    if (/rate limit|too many/i.test(text)) return 'Too many tries. Wait a minute and try again.';
    if (/fetch|network/i.test(text)) return 'No connection. Check your internet and try again.';
    return text || 'Something went wrong. Check your connection and try again.';
  };

  function nextStep() {
    setMsg(null);
    if (!loginEmail(username, LOGIN_DOMAIN)) {
      return fail(username.includes('@') ? 'That email address does not look right.' : 'Username: 3 to 30 letters or numbers. You can also use . _ and -.');
    }
    if (password.length < MIN_PASSWORD) return fail(`Password must be at least ${MIN_PASSWORD} characters.`);
    if (password !== again) return fail('The two passwords are not the same.');
    setStep(2);
  }

  async function submit() {
    const sb = supabase;
    if (!sb) return;
    setMsg(null);
    const email = loginEmail(username, LOGIN_DOMAIN);
    if (!email) return fail('Enter your username and password.');
    const madeUp = !username.includes('@');
    if (mode === 'signin' && !password) return fail('Enter your password.');

    let profile: Profile | null = null;
    if (mode === 'signup') {
      const height = parseNum(d.height), weight = parseNum(d.weight);
      if (!d.name.trim()) return fail('Enter your name.');
      if (!validDob(d.dob)) return fail('Choose the day, month and year you were born.');
      if (!d.sex) return fail('Choose your sex. It is used in the calorie formula.');
      if (!inRange(height, HEIGHT_RANGE)) return fail(`Height must be between ${HEIGHT_RANGE[0]} and ${HEIGHT_RANGE[1]} cm.`);
      if (!inRange(weight, WEIGHT_RANGE)) return fail(`Weight must be between ${WEIGHT_RANGE[0]} and ${WEIGHT_RANGE[1]} kg.`);
      profile = {
        name: d.name.trim(), dob: d.dob, sex: d.sex, heightCm: height, weightKg: weight, activity: d.activity, goal: d.goal,
        conditions: d.conditions.trim(), experience: d.experience, runningAbility: d.runningAbility.trim(), units: 'metric',
      };
    }

    if (isOffline()) return fail('You are offline. Signing in or creating an account needs internet this one time. After that the app works without it.');

    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'signup' && profile) {
        creatingAccount = true;
        // Every detail goes on the account itself, so nothing is lost even if the account has to be confirmed first
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { ...metaOf(profile), username: username.trim().toLowerCase() } } });
        if (error) throw error;
        if (!data.session) {
          creatingAccount = false;
          setMsg({ ok: true, text: 'Account created. Confirm it from the email we sent, then sign in.' });
        }
      } else {
        if (!username.includes('@')) return fail('Password reset works by email, so enter the email address you signed up with.');
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: RESET_REDIRECT });
        if (error) throw error;
        setMsg({ ok: true, text: 'If that email has an account, a reset link is on its way.' });
      }
    } catch (e) {
      creatingAccount = false;
      setMsg({ ok: false, text: friendly(e, madeUp) });
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Reset password';
  const heading = mode === 'signup' && step === 2 ? 'About you' : title;
  const identifierLabel = mode === 'reset' ? 'Email' : 'Username';
  return (
    <main className="screen">
      {!(mode === 'signup' && step === 2) && (
        <div style={{ textAlign: 'center', padding: '28px 0 12px' }}>
          <Logo size={170} />
          <p className="dim" style={{ marginTop: 14 }}>Your personal fitness coach</p>
        </div>
      )}
      <div className="card">
        <h2 style={{ margin: 0 }}>{heading}</h2>

        {(mode !== 'signup' || step === 1) && (
          <>
            <label className="lbl" htmlFor="username">{identifierLabel}</label>
            <input id="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
            {mode !== 'reset' && (
              <>
                <label className="lbl" htmlFor="pw">Password</label>
                <input id="pw" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
              </>
            )}
            {mode === 'signup' && (
              <>
                <label className="lbl" htmlFor="pw2">Repeat password</label>
                <input id="pw2" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
                <p className="dim" style={{ marginTop: 8 }}>There is no email to recover a username account, so keep your password safe.</p>
              </>
            )}
          </>
        )}

        {mode === 'signup' && step === 2 && (
          <>
            <p className="dim" style={{ marginTop: 8 }}>FITPILOT uses these to set your calorie limit and estimate calories burnt. Your age is worked out from your birth date, so it updates by itself.</p>
            <label className="lbl" htmlFor="su-name">Your name</label>
            <input id="su-name" autoComplete="name" value={d.name} onChange={setDetail('name')} />
            <p className="lbl">Date of birth</p>
            <DobPicker value={d.dob} onChange={(iso) => setD({ ...d, dob: iso })} />
            <label className="lbl" htmlFor="su-sex">Sex (used for the calorie formula)</label>
            <select id="su-sex" value={d.sex} onChange={setDetail('sex')}>
              <option value="">Choose</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
            </select>
            <div className="grid2">
              <div>
                <label className="lbl" htmlFor="su-h">Height (cm)</label>
                <input id="su-h" inputMode="decimal" value={d.height} onChange={setDetail('height')} />
              </div>
              <div>
                <label className="lbl" htmlFor="su-w">Weight (kg)</label>
                <input id="su-w" inputMode="decimal" value={d.weight} onChange={setDetail('weight')} />
              </div>
            </div>
            <label className="lbl" htmlFor="su-goal">Goal</label>
            <select id="su-goal" value={d.goal} onChange={setDetail('goal')}>
              {(Object.keys(GOALS) as Goal[]).map((g) => <option key={g} value={g}>{GOALS[g]}</option>)}
            </select>
            <label className="lbl" htmlFor="su-act">How active are you in a normal week?</label>
            <select id="su-act" value={d.activity} onChange={setDetail('activity')}>
              {(Object.keys(ACTIVITY) as Activity[]).map((a) => <option key={a} value={a}>{ACTIVITY[a].label}</option>)}
            </select>
            <label className="lbl" htmlFor="su-exp">Fitness experience</label>
            <select id="su-exp" value={d.experience} onChange={setDetail('experience')}>
              <option value="">Not sure</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
            </select>
            <label className="lbl" htmlFor="su-run">Running ability (optional)</label>
            <input id="su-run" placeholder="e.g. can jog 2 minutes without stopping" value={d.runningAbility} onChange={setDetail('runningAbility')} />
            <label className="lbl" htmlFor="su-cond">Health conditions, injuries or allergies (optional)</label>
            <textarea id="su-cond" maxLength={300} value={d.conditions} onChange={setDetail('conditions')} />
          </>
        )}

        {msg && <p className={`msg ${msg.ok ? 'ok' : 'err'}`} role="status">{msg.text}</p>}
        {mode === 'signup' && step === 1
          ? <button className="btn" onClick={nextStep}>Next</button>
          : <button className="btn" disabled={busy} onClick={submit}>{busy ? 'Please wait' : mode === 'reset' ? 'Send reset link' : title}</button>}
        {mode === 'signup' && step === 2 && <button className="link" onClick={() => setStep(1)}>Back</button>}
      </div>
      {mode !== 'signin' && <button className="link" onClick={() => go('signin')}>I already have an account</button>}
      {mode === 'signin' && <button className="link" onClick={() => go('signup')}>Create an account</button>}
      {mode === 'signin' && <button className="link" onClick={() => go('reset')}>Forgot password (email accounts only)</button>}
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
    if (pw.length < MIN_PASSWORD) return setMsg(`Password must be at least ${MIN_PASSWORD} characters.`);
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
