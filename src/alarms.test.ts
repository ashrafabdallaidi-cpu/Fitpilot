import { describe, expect, it } from 'vitest';
import { buildAlarms, defaultAlarm } from './alarms';

const on = { ...defaultAlarm, enabled: true };

describe('buildAlarms', () => {
  it('is empty when off or when no days are chosen', () => {
    expect(buildAlarms(defaultAlarm)).toEqual([]);
    expect(buildAlarms({ ...on, days: [] })).toEqual([]);
  });
  it('builds the 5:15, 5:25 and 5:30 alarms', () => {
    const a = buildAlarms(on);
    expect(a.map((x) => [x.kind, x.hour, x.minute])).toEqual([['wake', 5, 15], ['prepare', 5, 25], ['session', 5, 30]]);
  });
  it('drops the preparation alarm when switched off', () => {
    expect(buildAlarms({ ...on, prep: false }).map((x) => x.kind)).toEqual(['wake', 'session']);
  });
  it('wraps past midnight', () => {
    const a = buildAlarms({ ...on, session: '00:03' });
    expect(a.find((x) => x.kind === 'prepare')).toMatchObject({ hour: 23, minute: 58 });
  });
});
