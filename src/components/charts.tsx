import { useId, useState, type ReactNode } from 'react';
import { formatDate } from '../lib/dates';

// Small hand-rolled SVG charts. Single series in the accent hue, recessive axes,
// thin marks, and a hover/tap readout (no color-only meaning; values always shown as text).

interface Pt { date: string; value: number }

function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) return [min];
  const span = max - min;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

function Readout({ children }: { children: ReactNode }) {
  return <div className="tabular min-h-6 text-sm text-muted" aria-live="polite">{children}</div>;
}

/** Weight over time with optional milestone reference lines. */
export function LineChart({ points, refs = [], unit, height = 190, label }: { points: Pt[]; refs?: { value: number; label: string }[]; unit: string; height?: number; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 380;
  const H = height;
  const pad = { l: 32, r: 8, t: 12, b: 24 };
  const values = points.map((p) => p.value);
  const visibleRefs = refs.filter((r) => values.length && r.value <= Math.max(...values) + 6);
  const all = [...values, ...visibleRefs.map((r) => r.value)];
  const lo = Math.floor(Math.min(...all) - 1);
  const hi = Math.ceil(Math.max(...all) + 1);
  const t0 = points.length ? new Date(points[0].date).getTime() : 0;
  const t1 = points.length ? new Date(points[points.length - 1].date).getTime() : 1;
  const x = (d: string) => pad.l + ((new Date(d).getTime() - t0) / Math.max(t1 - t0, 1)) * (W - pad.l - pad.r) || pad.l + (W - pad.l - pad.r) / 2;
  const y = (v: number) => pad.t + (1 - (v - lo) / Math.max(hi - lo, 1)) * (H - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const hp = hover !== null ? points[hover] : points[points.length - 1];
  return (
    <figure>
      <Readout>{hp ? <><strong className="text-ink">{hp.value} {unit}</strong> · {formatDate(hp.date, { weekday: true })}</> : ' '}</Readout>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" role="img" aria-label={label}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          points.forEach((p, i) => { if (Math.abs(x(p.date) - px) < Math.abs(x(points[best].date) - px)) best = i; });
          setHover(best);
        }}
        onPointerLeave={() => setHover(null)}
      >
        {niceTicks(lo, hi).map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--c-line)" strokeWidth="1" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--c-faint)">{t}</text>
          </g>
        ))}
        {visibleRefs.map((r) => (
          <g key={r.value}>
            <line x1={pad.l} x2={W - pad.r} y1={y(r.value)} y2={y(r.value)} stroke="var(--c-amber)" strokeWidth="1.5" strokeDasharray="4 4" />
            <text x={W - pad.r} y={y(r.value) - 4} textAnchor="end" fontSize="11" fill="var(--c-muted)">{r.label}</text>
          </g>
        ))}
        {points.length > 1 && <path d={path} fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
        {points.map((p, i) => (
          <circle key={p.date + i} cx={x(p.date)} cy={y(p.value)} r={hover === i || points.length < 20 ? 4.5 : 0} fill="var(--c-accent)" stroke="var(--c-surface)" strokeWidth="2" />
        ))}
        {hover !== null && hp && <line x1={x(hp.date)} x2={x(hp.date)} y1={pad.t} y2={H - pad.b} stroke="var(--c-faint)" strokeWidth="1" />}
        {points.length > 0 && (
          <>
            <text x={pad.l} y={H - 6} fontSize="11" fill="var(--c-faint)">{formatDate(points[0].date)}</text>
            <text x={W - pad.r} y={H - 6} textAnchor="end" fontSize="11" fill="var(--c-faint)">{formatDate(points[points.length - 1].date)}</text>
          </>
        )}
      </svg>
    </figure>
  );
}

/** Daily bars (e.g. calories) with an optional dashed target line. Empty days show as gaps. */
export function BarChart({ points, target, unit, height = 170, label, emptyLabel = 'nothing logged' }: { points: Pt[]; target?: number | null; unit: string; height?: number; label: string; emptyLabel?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const W = 380;
  const H = height;
  const pad = { l: 32, r: 6, t: 10, b: 22 };
  const max = Math.max(1, ...points.map((p) => p.value), target ?? 0) * 1.08;
  const bw = (W - pad.l - pad.r) / Math.max(points.length, 1);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const hp = hover !== null ? points[hover] : null;
  const ticks = niceTicks(0, max, 3);
  return (
    <figure>
      <Readout>
        {hp ? <><strong className="text-ink">{hp.value ? `${hp.value.toLocaleString()} ${unit}` : emptyLabel}</strong> · {formatDate(hp.date, { weekday: true })}</> : 'Tap a bar for details'}
      </Readout>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label} aria-describedby={id}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--c-line)" strokeWidth="1" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--c-faint)">{t >= 1000 ? `${t / 1000}k` : t}</text>
          </g>
        ))}
        {points.map((p, i) => {
          const h = Math.max(0, H - pad.b - y(p.value));
          const bx = pad.l + i * bw + 1;
          const w = Math.max(2, bw - 2);
          return (
            <g key={p.date} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onClick={() => setHover(i)}>
              <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
              {p.value > 0 && <path d={`M${bx},${H - pad.b} V${H - pad.b - h + Math.min(4, h)} q0,-4 4,-4 H${bx + w - 4} q4,0 4,4 V${H - pad.b} Z`} fill="var(--c-accent)" opacity={hover === null || hover === i ? 1 : 0.55} />}
            </g>
          );
        })}
        {target ? (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={y(target)} y2={y(target)} stroke="var(--c-amber)" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={W - pad.r} y={y(target) - 4} textAnchor="end" fontSize="11" fill="var(--c-muted)">target</text>
          </g>
        ) : null}
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--c-line)" />
        {points.length > 0 && (
          <>
            <text x={pad.l} y={H - 6} fontSize="11" fill="var(--c-faint)">{formatDate(points[0].date)}</text>
            <text x={W - pad.r} y={H - 6} textAnchor="end" fontSize="11" fill="var(--c-faint)">{formatDate(points[points.length - 1].date)}</text>
          </>
        )}
      </svg>
      <figcaption id={id} className="sr-only">{points.map((p) => `${formatDate(p.date)}: ${p.value} ${unit}`).join('; ')}</figcaption>
    </figure>
  );
}
