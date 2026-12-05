import { useState } from 'react';
import { ACTIVITY, GOALS, LIMIT_MAX, LIMIT_MIN, caloriePlan, dailyLimit, limitSetting, resetLimitToSuggested, setCustomLimit } from './calories';
import { bmiGuidance, getProfile, missingFields, parseNum } from './data/profile';

/** Shows how the daily calorie limit was worked out, and lets the user keep it or set their own number. */
export function CalorieCard() {
  const [, setTick] = useState(0);
  const [own, setOwn] = useState('');
  const [msg, setMsg] = useState('');
  const refresh = () => setTick((t) => t + 1);

  const p = getProfile();
  const plan = caloriePlan(p);
  const setting = limitSetting();
  const limit = dailyLimit(p);
  const missing = missingFields(p);

  function useOwn() {
    const n = parseNum(own);
    if (n === null || n < LIMIT_MIN || n > LIMIT_MAX) return setMsg(`Enter a number between ${LIMIT_MIN} and ${LIMIT_MAX} kcal.`);
    setCustomLimit(n);
    setOwn('');
    setMsg('');
    refresh();
  }

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Daily calorie limit</h2>
      {limit !== null && (
        <div className="row">
          <span>Your limit{setting.mode === 'custom' ? ' (set by you)' : ' (suggested)'}</span>
          <b>{limit} kcal</b>
        </div>
      )}
      {!plan && <p className="dim" style={{ marginTop: 8 }}>Add your {missing.join(', ')} under Your details and tap Save. FITPILOT then works out a limit from them.</p>}
      {plan && (
        <>
          <div className="row"><span>Resting energy (BMR)</span><b>{plan.bmr} kcal</b></div>
          <div className="row"><span>To stay the same weight (estimate)</span><b>{plan.maintenance} kcal</b></div>
          <div className="row"><span>Suggested for “{GOALS[p.goal]}”</span><b>{plan.limit} kcal</b></div>
          <div className="row"><span>Expected change</span><b>{plan.weeklyKg === 0 ? 'None' : `${plan.weeklyKg > 0 ? '+' : ''}${plan.weeklyKg} kg a week`}</b></div>
          <div className="row"><span>Protein</span><b>{plan.protein[0]}–{plan.protein[1]} g a day</b></div>
          <div className="row"><span>BMI</span><b>{plan.bmi}</b></div>
          <p className="dim" style={{ marginTop: 8 }}>{bmiGuidance(plan.bmi)}</p>
          {plan.notes.map((n) => <p key={n} className="msg err">{n}</p>)}
          <p className="dim" style={{ marginTop: 8 }}>
            Worked out with the Mifflin-St Jeor formula and your activity level ({ACTIVITY[p.activity].label.toLowerCase()}). It is an estimate. Weigh yourself once a week and update it under My measurements in Profile. If your weight has not moved after two weeks, lower the limit by about 100 kcal. If you lose more than 0.5 kg a week or feel weak, raise it.
          </p>
        </>
      )}
      {p.conditions.trim() && <p className="msg err">You noted a health condition. Check this limit with your doctor or a dietitian before you follow it.</p>}

      <label className="lbl" htmlFor="cl-own">Set your own limit (kcal a day)</label>
      <input id="cl-own" inputMode="numeric" value={own} placeholder={limit !== null ? String(limit) : 'e.g. 2000'} onChange={(e) => setOwn(e.target.value)} />
      {msg && <p className="msg err" role="alert">{msg}</p>}
      {plan && setting.mode === 'custom' && setting.value !== null && setting.value < plan.floor && (
        <p className="msg err">Your limit is below {plan.floor} kcal, the lowest FITPILOT suggests for your size. Eating this little can cost you muscle and energy.</p>
      )}
      <button className="btn" onClick={useOwn}>Use my number</button>
      {setting.mode === 'custom' && <button className="link" onClick={() => { resetLimitToSuggested(); refresh(); }}>Go back to the suggested limit</button>}
    </div>
  );
}
