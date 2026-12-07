import { useId } from 'react';
import { DIAGRAM, POSES, type Line, type Template } from './data/poses';

const LIMBS: [number, number][] = [[1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [0, 1]]; // shoulder-hip, hip-knee, knee-ankle, shoulder-elbow, elbow-wrist, neck

function Figure({ t, pose, title, other, weight, bag, extra }: {
  t: Template; pose: number[]; title: string; other?: number[]; weight?: boolean; bag?: 'torso' | 'hip'; extra?: Line[];
}) {
  const uid = useId().replace(/:/g, '');
  const at = (p: number[], i: number): [number, number] => [p[2 * i], p[2 * i + 1]];
  const limbs: [number, number][] = pose.length >= 18 ? [...LIMBS, [2, 7], [7, 8]] : LIMBS;
  const [hx, hy] = at(pose, t.hl);
  const [headX, headY] = at(pose, 0);
  const [ax, ay] = at(pose, 4);
  const [wx, wy] = at(pose, 6);
  const [sx, sy] = at(pose, 1);
  const [px, py] = at(pose, 2);
  const [bx, by] = bag === 'hip' ? [px, py] : [(sx + px) / 2, (sy + py) / 2];
  let arrow: [number, number, number, number] | null = null;
  if (other && t.key !== undefined) {
    const [x1, y1] = at(other, t.key);
    const [x2, y2] = at(pose, t.key);
    if (Math.hypot(x2 - x1, y2 - y1) >= 10) arrow = [x1, y1, x2, y2];
  }
  const [lx, ly] = t.lab ?? [Math.min(hx + 12, 150), hy - 12];
  const gear = [...(t.lines ?? []), ...(extra ?? [])];
  return (
    <svg viewBox="0 -36 240 176" role="img" aria-label={`${title}. Works the ${t.muscle.toLowerCase()}.`}>
      <defs>
        <marker id={`ar${uid}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="var(--red)" /></marker>
      </defs>
      <text className="dg-title" x="8" y="-20">{title}</text>
      <line x1="0" y1="132" x2="240" y2="132" stroke="var(--line)" strokeWidth="2" />
      {t.rects?.map((r, i) => <rect key={i} x={r[0]} y={r[1]} width={r[2]} height={r[3]} fill="none" stroke="var(--dim)" strokeWidth="2" />)}
      {gear.map((l, i) => <line key={`g${i}`} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} stroke="var(--dim)" strokeWidth="3" strokeLinecap="round" />)}
      <circle cx={hx} cy={hy} r="9" fill="var(--red)" opacity="0.85" />
      {limbs.map(([a, b], i) => {
        const [x1, y1] = at(pose, a);
        const [x2, y2] = at(pose, b);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--silver)" strokeWidth="4" strokeLinecap="round" />;
      })}
      <line x1={ax} y1={ay} x2={ax + 9} y2={ay} stroke="var(--silver)" strokeWidth="4" strokeLinecap="round" />
      <circle cx={headX} cy={headY} r="9" fill="none" stroke="var(--silver)" strokeWidth="3" />
      {bag && <rect x={bx - 13} y={by - 14} width="26" height="14" rx="3" fill="none" stroke="var(--red)" strokeWidth="3" />}
      {weight && <circle cx={wx} cy={wy} r="6" fill="var(--red)" stroke="var(--silver)" strokeWidth="2" />}
      {arrow && <line x1={arrow[0]} y1={arrow[1]} x2={arrow[2]} y2={arrow[3]} stroke="var(--red)" strokeWidth="2" strokeDasharray="4 3" markerEnd={`url(#ar${uid})`} />}
      <text className="dg-label" x={lx} y={ly}>{t.muscle}</text>
    </svg>
  );
}

/** Labelled side-view diagram: start and finish positions, the muscle worked, and the movement arrow. */
export function ExerciseDiagram({ id }: { id: string }) {
  const d = DIAGRAM[id];
  const t = d ? POSES[d.t] : undefined;
  if (!d || !t) return <p className="dim">No diagram for this one yet. Follow the written steps.</p>;
  return (
    <figure className="dg">
      <div className="dg-row">
        <Figure t={t} pose={t.a} title={t.b ? `Start: ${t.start}` : t.start} weight={d.weight} bag={d.bag} extra={t.la} />
        {t.b && <Figure t={t} pose={t.b} other={t.a} title={`Finish: ${t.end}`} weight={d.weight} bag={d.bag} extra={t.lb} />}
      </div>
      <figcaption className="dim">{d.front ? 'Front view.' : 'Side view.'} {t.cue}{d.approx ? ` ${d.approx}` : ''}</figcaption>
    </figure>
  );
}
