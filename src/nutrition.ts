import { load, save } from './store';
import { isoToday } from './log';

export interface Food { id: string; name: string; portion: string; protein: number; kcal: number }

// Estimates for typical home portions, not lab-verified values. The app labels them as estimates.
export const foods: Food[] = [
  { id: 'egg', name: 'Eggs', portion: '1 egg', protein: 6, kcal: 70 },
  { id: 'beans', name: 'Beans', portion: '1 cup cooked', protein: 13, kcal: 220 },
  { id: 'ndengu', name: 'Ndengu', portion: '1 cup cooked', protein: 14, kcal: 210 },
  { id: 'sukuma', name: 'Sukuma wiki', portion: '1 cup cooked', protein: 3, kcal: 60 },
  { id: 'cabbage', name: 'Cabbage', portion: '1 cup cooked', protein: 1.5, kcal: 35 },
  { id: 'ugali', name: 'Ugali', portion: '1 plate (250 g)', protein: 5, kcal: 280 },
  { id: 'rice', name: 'Rice', portion: '1 cup cooked', protein: 4, kcal: 205 },
  { id: 'sweet-potato', name: 'Sweet potato', portion: '1 medium', protein: 2.5, kcal: 130 },
  { id: 'milk', name: 'Milk', portion: '1 cup (250 ml)', protein: 8, kcal: 150 },
  { id: 'fish', name: 'Fish', portion: '100 g cooked', protein: 26, kcal: 130 },
  { id: 'banana', name: 'Bananas', portion: '1 medium', protein: 1.3, kcal: 105 },
  { id: 'avocado', name: 'Avocado', portion: 'half', protein: 2, kcal: 160 },
  { id: 'groundnuts', name: 'Groundnuts', portion: 'small handful (30 g)', protein: 7.5, kcal: 170 },
];

// Foods added with "Add your own food". They stay on the phone so they can be added again with one tap.
export const customFoods = () => load<Food[]>('customFoods', []);
export const allFoods = (): Food[] => [...foods, ...customFoods()];
export const customId = (name: string) => `c-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
export const saveCustomFood = (f: Food) => save('customFoods', [...customFoods().filter((x) => x.id !== f.id), f]);
export const forgetCustomFood = (id: string) => save('customFoods', customFoods().filter((x) => x.id !== id));

export interface FoodEntry { uid?: string; id: number; date: string; foodId: string; name: string; portions: number; protein: number; kcal: number }
export interface WaterEntry { uid?: string; at?: number; date: string; ml: number }
export const WATER_GOAL_ML = 2500;

export const foodLog = () => load<FoodEntry[]>('food', []);
export const waterLog = () => load<WaterEntry[]>('water', []);

export function addFood(f: Food, portions: number): void {
  const entry: FoodEntry = {
    id: Date.now(), date: isoToday(), foodId: f.id, name: f.name, portions,
    protein: Math.round(f.protein * portions * 10) / 10, kcal: Math.round(f.kcal * portions),
  };
  save('food', [...foodLog(), entry]);
}
export function removeFood(id: number): void {
  const gone = foodLog().find((e) => e.id === id);
  // A food that was already uploaded is also deleted in Supabase on the next sync. Otherwise it would come back when the history is restored.
  if (gone?.uid) save('deletions', [...load<{ table: string; id: string }[]>('deletions', []), { table: 'nutrition_logs', id: gone.uid }]);
  save('food', foodLog().filter((e) => e.id !== id));
}
export const addWater = (ml: number) => save('water', [...waterLog(), { date: isoToday(), ml, at: Date.now() }]);

export function totalsFor(date: string) {
  const food = foodLog().filter((e) => e.date === date);
  return {
    protein: Math.round(food.reduce((a, e) => a + e.protein, 0)),
    kcal: Math.round(food.reduce((a, e) => a + e.kcal, 0)),
    waterMl: waterLog().filter((w) => w.date === date).reduce((a, w) => a + w.ml, 0),
  };
}

// General guidance for people training for muscle: 1.2 to 1.6 g of protein per kg of body weight.
export const proteinRange = (kg: number): [number, number] => [Math.round(kg * 1.2), Math.round(kg * 1.6)];
