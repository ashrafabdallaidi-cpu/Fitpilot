import { useState } from 'react';
import { addFood, addWater, allFoods, customFoods, forgetCustomFood, foodLog, foods, removeFood, totalsFor, WATER_GOAL_ML } from './nutrition';
import { CustomFood } from './customFood';
import { isoToday } from './log';
import { getProfile } from './data/profile';
import { dailyLimit, proteinTarget } from './calories';
import { daySummary } from './report';

export function NutritionCard() {
  const [, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);
  const [foodId, setFoodId] = useState(foods[0].id);
  const [portions, setPortions] = useState(1);
  const today = isoToday();
  const t = totalsFor(today);
  const entries = foodLog().filter((f) => f.date === today);
  const profile = getProfile();
  const kg = profile.weightKg;
  const range = kg ? proteinTarget(kg, profile.goal) : null;
  const food = allFoods().find((f) => f.id === foodId) ?? foods[0];
  const limit = dailyLimit(profile);
  const burnt = daySummary(today).burnedKcal;
  const after = t.kcal + Math.round(food.kcal * portions);

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Calories, water and food</h2>
      <div className="row"><span>Calories eaten</span><b>{t.kcal}{limit ? ` / ${limit}` : ''} kcal</b></div>
      {limit ? (
        <>
          <div className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (t.kcal / limit) * 100)}%` }} /></div>
          {t.kcal > limit
            ? <p className="msg err" role="alert">Over your limit by {t.kcal - limit} kcal today.</p>
            : <p className="dim">{limit - t.kcal} kcal left today.</p>}
        </>
      ) : (
        <p className="dim">No calorie limit yet. Fill in your date of birth, sex, height and weight on the Profile tab and FITPILOT sets one for you.</p>
      )}
      <div className="row"><span>Burnt in workouts you confirmed (estimate)</span><b>{burnt} kcal</b></div>
      <div className="row"><span>Water</span><b>{t.waterMl} / {WATER_GOAL_ML} ml</b></div>
      <div className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (t.waterMl / WATER_GOAL_ML) * 100)}%` }} /></div>
      <div className="chips">
        <button className="chip" onClick={() => { addWater(250); refresh(); }}>+250 ml</button>
        <button className="chip" onClick={() => { addWater(500); refresh(); }}>+500 ml</button>
      </div>
      <label className="lbl" htmlFor="food">Add food</label>
      <select id="food" value={foodId} onChange={(e) => setFoodId(e.target.value)}>
        {foods.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.portion})</option>)}
        {customFoods().length > 0 && (
          <optgroup label="My foods">
            {customFoods().map((f) => <option key={f.id} value={f.id}>{f.name} ({f.portion})</option>)}
          </optgroup>
        )}
      </select>
      {food.id.startsWith('c-') && <button className="mini" onClick={() => { forgetCustomFood(food.id); setFoodId(foods[0].id); refresh(); }}>Forget this food</button>}
      <p className="lbl">Portions</p>
      <div className="chips">
        {[0.5, 1, 1.5, 2].map((p) => <button key={p} className={`chip ${portions === p ? 'on' : ''}`} aria-pressed={portions === p} onClick={() => setPortions(p)}>{p}</button>)}
      </div>
      {limit !== null && after > limit && <p className="msg err" role="alert">Adding this puts you {after - limit} kcal over your limit.</p>}
      <button className="btn" onClick={() => { addFood(food, portions); refresh(); }}>Add {food.name}</button>
      <CustomFood onAdded={refresh} />
      {entries.map((e) => (
        <div className="row" key={e.id}>
          <span>{e.name} × {e.portions}<br /><span className="dim">{e.protein} g protein · {e.kcal} kcal (estimate)</span></span>
          <button className="chip" onClick={() => { removeFood(e.id); refresh(); }}>Remove</button>
        </div>
      ))}
      <div className="row"><span>Today’s protein</span><b>{t.protein} g</b></div>
      {range && <p className="dim">General guidance for your goal is {range[0]}–{range[1]} g of protein a day at {kg} kg.</p>}
      <p className="dim" style={{ marginTop: 8 }}>Food values are estimates for typical portions. Your limit is an estimate too. Eating far below it will not speed things up and can cost you muscle and energy.</p>
    </div>
  );
}
