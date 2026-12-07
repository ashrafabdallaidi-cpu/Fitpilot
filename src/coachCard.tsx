import { useState } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { ageOf, getProfile } from './data/profile';
import { dailyLimit } from './calories';
import { phaseOf } from './data/program';
import { programmeNow } from './programme';
import { explainCoachFailure, fetchFailure } from './coachErrors';

/** Works out why the coach function failed: no connection, not deployed, no key, or Google refusing. */
async function describeFailure(error: unknown): Promise<string> {
  const e = error as { name?: string; message?: string; context?: Response } | null;
  if (e?.name === 'FunctionsFetchError' || !navigator.onLine) return explainCoachFailure(fetchFailure(e, navigator.onLine));
  if (e?.name === 'FunctionsHttpError' && e.context) {
    let body: { error?: string; upstream?: number } = {};
    try { body = await e.context.json(); } catch { /* the reply was not JSON */ }
    return explainCoachFailure({ status: e.context.status, message: body.error, upstream: body.upstream });
  }
  return explainCoachFailure({ status: null });
}

export function CoachCard() {
  const { session } = useAuth();
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [shareNotes, setShareNotes] = useState(false);
  const sb = supabase;
  if (!sb || !session) return null;

  const ask = async () => {
    if (q.trim().length < 2) return;
    if (!navigator.onLine) { setAnswer(explainCoachFailure({ status: null, offline: true })); return; } // the coach needs internet; everything else works without it
    setBusy(true);
    setAnswer('');
    const { week } = programmeNow();
    const me = getProfile();
    const age = ageOf(me);
    const limit = dailyLimit(me);
    const facts = [
      `Programme week ${week} of 12 (${phaseOf(week).name})`,
      age !== null ? `age ${age}` : '', me.heightCm ? `height ${me.heightCm} cm` : '', me.weightKg ? `weight ${me.weightKg} kg` : '',
      limit ? `daily calorie limit ${limit} kcal` : '',
    ].filter(Boolean).join(', ');
    const notes = shareNotes && me.conditions.trim() ? ` Health notes from the user: ${me.conditions.trim().slice(0, 150)}.` : '';
    const context = `${facts}. Trains at home or at a gym.${notes}`.slice(0, 400); // the function reads at most 400 characters
    const { data, error } = await sb.functions.invoke('coach', { body: { question: q.trim(), context } });
    if (error) {
      setAnswer(await describeFailure(error));
    } else {
      setAnswer(data?.answer ? String(data.answer) : 'The coach did not send an answer. Try again.');
    }
    setBusy(false);
  };

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Ask the coach</h2>
      <p className="dim" style={{ marginTop: 6 }}>Your question, age, height, weight, calorie limit and programme week are sent to Google’s Gemini to answer. Your name is not. Your health notes are sent only if you switch them on below. This is general fitness guidance, not medical advice.</p>
      <div className="chips">
        <button className={`chip ${shareNotes ? 'on' : ''}`} aria-pressed={shareNotes} onClick={() => setShareNotes(!shareNotes)}>Send my health notes</button>
      </div>
      <label className="lbl" htmlFor="coach-q">Your question</label>
      <textarea id="coach-q" maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} />
      <button className="btn" disabled={busy} onClick={ask}>{busy ? 'Thinking' : 'Ask'}</button>
      {answer && <p style={{ marginTop: 12 }}>{answer}</p>}
    </div>
  );
}
