import { useState } from 'react';
import { estimateMeal } from './estimate';
import { addFood, customId, foods, saveCustomFood, type Food } from './nutrition';
import { parseNum } from './data/profile';

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/^./, (c) => c.toUpperCase()).slice(0, 40);
const one = (n: number) => Math.round(n * 10) / 10;

/**
 * "Add your own food": type what was eaten, in your own words. The calories and protein are worked out from a table of
 * Kenyan and everyday foods. Anything can be corrected by hand, and the food is kept so it is one tap next time.
 */
export function CustomFood({ onAdded }: { onAdded: () => void }) {
  const [text, setText] = useState('');
  const [picks, setPicks] = useState<Record<number, string>>({});
  const [kcalText, setKcalText] = useState('');
  const [proteinText, setProteinText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const est = text.trim() ? estimateMeal(text, picks) : null;

  function add() {
    if (!text.trim()) return setMsg({ ok: false, text: 'Type what you ate first.' });
    const kcalIn = kcalText.trim() === '' ? null : parseNum(kcalText);
    const proteinIn = proteinText.trim() === '' ? null : parseNum(proteinText);
    if (kcalText.trim() !== '' && (kcalIn === null || kcalIn <= 0 || kcalIn > 5000)) return setMsg({ ok: false, text: 'Calories must be a number between 1 and 5000.' });
    if (proteinText.trim() !== '' && (proteinIn === null || proteinIn < 0 || proteinIn > 300)) return setMsg({ ok: false, text: 'Protein must be a number between 0 and 300 g.' });

    const part = est && est.parts.length === 1 && est.parts[0].ref ? est.parts[0] : null;
    let food: Food;
    let portions = 1;
    if (part && part.ref) {
      // One known food: logged as that food, for as many portions as were typed
      portions = part.portions;
      food = {
        id: customId(part.ref.name), name: part.ref.name, portion: part.ref.portion,
        kcal: kcalIn !== null ? one(kcalIn / portions) : part.ref.kcal, protein: proteinIn !== null ? one(proteinIn / portions) : part.ref.protein,
      };
    } else {
      // Several foods, or one the table does not know: logged as one serving carrying the total
      const kcal = kcalIn ?? (est?.known ? est.kcal : null);
      if (kcal === null) return setMsg({ ok: false, text: 'I do not know this food yet. Type its calories in the box below.' });
      const name = tidy(text);
      food = { id: customId(name), name, portion: '1 serving', kcal, protein: proteinIn ?? (est?.known ? est.protein : 0) };
    }
    addFood(food, portions);
    if (!foods.some((b) => b.name.toLowerCase() === food.name.toLowerCase())) saveCustomFood(food);
    setText(''); setPicks({}); setKcalText(''); setProteinText('');
    setMsg({ ok: true, text: `Added ${food.name}.` });
    onAdded();
  }

  return (
    <div style={{ marginTop: 14 }}>
      <label className="lbl" htmlFor="cf-text">Add your own food</label>
      <input
        id="cf-text" value={text} placeholder="e.g. 2 chapati, mandazi, cookies x4, 200 g rice" autoCapitalize="none" autoCorrect="off"
        onChange={(e) => { setText(e.target.value); setPicks({}); setMsg(null); }}
      />
      <p className="dim" style={{ marginTop: 6 }}>Type it your own way. Put a comma or “and” between foods, like “chapati and chai”.</p>

      {est && (
        <div>
          {est.parts.map((p, i) => (
            <div key={i}>
              <div className="row">
                <span>
                  {p.ref ? `${p.ref.name} × ${p.portions}` : p.text}
                  <br /><span className="dim">{p.ref ? `${p.ref.portion} each` : 'No estimate for this one'}</span>
                </span>
                <b>{p.ref ? `${p.kcal} kcal` : '?'}</b>
              </div>
              {p.alternatives.length > 0 && (
                <div className="chips" aria-label="Other matches">
                  {p.alternatives.map((a) => <button key={a.name} className="chip" onClick={() => setPicks({ ...picks, [i]: a.name })}>{a.name}</button>)}
                </div>
              )}
            </div>
          ))}
          {est.known
            ? <div className="row"><span>Total (estimate)</span><b>{est.kcal} kcal · {est.protein} g protein</b></div>
            : <p className="dim">I do not know every food here yet. Type the calories yourself below.</p>}
        </div>
      )}

      {text.trim() && (
        <>
          <p className="lbl">Change the numbers if you know them</p>
          <div className="grid2">
            <div>
              <label className="lbl" htmlFor="cf-kcal">Calories (kcal)</label>
              <input id="cf-kcal" inputMode="decimal" value={kcalText} placeholder={est?.known ? String(est.kcal) : ''} onChange={(e) => setKcalText(e.target.value)} />
            </div>
            <div>
              <label className="lbl" htmlFor="cf-protein">Protein (g)</label>
              <input id="cf-protein" inputMode="decimal" value={proteinText} placeholder={est?.known ? String(est.protein) : ''} onChange={(e) => setProteinText(e.target.value)} />
            </div>
          </div>
        </>
      )}
      {msg && <p className={`msg ${msg.ok ? 'ok' : 'err'}`} role="status">{msg.text}</p>}
      <button className="btn" disabled={!text.trim()} onClick={add}>Add to today</button>
    </div>
  );
}
