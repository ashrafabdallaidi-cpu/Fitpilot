import { foodRefs, type FoodRef } from './data/kenyanFoods';

// Turns what someone types ("3 mandazi", "chapati and chai", "200 g rice", "half a plate of pilau") into calories and
// protein. It works fully offline from the table in data/kenyanFoods.ts. Results are estimates for typical portions.

export interface Part {
  text: string;               // what was typed for this food
  ref: FoodRef | null;        // the food it was matched to, or null when unknown
  portions: number;           // how many of that food's portions
  kcal: number;
  protein: number;
  alternatives: FoodRef[];    // other likely matches, to offer as taps
}
export interface MealEstimate { parts: Part[]; kcal: number; protein: number; known: boolean }

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  half: 0.5, quarter: 0.25, double: 2, triple: 3, pair: 2, couple: 2, dozen: 12,
};
const SIZES: Record<string, number> = { mini: 0.5, small: 0.7, medium: 1, large: 1.4, big: 1.4, huge: 1.8, jumbo: 1.8 };
const UNITS = new Set([
  'piece', 'pieces', 'pcs', 'pc', 'slice', 'slices', 'cup', 'cups', 'glass', 'glasses', 'plate', 'plates', 'bowl', 'bowls', 'serving', 'servings',
  'portion', 'portions', 'spoon', 'spoons', 'tablespoon', 'tablespoons', 'teaspoon', 'teaspoons', 'tbsp', 'tsp', 'handful', 'handfuls',
  'bottle', 'bottles', 'can', 'cans', 'scoop', 'scoops', 'pack', 'packs', 'packet', 'packets', 'cob', 'cobs', 'bar', 'bars',
]);
const FILLER = new Set(['a', 'an', 'of', 'the', 'some', 'my', 'with', 'x', 'fresh', 'plain', 'normal', 'regular']);
const WEIGHT: Record<string, number> = { g: 1, gm: 1, gms: 1, gram: 1, grams: 1, kg: 1000, ml: 1, l: 1000, ltr: 1000, litre: 1000, litres: 1000, liter: 1000, liters: 1000 };
const PLATE = 1.5; // a plate holds more than the "cup" most foods are measured in

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9./,\s']/g, ' ').replace(/'/g, '').split(/\s+/).filter(Boolean);

