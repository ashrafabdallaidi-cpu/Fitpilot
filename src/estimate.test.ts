import { describe, expect, it } from 'vitest';
import { estimateMeal } from './estimate';
import { foodRefs } from './data/kenyanFoods';

const one = (text: string) => estimateMeal(text)!.parts[0];

describe('food estimates', () => {
  it('knows common Kenyan foods by name', () => {
    expect(one('chapati')).toMatchObject({ ref: { name: 'Chapati' }, portions: 1, kcal: 280 });
    expect(one('mandazi').ref?.name).toBe('Mandazi');
    expect(one('cookies').ref?.name).toBe('Cookies');
    expect(one('nyama choma').ref?.name).toBe('Nyama choma');
    expect(one('sukuma wiki').ref?.name).toBe('Sukuma wiki');
    expect(one('githeri').ref?.name).toBe('Githeri');
  });
  it('reads how many were eaten', () => {
    expect(one('3 mandazi')).toMatchObject({ portions: 3, kcal: 540 });
    expect(one('cookies x4')).toMatchObject({ portions: 4, kcal: 560 });
    expect(one('2x chapati').portions).toBe(2);
    expect(one('half chapati').portions).toBe(0.5);
    expect(one('two eggs')).toMatchObject({ portions: 2, kcal: 140 });
    expect(one('1/2 avocado').portions).toBe(0.5);
    expect(one('a large mandazi').portions).toBe(1.4);
  });
  it('scales by weight and volume', () => {
    expect(one('200 g rice')).toMatchObject({ portions: 1.25, kcal: 256 });
    expect(one('300ml milk')).toMatchObject({ portions: 1.2, kcal: 180 });
  });
  it('counts a plate as more than a cup', () => {
    expect(one('1 plate of rice').portions).toBe(1.5);
    expect(one('1 plate ugali').portions).toBe(1);
  });
  it('forgives plurals and typos', () => {
    expect(one('mandasi').ref?.name).toBe('Mandazi');
    expect(one('chapatis').ref?.name).toBe('Chapati');
    expect(one('chapatti').ref?.name).toBe('Chapati');
    expect(one('tomatoes').ref?.name).toBe('Tomato');
  });
  it('uses the full name when there is one', () => {
    expect(one('milk tea').ref?.name).toBe('Chai');
    expect(one('fried chicken').ref?.name).toBe('Chicken');
    expect(one('sweet potato').ref?.name).toBe('Sweet potato');
    expect(one('peanut butter').ref?.name).toBe('Peanut butter');
    expect(one('fried fish').ref?.name).toBe('Tilapia');
    expect(one('maize and beans').ref?.name).toBe('Githeri');
  });
  it('adds up several foods', () => {
    const m = estimateMeal('2 chapati and chai')!;
    expect(m.parts.map((p) => p.ref?.name)).toEqual(['Chapati', 'Chai']);
    expect(m.kcal).toBe(560 + 100);
    expect(m.known).toBe(true);
    expect(estimateMeal('ugali with sukuma, nyama choma')!.parts.map((p) => p.ref?.name)).toEqual(['Ugali', 'Sukuma wiki', 'Nyama choma']);
    expect(estimateMeal('rice na beans')!.parts).toHaveLength(2);
    expect(estimateMeal('tea with milk and sugar')!.parts.map((p) => p.ref?.name)).toEqual(['Chai']);
  });
  it('splits foods typed side by side, but keeps two-word names whole', () => {
    const names = (text: string) => estimateMeal(text)!.parts.map((p) => p.ref?.name);
    expect(names('ugali nyama')).toEqual(['Ugali', 'Beef stew']);
    expect(names('chips kuku')).toEqual(['Chips', 'Chicken']);
    expect(names('wali maharagwe')).toEqual(['Rice', 'Beans']);
    expect(names('ugali samaki')).toEqual(['Ugali', 'Tilapia']);
    expect(names('ugali sukuma wiki')).toEqual(['Ugali', 'Sukuma wiki']);
    expect(names('nyama choma')).toEqual(['Nyama choma']);
    expect(names('sweet potato')).toEqual(['Sweet potato']);
    expect(names('milk tea')).toEqual(['Chai']);
    const m = estimateMeal('2 chapati 3 mandazi')!;
    expect(m.parts.map((p) => [p.ref?.name, p.portions])).toEqual([['Chapati', 2], ['Mandazi', 3]]);
  });
  it('says so when it does not know a food', () => {
    const m = estimateMeal('mystery dish')!;
    expect(m.known).toBe(false);
    expect(m.parts[0].ref).toBeNull();
    expect(estimateMeal('chapati and zzzz')!.known).toBe(false);
    expect(estimateMeal('   ')).toBeNull();
    expect(estimateMeal('2')!.known).toBe(false);
  });
  it('offers other matches to tap, and uses the one chosen', () => {
    const first = estimateMeal('rice beans')!;
    expect(first.parts[0].alternatives.length).toBeGreaterThan(0);
    const chosen = estimateMeal('rice beans', { 0: 'Beans' })!;
    expect(chosen.parts[0].ref?.name).toBe('Beans');
  });
  it('ignores words that are not foods, even odd ones', () => {
    expect(one('constructor').ref).toBeNull();
    expect(one('toString').ref).toBeNull();
  });
});

describe('the food table', () => {
  it('has sensible values and no repeated names', () => {
    expect(foodRefs.length).toBeGreaterThan(90);
    expect(foodRefs.every((f) => f.kcal > 0 && f.grams > 0 && f.protein >= 0 && f.keys.length > 0)).toBe(true);
    const names = foodRefs.map((f) => f.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
  it('finds every food by its own name', () => {
    for (const f of foodRefs) expect(estimateMeal(f.name)!.parts[0].ref?.name, f.name).toBe(f.name);
  });
});
