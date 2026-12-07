export interface Lm { x: number; y: number; visibility?: number }
export type Kind = 'pushup' | 'squat' | 'lunge';

// Exercises the camera can count. Everything else is counted by tap or voice.
export const CAMERA_KIND: Record<string, Kind> = {
  pushup: 'pushup', 'knee-pushup': 'pushup', 'incline-pushup': 'pushup', 'close-pushup': 'pushup',
  'decline-pushup': 'pushup', 'loaded-pushup': 'pushup',
  squat: 'squat', 'goblet-squat': 'squat', 'db-goblet-squat': 'squat', 'reverse-lunge': 'lunge',
};

// Joint angle (degrees) below which a movement is "down" and above which it is "up".
const LIMITS: Record<Kind, { down: number; up: number }> = {
  pushup: { down: 90, up: 155 }, squat: { down: 100, up: 160 }, lunge: { down: 100, up: 160 },
};

const seen = (p?: Lm): p is Lm => !!p && (p.visibility ?? 1) >= 0.5;

/** Angle at point b between a and c. `aspect` (width / height) undoes the stretch of normalised coordinates. */
export function angle(a: Lm, b: Lm, c: Lm, aspect = 1): number {
  const v1 = [(a.x - b.x) * aspect, a.y - b.y];
  const v2 = [(c.x - b.x) * aspect, c.y - b.y];
  const m = Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]);
  if (m === 0) return NaN;
  return (Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / m))) * 180) / Math.PI;
}

/** The joint angle that tracks the movement, or null when the needed joints are not clearly visible. */
export function measure(kind: Kind, lm: Lm[], aspect: number): number | null {
  const joints = kind === 'pushup' ? [[11, 13, 15], [12, 14, 16]] : [[23, 25, 27], [24, 26, 28]]; // shoulder-elbow-wrist or hip-knee-ankle
  const [l, r] = joints.map(([a, b, c]) => (seen(lm[a]) && seen(lm[b]) && seen(lm[c]) ? angle(lm[a], lm[b], lm[c], aspect) : null));
  if (l !== null && r !== null) return kind === 'lunge' ? Math.min(l, r) : (l + r) / 2;
  return l ?? r;
}

/** Counts a rep only after a full "down" followed by a full "up", so half movements are ignored. */
export class RepCounter {
  reps = 0;
  private stage: 'unknown' | 'up' | 'down' = 'unknown';
  private smooth: number | null = null;
  constructor(private kind: Kind) {}

  /** Feed one frame's angle (null when the body is not visible). Returns true when a rep is completed. */
  update(raw: number | null): boolean {
    if (raw === null || Number.isNaN(raw)) return false;
    this.smooth = this.smooth === null ? raw : 0.6 * this.smooth + 0.4 * raw;
    const { down, up } = LIMITS[this.kind];
    if (this.smooth < down) this.stage = 'down';
    else if (this.smooth > up) {
      const done = this.stage === 'down';
      this.stage = 'up';
      if (done) { this.reps++; return true; }
    }
    return false;
  }
}
