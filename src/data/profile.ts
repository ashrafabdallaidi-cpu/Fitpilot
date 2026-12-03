export const profile = {
  name: 'Ashraf Abdallah',
  firstName: 'Ashraf',
  dob: '2007-12-27',
  sex: 'male',
  heightCm: 163.8,
  reportedWeightKg: [50, 59] as const, // must be confirmed on the Profile screen
  wakeUp: '05:15',
  trainingWindow: { start: '05:30', end: '07:00' },
};

export function ageOn(dob: string, at = new Date()): number {
  const [y, m, d] = dob.split('-').map(Number);
  let age = at.getFullYear() - y;
  if (at.getMonth() + 1 < m || (at.getMonth() + 1 === m && at.getDate() < d)) age--;
  return age;
}

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;

// Adult cut-offs are a rough guide at 18; a clinician may use BMI-for-age instead.
export function bmiGuidance(b: number): string {
  if (b < 18.5)
    return 'Below the usual healthy range. Focus on eating enough and building muscle. FITPILOT sets no weight-loss target.';
  if (b < 25)
    return 'In the usual healthy range. Track waist, strength and photos alongside weight. FITPILOT sets no weight-loss target.';
  return 'Above the usual healthy range. Aim for slow change, about 0.25–0.5 kg a week, and eat enough protein.';
}
