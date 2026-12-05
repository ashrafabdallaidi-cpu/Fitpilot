import { useEffect, useRef, useState } from 'react';
import { Home, Footprints, Dumbbell, TrendingUp, User } from 'lucide-react';
import { AuthProvider, AuthScreen, ConfigMissing, NewPasswordScreen, useAuth } from './auth';
import { ProfileGate } from './onboarding';
import { supabase } from './lib/supabase';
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
  useAutoSync();
  useEffect(() => {
    const go = (e: Event) => setActive((e as CustomEvent<(typeof tabs)[number]['id']>).detail);
    window.addEventListener('fp-goto', go);
    return () => window.removeEventListener('fp-goto', go);
  }, []);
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
  const { session, ready, recovering } = useAuth();
  if (!ready) return null;
  if (!supabase) return <ConfigMissing />;
  if (recovering) return <NewPasswordScreen />;
  if (!session) return <AuthScreen />;
  return <ProfileGate><Shell /></ProfileGate>;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