function lev(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

const strip = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
/** Same word, allowing a plural and, for longer words, one typo ("mandasi", "chapatti"). */
function same(a: string, b: string): boolean {
  const x = strip(a), y = strip(b);
  if (x === y) return true;
  return x.length >= 6 && y.length >= 6 && x[0] === y[0] && lev(x, y) <= 1;
}

/** The words that name a food: quantities, sizes, units and filler are dropped. "g" and "grams" only count as units after a number. */
const isNumber = (w: string) => /^[\d./,]+$/.test(w);
const nameFlags = (w: string[]): boolean[] =>
  w.map((x, i) =>
    !isNumber(x) && !/^\d+(\.\d+)?[a-z]*$/.test(x) && !/^x\d+$/.test(x) && !has(NUMBER_WORDS, x) && !has(SIZES, x) &&
    !(has(WEIGHT, x) && i > 0 && isNumber(w[i - 1])) && !UNITS.has(x) && !FILLER.has(x));
const nameWords = (s: string): string[] => { const w = words(s); const f = nameFlags(w); return w.filter((_, i) => f[i]); };

const indexed = foodRefs.map((ref) => ({ ref, keys: ref.keys.map(nameWords).filter((k) => k.length > 0) }));

function ranked(text: string): { ref: FoodRef; score: number; exact: boolean }[] {
  const t = nameWords(text);
  if (t.length === 0) return [];
  const out: { ref: FoodRef; score: number; exact: boolean }[] = [];
  for (const { ref, keys } of indexed) {
    let best = 0, exact = false;
    for (const k of keys) {
      let score = 0;
      if (k.every((kw) => t.some((tw) => same(kw, tw)))) score = 10 * k.length + (k.length === t.length ? 5 : 0);
      else if (t.every((tw) => k.some((kw) => same(kw, tw)))) score = 3 * t.length; // typed less than the full name
      if (score > best) { best = score; exact = k.length === t.length && score >= 10; }
    }
    if (best > 0) out.push({ ref, score: best, exact });
  }
  return out.sort((a, b) => b.score - a.score); // stable: ties keep the order of the table
}

interface Quantity { count: number; grams: number | null; plate: boolean }

function quantity(text: string): Quantity {
  const w = words(text);
  let count = 1, grams: number | null = null, plate = false;
  const multiply = (n: number) => { count *= n; };
  for (let i = 0; i < w.length; i++) {
    const t = w[i].replace(',', '.');
    let m: RegExpExecArray | null;
    if ((m = /^(\d+(?:\.\d+)?)([a-z]+)$/.exec(t))) {          // 200g, 250ml, 2x, 3pcs
      const n = Number(m[1]);
      if (has(WEIGHT, m[2])) grams = n * WEIGHT[m[2]]; else if (m[2] === 'x' || UNITS.has(m[2])) multiply(n);
    } else if ((m = /^x(\d+(?:\.\d+)?)$/.exec(t))) multiply(Number(m[1]));   // x4
    else if ((m = /^(\d+)\/(\d+)$/.exec(t)) && Number(m[2]) > 0) multiply(Number(m[1]) / Number(m[2]));
    else if (/^\d+(\.\d+)?$/.test(t)) {
      const n = Number(t), unit = w[i + 1];
      if (unit && has(WEIGHT, unit)) { grams = n * WEIGHT[unit]; i++; } else multiply(n);
    } else if (has(NUMBER_WORDS, t)) multiply(NUMBER_WORDS[t]);
    else if (has(SIZES, t)) count *= SIZES[t];
    if (t === 'plate' || t === 'plates') plate = true;
  }
  return { count: Math.min(Math.max(count, 0.1), 20), grams, plate };
}

function partFor(text: string, pick?: string): Part {
  const list = ranked(text);
  const chosen = (pick ? list.find((x) => x.ref.name === pick)?.ref ?? foodRefs.find((r) => r.name === pick) : undefined) ?? list[0]?.ref ?? null;
  const q = quantity(text);
  if (!chosen) return { text, ref: null, portions: q.count, kcal: 0, protein: 0, alternatives: [] };
  let portions = q.grams !== null ? q.grams / chosen.grams : q.count * (q.plate && !/plate/.test(chosen.portion) ? PLATE : 1);
  portions = Math.round(Math.min(Math.max(portions, 0.05), 30) * 100) / 100;
  return {
    text, ref: chosen, portions,
    kcal: Math.round(chosen.kcal * portions), protein: Math.round(chosen.protein * portions * 10) / 10,
    alternatives: list.filter((x) => x.ref !== chosen).slice(0, 3).map((x) => x.ref),
  };
}

/** A multi-word name that fits what was typed exactly, such as "milk tea" or "maize and beans": one food, not two. */
function oneFood(text: string): boolean {
  const top = ranked(text)[0];
  return !!top && top.exact && top.score >= 25;
}

/**
 * Foods typed side by side with no separator ("ugali nyama", "wali maharagwe", "2 chapati 3 mandazi"). Only split when every
 * name is a food the table knows, so "sukuma wiki" or "sweet potato" stay whole. Quantities stay with the food after them.
 */
function glue(part: string): string[] {
  const w = words(part);
  const flags = nameFlags(w);
  const at = w.map((_, i) => i).filter((i) => flags[i]);
  if (at.length < 2) return [part];
  const out: string[] = [];
  let k = 0, start = 0;
  while (k < at.length) {
    let took = 0;
    for (let n = Math.min(4, at.length - k); n >= 1 && !took; n--) {
      const top = ranked(at.slice(k, k + n).map((i) => w[i]).join(' '))[0];
      if (top && top.exact && top.score >= 15) took = n;
    }
    if (!took) return [part];
    const last = at[k + took - 1];
    out.push(w.slice(start, last + 1).join(' '));
    start = last + 1;
    k += took;
  }
  if (start < w.length) out[out.length - 1] += ` ${w.slice(start).join(' ')}`;
  return out;
}

/** Foods are separated by a comma, "+", "&", "and" or "na". A part like "chapati with tea" is split on "with" too, unless it names one food. */
function split(input: string): string[] {
  if (oneFood(input)) return [input.trim()];
  return input.split(/\s*(?:,(?!\d)|;|\+|&|\band\b|\bna\b)\s*/i).map((s) => s.trim()).filter(Boolean).flatMap((part) => {
    if (!/\bwith\b/i.test(part) || oneFood(part)) return glue(part);
    const bits = part.split(/\s+with\s+/i).map((s) => s.trim()).filter(Boolean);
    return bits.length > 1 && bits.every((b) => ranked(b).length > 0) ? bits.flatMap(glue) : glue(part);
  });
}

/** `picks` maps the position of a part to a food name the person chose instead of the best match. */
export function estimateMeal(input: string, picks: Record<number, string> = {}): MealEstimate | null {
  const texts = split(input);
  if (texts.length === 0) return null;
  const parts = texts.slice(0, 8).map((t, i) => partFor(t, picks[i]));
  return {
    parts, kcal: parts.reduce((a, p) => a + p.kcal, 0), protein: Math.round(parts.reduce((a, p) => a + p.protein, 0) * 10) / 10,
    known: parts.every((p) => p.ref !== null),
  };
}
