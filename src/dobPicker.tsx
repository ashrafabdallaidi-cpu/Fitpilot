import { ageOn } from './data/profile';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Day, month and year dropdowns, because scrolling a calendar back to 2007 is slow. Value is YYYY-MM-DD, or '' until all three are chosen. */
export function DobPicker({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const [y = '', m = '', d = ''] = value.split('-');
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 91 }, (_, k) => thisYear - 10 - k);
  // An unfinished date is kept as text like "2007--" so the dropdowns remember what has been picked
  const emit = (ny: string, nm: string, nd: string) => { const raw = `${ny}-${nm}-${nd}`; onChange(raw === '--' ? '' : raw); };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.7fr 1.2fr', gap: 8 }}>
      <select aria-label="Day of birth" value={d} onChange={(e) => emit(y, m, e.target.value)}>
        <option value="">Day</option>
        {Array.from({ length: 31 }, (_, k) => <option key={k} value={pad(k + 1)}>{k + 1}</option>)}
      </select>
      <select aria-label="Month of birth" value={m} onChange={(e) => emit(y, e.target.value, d)}>
        <option value="">Month</option>
        {MONTHS.map((name, k) => <option key={name} value={pad(k + 1)}>{name}</option>)}
      </select>
      <select aria-label="Year of birth" value={y} onChange={(e) => emit(e.target.value, m, d)}>
        <option value="">Year</option>
        {years.map((yr) => <option key={yr} value={String(yr)}>{yr}</option>)}
      </select>
    </div>
  );
}

/** True when the three parts make a real calendar date and the person is between 10 and 100. */
export function validDob(iso: string, at = new Date()): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return false;
  const age = ageOn(iso, at);
  return age >= 10 && age <= 100;
}
