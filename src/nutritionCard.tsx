import { useState } from 'react';
import { addFood, addWater, foodLog, foods, proteinRange, removeFood, totalsFor, WATER_GOAL_ML } from './nutrition';
import { isoToday } from './log';
import { load } from './store';

export function NutritionCard() {
  const [, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);
  const [foodId, setFoodId] = useState(foods[0].id);
  const [portions, setPortions] = useState(1);
  const today = isoToday();
  const t = totalsFor(today);
  const entries = foodLog().filter((f) => f.date === today);
  const kg = load<number | null>('weightKg', null);
  const range = kg ? proteinRange(kg) : null;
  const food = foods.find((f) => f.id === foodId) ?? foods[0];

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Water and food</h2>
      <div className="row"><span>Water</span><b>{t.waterMl} / {WATER_GOAL_ML} ml</b></div>
      <div className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (t.waterMl / WATER_GOAL_ML) * 100)}%` }} /></div>
      <div className="chips">
        <button className="chip" onClick={() => { addWater(250); refresh(); }}>+250 ml</button>
        <button className="chip" onClick={() => { addWater(500); refresh(); }}>+500 ml</button>
      </div>
      <label className="lbl" htmlFor="food">Add food</label>
      <select id="food" value={foodId} onChange={(e) => setFoodId(e.target.value)}>
        {foods.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.portion})</option>)}
      </select>
      <p className="lbl">Portions</p>
      <div className="chips">
        {[0.5, 1, 1.5, 2].map((p) => <button key={p} className={`chip ${portions === p ? 'on' : ''}`} aria-pressed={portions === p} onClick={() => setPortions(p)}>{p}</button>)}
      </div>
      <button className="btn" onClick={() => { addFood(food, portions); refresh(); }}>Add {food.name}</button>
      {entries.map((e) => (
        <div className="row" key={e.id}>
          <span>{e.name} × {e.portions}<br /><span className="dim">{e.protein} g protein · {e.kcal} kcal (estimate)</span></span>
          <button className="chip" onClick={() => { removeFood(e.id); refresh(); }}>Remove</button>
        </div>
      ))}
      <div className="row"><span>Today’s protein</span><b>{t.protein} g</b></div>
      {range && <p className="dim">General guidance for training is {range[0]}–{range[1]} g a day at {kg} kg.</p>}
      <p className="dim" style={{ marginTop: 8 }}>Food values are estimates for typical portions. Eat enough: FITPILOT sets no calorie limit.</p>
    </div>
  );
}
