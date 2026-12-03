export interface Pt { label: string; value: number }

export function Bars({ data, caption }: { data: Pt[]; caption: string }) {
  const w = 320, h = 110, gap = 4;
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = (w - gap * (data.length - 1)) / data.length;
  const every = Math.ceil(data.length / 7);
  return (
    <svg viewBox={`0 0 ${w} ${h + 18}`} width="100%" role="img" aria-label={caption}>
      {data.map((d, i) => {
        const bh = Math.max(d.value ? (d.value / max) * h : 0, 2);
        return (
          <g key={i}>
            <rect x={i * (bw + gap)} y={h - bh} width={bw} height={bh} rx={Math.min(5, bw / 2)} fill={d.value && (d.value === max || i === data.length - 1) ? 'var(--red)' : 'var(--bar)'} />
            {i % every === 0 && <text x={i * (bw + gap) + bw / 2} y={h + 14} textAnchor="middle">{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function Line({ data, unit }: { data: Pt[]; unit: string }) {
  if (data.length < 2) return <p className="dim">Log at least two entries on different days to see a trend.</p>;
  const w = 320, h = 110, pad = 10;
  const vals = data.map((d) => d.value);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const x = (i: number) => pad + (i / (data.length - 1)) * (w - 2 * pad);
  const y = (v: number) => h - pad - ((v - lo) / span) * (h - 2 * pad);
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h + 18}`} width="100%" role="img" aria-label={`Trend from ${vals[0]} to ${vals[vals.length - 1]} ${unit}`}>
      <path d={path} className="draw" pathLength={1} fill="none" stroke="var(--red)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d, i) => <circle key={i} cx={x(i)} cy={y(d.value)} r={3.5} fill="var(--red)" />)}
      <text x={0} y={h + 14}>{data[0].label}</text>
      <text x={w} y={h + 14} textAnchor="end">{data[data.length - 1].label}</text>
    </svg>
  );
}
