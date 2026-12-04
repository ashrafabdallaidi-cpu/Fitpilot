import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import cover from './cover.jpg';
import { adoptLegacyData, setStoreScope } from './store';
import { cleanUsername, hydrateFromUser, loginEmail, pushProfile, validUsername } from './account';
import { ACTIVITY, GOALS } from './calories';
import { emptyProfile, HEIGHT_RANGE, inRange, parseNum, WEIGHT_RANGE, ageOn, type Activity, type Goal, type Profile, type Sex } from './data/profile';
import { isoToday } from './log';

// Accounts are a username and a password. The username becomes an address on this domain, which is never emailed.
// Set VITE_USERNAME_EMAIL_DOMAIN to a domain you own if you want a different one.
export const EMAIL_DOMAIN = (import.meta.env.VITE_USERNAME_EMAIL_DOMAIN as string | undefined) || 'fitpilot-accounts.com';

interface AuthState {
  session: Session | null;
  ready: boolean;
  signOut: () => Promise<void>;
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

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    // The storage scope must be set before anything renders for this account
    const apply = (s: Session | null) => {
      if (s) {
        setStoreScope(s.user.id);
        adoptLegacyData(s.user.id);
        hydrateFromUser(s.user);
      } else {
        setStoreScope(null);
      }
      setSession(s);
    };
    sb.auth.getSession().then(({ data }) => apply(data.session)).catch(() => undefined).finally(() => setReady(true));
    const { data } = sb.auth.onAuthStateChange((_event, s) => apply(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
  };

  return <Ctx.Provider value={{ session, ready, signOut }}>{children}</Ctx.Provider>;
}

function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  if (/already registered|already been registered/i.test(m)) return 'That username is already taken. Choose another one.';
  if (/invalid login credentials/i.test(m)) return 'Wrong username or password.';
  if (/not confirmed/i.test(m)) return 'This account is waiting for email confirmation. In Supabase, open Authentication, Providers, Email and turn off Confirm email.';
  if (/email.*invalid|invalid.*email/i.test(m)) return 'Supabase rejected the address FITPILOT builds from the username. Set VITE_USERNAME_EMAIL_DOMAIN to a domain you own and rebuild.';
  if (/failed to fetch|network/i.test(m)) return 'No connection. Check your internet and try again.';
  return m || 'Something went wrong. Try again.';
}

const SEX_OPTIONS: [Sex, string][] = [['male', 'Male'], ['female', 'Female'], ['other', 'Other']];

