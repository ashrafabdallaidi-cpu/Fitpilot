import { describe, expect, it } from 'vitest';
import { PERMISSIONS, androidMajor, effectiveState, stateLabel } from './permissions';

describe('permissions card', () => {
  it('lists location, camera and notifications', () => {
    expect(PERMISSIONS.map((p) => p.alias)).toEqual(['location', 'camera', 'notifications']);
  });
  it('describes each state in plain words', () => {
    expect(stateLabel('granted')).toBe('Allowed');
    expect(stateLabel('denied')).toBe('Not allowed');
    expect(stateLabel('prompt')).toBe('Not asked yet');
    expect(stateLabel('prompt-with-rationale')).toBe('Not asked yet');
    expect(stateLabel(undefined)).toBe('Checking');
  });
  it('reads the Android version', () => {
    expect(androidMajor('Mozilla/5.0 (Linux; Android 16; X6895) AppleWebKit/537.36')).toBe(16);
    expect(androidMajor('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBeNull();
  });
  it('treats notifications as allowed before Android 13, where there is no such permission', () => {
    expect(effectiveState('notifications', 'denied', 12)).toBe('granted');
    expect(effectiveState('notifications', 'denied', 14)).toBe('denied');
    expect(effectiveState('location', 'denied', 12)).toBe('denied');
    expect(effectiveState('notifications', 'prompt', null)).toBe('prompt');
  });
});
