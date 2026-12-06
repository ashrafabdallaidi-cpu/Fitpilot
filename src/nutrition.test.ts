import { beforeEach, describe, expect, it } from 'vitest';
import { addFood, addWater, allFoods, customFoods, customId, forgetCustomFood, foods, proteinRange, saveCustomFood, totalsFor } from './nutrition';
import { addMeasurement, change, measurements } from './measure';
import { setsPerDay } from './report';
import { isoToday } from './log';
import { save } from './store';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

describe('nutrition', () => {
  it('lists the Kenyan staples with positive estimates', () => {
    expect(foods.length).toBe(13);
    expect(foods.every((f) => f.protein > 0 && f.kcal > 0)).toBe(true);
  });
  it('totals food and water for the day', () => {
    addFood(foods.find((f) => f.id === 'egg')!, 2);
    addWater(250);
    addWater(500);
    expect(totalsFor(isoToday())).toEqual({ protein: 12, kcal: 140, waterMl: 750 });
  });
  it('gives a protein range from body weight', () => {
    expect(proteinRange(55)).toEqual([66, 88]);
  });
});

describe('measurements', () => {
  it('merges same-day entries and reports no change from one date', () => {
    addMeasurement({ waist: 72 });
    addMeasurement({ chest: 80 });
    expect(measurements()).toHaveLength(1);
    expect(measurements()[0]).toMatchObject({ waist: 72, chest: 80 });
    expect(change('waist')).toBeNull();
  });
  it('reports change only from recorded entries', () => {
    save('measures', [{ date: '2026-12-01', waist: 72 }, { date: '2026-12-20', waist: 70 }]);
    expect(change('waist')).toEqual({ first: 72, last: 70, delta: -2, since: '2026-12-01' });
  });
});

describe('report', () => {
  it('returns 14 days of chart data', () => {
    expect(setsPerDay(['chest'])).toHaveLength(14);
  });
});

describe('custom foods', () => {
  it('are kept for next time and can be forgotten', () => {
    expect(customId('Chapati & Tea!')).toBe('c-chapati-tea');
    saveCustomFood({ id: customId('Mandazi'), name: 'Mandazi', portion: '1 piece', kcal: 180, protein: 3 });
    saveCustomFood({ id: customId('Mandazi'), name: 'Mandazi', portion: '1 piece', kcal: 200, protein: 3 });
    expect(customFoods()).toHaveLength(1);
    expect(customFoods()[0].kcal).toBe(200);
    expect(allFoods()).toHaveLength(foods.length + 1);
    forgetCustomFood('c-mandazi');
    expect(allFoods()).toHaveLength(foods.length);
  });
});
