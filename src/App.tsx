import { useEffect, useRef, useState } from 'react';
import { Home, Footprints, Dumbbell, TrendingUp, User } from 'lucide-react';
import { AuthProvider, AuthScreen, ConfigMissing, useAuth } from './auth';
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
  // Alarms were removed. This clears any alarm an older version left scheduled on the phone.
  useEffect(() => { if (isNative) FitPilot.cancelAlarms().catch(() => undefined); }, []);
  useAutoSync();
  // A new tab starts at the top instead of keeping the previous tab's scroll position
  const screenRef = useRef<HTMLElement>(null);
  useEffect(() => { screenRef.current?.scrollTo?.(0, 0); }, [active]);
  return (
    <div className="app">
      <main className="screen" ref={screenRef}>
        <View />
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
  const { session, ready } = useAuth();
  if (!supabase) return <ConfigMissing />;
  if (!ready) return null;
  if (!session) return <AuthScreen />;
  // Keyed by account, so every screen reads that account's data from the start
  return <Shell key={session.user.id} />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
