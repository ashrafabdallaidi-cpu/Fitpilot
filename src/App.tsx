import { useEffect, useRef, useState } from 'react';
import { Home, Footprints, Dumbbell, TrendingUp, User } from 'lucide-react';
import { AuthProvider, AuthScreen, NewPasswordScreen, useAuth } from './auth';
import { Brand } from './brand';
import { supabase } from './lib/supabase';
import { FitPilot, isNative } from './native';
import { useAutoSync } from './syncCard';
import { HomeScreen, RunScreen, WorkoutsScreen, ProgressScreen, ProfileScreen } from './screens';

const tabs = [
  { id: 'home', label: 'Home', Icon: Home, View: HomeScreen },
  { id: 'run', label: 'Run', Icon: Footprints, View: RunScreen },
  { id: 'workouts', label: 'Workouts', Icon: Dumbbell, View: WorkoutsScreen },
  { id: 'progress', label: 'Progress', Icon: TrendingUp, View: ProgressScreen },
  { id: 'profile', label: 'Profile', Icon: User, View: ProfileScreen },
] as const;

function Shell() {
  const [active, setActive] = useState<(typeof tabs)[number]['id']>('home');
  const { View } = tabs.find((t) => t.id === active)!;
  // When saved history is downloaded onto this phone, the open screen reloads so it shows it straight away
  const [restored, setRestored] = useState(0);
  useEffect(() => {
    const bump = () => setRestored((n) => n + 1);
    window.addEventListener('fp-restored', bump);
    return () => window.removeEventListener('fp-restored', bump);
  }, []);
  // The morning alarm has been removed. Cancel any that an earlier version left scheduled, so none ring.
  useEffect(() => { if (isNative) FitPilot.cancelAlarms().catch(() => undefined); }, []);
  useAutoSync();
  // A new tab starts at the top instead of keeping the previous tab's scroll position
  const screenRef = useRef<HTMLElement>(null);
  useEffect(() => { screenRef.current?.scrollTo?.(0, 0); }, [active]);
  return (
    <div className="app">
      <main className="screen" ref={screenRef}>
        <View key={restored} />
      </main>
      <nav aria-label="Main">
        {tabs.map(({ id, label, Icon }) => (
          <button key={id} aria-current={id === active ? 'page' : undefined} onClick={() => setActive(id)}>
            <Icon size={20} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Gate() {
  const { session, ready, recovering } = useAuth();
  if (!ready) return <main className="screen"><Brand /><p className="dim">Loading</p></main>;
  if (recovering) return <NewPasswordScreen />;
  if (!supabase) {
    return (
      <main className="screen">
        <Brand />
        <div className="card">
          <h2 style={{ margin: 0 }}>Not connected</h2>
          <p className="dim" style={{ marginTop: 8 }}>This build has no Supabase connection, so there is nowhere to save accounts. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and build again.</p>
        </div>
      </main>
    );
  }
  if (!session) return <AuthScreen />;
  return <Shell />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
