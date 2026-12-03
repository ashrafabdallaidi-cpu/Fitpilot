import { useState } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { ageOn, profile } from './data/profile';
import { phaseOf, programmeDay } from './data/program';
import { load } from './store';

export function CoachCard() {
  const { session } = useAuth();
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const sb = supabase;
  if (!sb || !session) return null;

  const ask = async () => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setAnswer('');
    const { week } = programmeDay();
    const kg = load<number | null>('weightKg', null);
    const context = `Programme week ${week} of 12 (${phaseOf(week).name}). Age ${ageOn(profile.dob)}, height ${profile.heightCm} cm${kg ? `, weight ${kg} kg` : ''}. Home equipment only.`;
    const { data, error } = await sb.functions.invoke('coach', { body: { question: q.trim(), context } });
    setBusy(false);
    setAnswer(error || !data?.answer ? 'The coach is unavailable right now. Your workouts still work offline.' : String(data.answer));
  };

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Ask the coach</h2>
      <p className="dim" style={{ marginTop: 6 }}>Your question, age, height, weight and programme week are sent to Google’s Gemini to answer. Your name is not. This is general fitness guidance, not medical advice.</p>
      <label className="lbl" htmlFor="coach-q">Your question</label>
      <textarea id="coach-q" maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} />
      <button className="btn" disabled={busy} onClick={ask}>{busy ? 'Thinking' : 'Ask'}</button>
      {answer && <p style={{ marginTop: 12 }}>{answer}</p>}
    </div>
  );
}
