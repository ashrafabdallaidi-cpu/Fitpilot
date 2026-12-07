import { useState } from 'react';
import { groupLabel, type Day, type Group } from './data/program';
import { DAY_NAMES, PLAN_GROUPS, WEEK_ORDER, autoTitle, backToBack, getSchedule, isCustomPlan, resetPlan, savePlan } from './planStore';
import { pushPlan } from './data/planCloud';
import { supabase } from './lib/supabase';
import { load, save } from './store';

interface Draft { title: string; run: boolean; groups: Group[] }

const toDraft = (p: Day[]): Draft[] => p.map((d) => ({ title: d.title === autoTitle(d) ? '' : d.title, run: d.run, groups: [...d.groups] }));
const toPlan = (d: Draft[]): Day[] => d.map((x) => ({ title: (x.title.trim() || autoTitle(x)).slice(0, 60), run: x.run, groups: PLAN_GROUPS.filter((g) => x.groups.includes(g)) }));

/** Sends the plan to the account. If that fails it is kept and sent later, so nothing is lost. */
export async function uploadPlan(plan: Day[]): Promise<void> {
  const err = supabase ? await pushPlan(supabase, plan).catch((e: unknown) => String(e)) : 'not connected';
  save('planDirty', err !== null);
}

/** Edit what each day of the week holds: a run, any muscle groups, or a rest day. */
export function PlanEditor({ onDone }: { onDone: (message: string) => void }) {
  const [draft, setDraft] = useState<Draft[]>(() => toDraft(getSchedule()));
  const [askReset, setAskReset] = useState(false);
  const clashes = backToBack(toPlan(draft));

  const change = (i: number, patch: Partial<Draft>) => setDraft(draft.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const toggle = (i: number, g: Group) => change(i, { groups: draft[i].groups.includes(g) ? draft[i].groups.filter((x) => x !== g) : [...draft[i].groups, g] });

  function submit() {
    const plan = toPlan(draft);
    savePlan(plan);
    void uploadPlan(plan);
    onDone('Your plan was saved successfully.');
  }

  function reset() {
    if (!askReset) { setAskReset(true); return; }
    resetPlan();
    save('planDirty', false);
    onDone('The original plan is back.');
  }

  return (
    <>
      <p className="dim">Pick what each day holds. Leave the name empty and it names the day for you.</p>
      {WEEK_ORDER.map((i) => {
        const d = draft[i];
        return (
          <div className="card" key={i}>
            <div className="xhead">
              <h3>{DAY_NAMES[i]}</h3>
              <button className="mini" onClick={() => change(i, { title: '', run: false, groups: [] })}>Rest day</button>
            </div>
            <label className="lbl" htmlFor={`pd-${i}`} style={{ marginTop: 0 }}>Name</label>
            <input id={`pd-${i}`} maxLength={60} placeholder={autoTitle(d)} value={d.title} onChange={(e) => change(i, { title: e.target.value })} />
            <p className="lbl">What is in it</p>
            <div className="chips">
              <button className={`chip ${d.run ? 'on' : ''}`} aria-pressed={d.run} onClick={() => change(i, { run: !d.run })}>Jog / run</button>
              {PLAN_GROUPS.map((g) => (
                <button key={g} className={`chip ${d.groups.includes(g) ? 'on' : ''}`} aria-pressed={d.groups.includes(g)} onClick={() => toggle(i, g)}>{groupLabel[g]}</button>
              ))}
            </div>
          </div>
        );
      })}
      {clashes.length > 0 && (
        <p className="msg err" role="status">
          {clashes.map((c) => `${c.groups.map((g) => groupLabel[g]).join(', ')} is planned on ${DAY_NAMES[c.day]} and ${DAY_NAMES[c.next]}`).join('. ')}. Muscles recover best with a day between, but you can still save it.
        </p>
      )}
      <button className="btn" onClick={submit}>Save plan</button>
      <button className="link" onClick={() => onDone('')}>Cancel</button>
      {(isCustomPlan() || load<boolean>('planDirty', false)) && (
        <button className="link" onClick={reset}>{askReset ? 'Tap again to go back to the original plan' : 'Reset to the original plan'}</button>
      )}
    </>
  );
}