export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [f, setF] = useState({ username: '', password: '', name: '', dob: '', sex: '' as Sex | '', height: '', weight: '', activity: 'light' as Activity, goal: 'maintain' as Goal });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const today = isoToday();

  async function submit() {
    const sb = supabase;
    if (!sb) return;
    setMsg('');
    const username = cleanUsername(f.username);
    if (mode === 'signin') {
      if (!username || !f.password) return setMsg('Enter your username and password.');
    } else {
      const height = parseNum(f.height), weight = parseNum(f.weight);
      const age = /^\d{4}-\d{2}-\d{2}$/.test(f.dob) && f.dob <= today ? ageOn(f.dob) : NaN;
      if (!validUsername(username)) return setMsg('Username: 3 to 20 letters, numbers, dots, dashes or underscores.');
      if (f.password.length < 8) return setMsg('Password must be at least 8 characters.');
      if (!f.name.trim()) return setMsg('Enter your name.');
      if (!(age >= 5 && age <= 100)) return setMsg('Enter your date of birth.');
      if (!f.sex) return setMsg('Choose male, female or other.');
      if (!inRange(height, HEIGHT_RANGE)) return setMsg(`Height must be between ${HEIGHT_RANGE[0]} and ${HEIGHT_RANGE[1]} cm.`);
      if (!inRange(weight, WEIGHT_RANGE)) return setMsg(`Weight must be between ${WEIGHT_RANGE[0]} and ${WEIGHT_RANGE[1]} kg.`);
    }
    setBusy(true);
    try {
      const email = loginEmail(username, EMAIL_DOMAIN);
      if (mode === 'signin') {
        const { error } = await sb.auth.signInWithPassword({ email, password: f.password });
        if (error) throw error;
      } else {
        // Every detail goes into the account itself, so it follows the person to any phone
        const profile: Profile = {
          ...emptyProfile, name: f.name.trim(), dob: f.dob, sex: f.sex, heightCm: parseNum(f.height), weightKg: parseNum(f.weight),
          activity: f.activity, goal: f.goal,
        };
        const { data, error } = await sb.auth.signUp({
          email, password: f.password, options: { data: { full_name: profile.name, fp_profile: { ...profile, programStart: today } } },
        });
        if (error) throw error;
        if (!data.session || !data.user) {
          setMsg('Account created, but Supabase wants email confirmation first. In Supabase, open Authentication, Providers, Email and turn off Confirm email, then sign in.');
        } else {
          setStoreScope(data.user.id);
          hydrateFromUser(data.user);
          void pushProfile(sb, data.user.id, { account: false });
        }
      }
    } catch (e) {
      setMsg(friendly(e));
    } finally {
      setBusy(false);
    }
  }

  const signup = mode === 'signup';
  return (
    <div className="cover-screen">
      <main className="screen">
        <img className="cover" src={cover} alt="FITPILOT" />
        <p className="dim" style={{ textAlign: 'center' }}>Your personal fitness coach</p>
        <div className="card">
          <h2>{signup ? 'Create your account' : 'Sign in'}</h2>
          <label className="lbl" htmlFor="u">Username</label>
          <input id="u" autoCapitalize="none" autoCorrect="off" autoComplete="username" value={f.username} onChange={set('username')} />
          <label className="lbl" htmlFor="pw">Password</label>
          <input id="pw" type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
          {signup && (
            <>
              <h2 style={{ marginTop: 22 }}>About you</h2>
              <p className="dim">FITPILOT uses these to set your calorie limit and estimate calories burnt. Your age is worked out from your birth date, so it updates by itself.</p>
              <label className="lbl" htmlFor="n">Your name</label>
              <input id="n" autoComplete="name" value={f.name} onChange={set('name')} />
              <label className="lbl" htmlFor="d">Date of birth</label>
              <input id="d" type="date" max={today} value={f.dob} onChange={set('dob')} />
              <label className="lbl" htmlFor="s">Sex (used for the calorie formula)</label>
              <select id="s" value={f.sex} onChange={set('sex')}>
                <option value="">Choose</option>
                {SEX_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <div className="grid2">
                <div><label className="lbl" htmlFor="h">Height (cm)</label><input id="h" inputMode="decimal" value={f.height} onChange={set('height')} /></div>
                <div><label className="lbl" htmlFor="w">Weight (kg)</label><input id="w" inputMode="decimal" value={f.weight} onChange={set('weight')} /></div>
              </div>
              <label className="lbl" htmlFor="g">Goal</label>
              <select id="g" value={f.goal} onChange={set('goal')}>
                {(Object.keys(GOALS) as Goal[]).map((g) => <option key={g} value={g}>{GOALS[g]}</option>)}
              </select>
              <label className="lbl" htmlFor="a">How active are you in a normal week?</label>
              <select id="a" value={f.activity} onChange={set('activity')}>
                {(Object.keys(ACTIVITY) as Activity[]).map((a) => <option key={a} value={a}>{ACTIVITY[a].label}</option>)}
              </select>
            </>
          )}
          {msg && <p className="msg err" role="alert">{msg}</p>}
          <button className="btn" disabled={busy} onClick={submit}>{busy ? 'Please wait' : signup ? 'Create account' : 'Sign in'}</button>
        </div>
        <button className="link" onClick={() => { setMode(signup ? 'signin' : 'signup'); setMsg(''); }}>
          {signup ? 'I already have an account' : 'Create an account'}
        </button>
      </main>
    </div>
  );
}

/** Shown when the build has no Supabase values, instead of quietly storing data on the phone. */
export function ConfigMissing() {
  return (
    <main className="screen">
      <h1>Not connected</h1>
      <div className="card">
        <p>This build of FITPILOT has no Supabase settings, so it cannot sign anyone in or save anything.</p>
        <p className="dim" style={{ marginTop: 10 }}>
          Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (in GitHub: Settings, Secrets and variables, Actions) and build the app again.
        </p>
      </div>
    </main>
  );
}
