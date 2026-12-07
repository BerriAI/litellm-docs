import React, {useState} from 'react';
import s from './TrafficMix.module.css';

// Interactive chart for the "Rust messages native gateway" post. With LITELLM_RUST_FIRST=1 some
// share of /v1/messages requests is served natively by the Rust gateway and the rest is forwarded
// to Python on the same host. The reader picks that share and sees the aggregate CPU and latency.
// Same frame and CSS variables as blog/better_benchmarks/charts.js, so it follows light and dark
// mode. Everything is computed from the constant below, with no randomness, so the server render
// and the client render agree.

// Measured locally, one request at a time, mock Anthropic upstream, 2 cores. Latency quantiles in
// ms and CPU ms per request. Swap these numbers to update the widget. A forwarded request measured
// within noise of Python alone, so it is modelled as Python alone plus the loopback hop.
const HOP_MS = 0.15;
const forwardedFrom = ({p50, p90, p99, cpu}) => ({
  p50: p50 + HOP_MS,
  p90: p90 + HOP_MS,
  p99: p99 + HOP_MS,
  cpu,
});
const PATHS = {
  unary: {
    label: 'Unary',
    rust: {p50: 1.08, p90: 1.38, p99: 2.15, cpu: 0.85},
    pythonAlone: {p50: 15.41, p90: 18.01, p99: 22.81, cpu: 15.29},
  },
  stream: {
    label: '20-event stream',
    rust: {p50: 1.1, p90: 1.46, p99: 2.24, cpu: 0.93},
    pythonAlone: {p50: 20.44, p90: 24.58, p99: 29.64, cpu: 20.75},
  },
};

export const TRAFFIC_MIX_DATA = Object.fromEntries(
  Object.entries(PATHS).map(([key, path]) => [key, {...path, forwarded: forwardedFrom(path.pythonAlone)}]),
);

const DEFAULT_RUST_SHARE = 70; // percent
const X_MIN = 0.5; // ms, left edge of the log axis
const X_MAX = 100; // ms, right edge
const X_TICKS = [0.5, 1, 2, 5, 10, 20, 50, 100];
const Y_TICKS = [0, 0.25, 0.5, 0.75, 1];
const QUANTILES = [
  {key: 'p50', q: 0.5, label: 'Median'},
  {key: 'p90', q: 0.9, label: 'p90'},
  {key: 'p99', q: 0.99, label: 'p99'},
];

// --- Latency model -------------------------------------------------------------------------
// Each path's distribution is a piecewise log-linear quantile function through five knots:
// p0 = 0.85 x p50, p50, p90, p99 and p100 = 1.3 x p99. Its inverse, the CDF, is then piecewise
// linear in log(latency), which is what the chart draws.

const knotsOf = ({p50, p90, p99}) => [
  {q: 0, ms: 0.85 * p50},
  {q: 0.5, ms: p50},
  {q: 0.9, ms: p90},
  {q: 0.99, ms: p99},
  {q: 1, ms: 1.3 * p99},
];

// Share of one path's requests that finish within `ms`.
export function cdf(path, ms) {
  const knots = knotsOf(path);
  if (ms <= knots[0].ms) return 0;
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1];
    const b = knots[i];
    if (ms <= b.ms) {
      const t = Math.log(ms / a.ms) / Math.log(b.ms / a.ms);
      return a.q + t * (b.q - a.q);
    }
  }
  return 1;
}

// Share of the mixed traffic that finishes within `ms`. `rustShare` is 0 to 1.
export function mixCdf(paths, rustShare, ms) {
  return rustShare * cdf(paths.rust, ms) + (1 - rustShare) * cdf(paths.forwarded, ms);
}

// Smallest latency by which a share `q` of the mixed traffic has finished, found by bisection
// in log space (the mixture has no closed-form quantile).
export function mixQuantile(paths, rustShare, q) {
  let lo = Math.log(0.01);
  let hi = Math.log(10000);
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (mixCdf(paths, rustShare, Math.exp(mid)) >= q) hi = mid;
    else lo = mid;
  }
  return Math.exp(hi);
}

// Everything the widget shows for one request type and one Rust share (0 to 1).
export function summarize(paths, rustShare) {
  const cpu = rustShare * paths.rust.cpu + (1 - rustShare) * paths.forwarded.cpu;
  const out = {cpu, speedup: paths.pythonAlone.cpu / cpu};
  QUANTILES.forEach(({key, q}) => (out[key] = mixQuantile(paths, rustShare, q)));
  return out;
}

// A fixed grid of latencies for drawing the curves: evenly spaced on the log axis, plus every
// knot so the corners of each curve land exactly.
function latencyGrid(paths) {
  const steps = 160;
  const grid = [];
  for (let i = 0; i <= steps; i++) grid.push(X_MIN * Math.pow(X_MAX / X_MIN, i / steps));
  [paths.rust, paths.forwarded, paths.pythonAlone].forEach(path =>
    knotsOf(path).forEach(k => k.ms > X_MIN && k.ms < X_MAX && grid.push(k.ms)),
  );
  return grid.sort((a, b) => a - b);
}

// --- Drawing -------------------------------------------------------------------------------

const fmt = (v, digits = 2) => v.toFixed(digits);
const pct = share => `${Math.round(share * 100)}%`;

const W = 760;
const H = 330;
const LEFT = 56;
const RIGHT = W - 24;
const TOP = 34;
const BOTTOM = H - 46;
const sx = ms => LEFT + (Math.log(ms / X_MIN) / Math.log(X_MAX / X_MIN)) * (RIGHT - LEFT);
const sy = share => BOTTOM - share * (BOTTOM - TOP);
const r1 = v => Math.round(v * 10) / 10;
const linePath = points => points.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`).join('');
// A filled band between a lower and an upper curve.
const bandPath = (lower, upper) => `${linePath(upper)}${linePath(lower.slice().reverse()).replace('M', 'L')}Z`;

function MixChart({paths, rustShare, stats, typeLabel}) {
  const grid = latencyGrid(paths);
  const rustTop = grid.map(ms => [sx(ms), sy(rustShare * cdf(paths.rust, ms))]);
  const mixTop = grid.map(ms => [sx(ms), sy(mixCdf(paths, rustShare, ms))]);
  const floor = grid.map(ms => [sx(ms), sy(0)]);
  const reference = grid.map(ms => [sx(ms), sy(cdf(paths.pythonAlone, ms))]);

  // Quantile markers sit on the mixed curve. Their labels go above the plot, pushed apart so
  // they never overlap when the three quantiles are close together.
  const marks = QUANTILES.map(({key, q}) => ({key, q, x: sx(stats[key]), lx: sx(stats[key])}));
  for (let i = 1; i < marks.length; i++) marks[i].lx = Math.max(marks[i].lx, marks[i - 1].lx + 30);
  const overflow = marks[marks.length - 1].lx - (RIGHT - 12);
  if (overflow > 0) marks.forEach(m => (m.lx -= overflow));

  const label =
    `Cumulative latency distribution for ${typeLabel.toLowerCase()} requests with ${pct(rustShare)} served by Rust ` +
    `and ${pct(1 - rustShare)} forwarded to Python, on a log axis from ${X_MIN} to ${X_MAX} ms. ` +
    `Mixed traffic: median ${fmt(stats.p50)} ms, p90 ${fmt(stats.p90)} ms, p99 ${fmt(stats.p99)} ms. ` +
    `Python alone for reference: median ${fmt(paths.pythonAlone.p50)} ms, p90 ${fmt(paths.pythonAlone.p90)} ms, ` +
    `p99 ${fmt(paths.pythonAlone.p99)} ms.`;

  return (
    <svg className={s.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {Y_TICKS.map(t => (
        <g key={t}>
          <line x1={LEFT} x2={RIGHT} y1={sy(t)} y2={sy(t)} className={s.grid} />
          <text x={LEFT - 8} y={sy(t) + 4} className={s.tick} textAnchor="end">{pct(t)}</text>
        </g>
      ))}
      {X_TICKS.map(t => (
        <g key={t}>
          <line x1={sx(t)} x2={sx(t)} y1={TOP} y2={BOTTOM} className={s.grid} />
          <text x={sx(t)} y={BOTTOM + 16} className={s.tick} textAnchor="middle">{t}</text>
        </g>
      ))}
      <text x={(LEFT + RIGHT) / 2} y={H - 8} className={s.tick} textAnchor="middle">
        Latency per request, ms (log scale)
      </text>
      <text x={LEFT} y={H - 8} className={s.tick}>Vertical: share of requests finished</text>

      <path d={bandPath(floor, rustTop)} className={s.areaRs} />
      <path d={bandPath(rustTop, mixTop)} className={s.areaPy} />
      <path d={linePath(reference)} className={`${s.line} ${s.lineRef}`} />
      {rustShare > 0 && <path d={linePath(rustTop)} className={`${s.line} ${s.lineRs}`} />}
      <path d={linePath(mixTop)} className={`${s.line} ${s.lineMix}`} />

      {marks.map(m => (
        <g key={m.key}>
          <line x1={m.x} x2={m.x} y1={TOP} y2={BOTTOM} className={s.guide} />
          <line x1={m.x} x2={m.lx} y1={TOP} y2={TOP - 8} className={s.guide} />
          <circle cx={m.x} cy={sy(m.q)} r={3.6} className={s.dot} />
          <text x={m.lx} y={TOP - 12} className={s.mark} textAnchor="middle">{m.key}</text>
        </g>
      ))}
    </svg>
  );
}

function Stat({label, value, unit, note, accent}) {
  return (
    <div className={s.stat}>
      <span className={s.statLabel}>{label}</span>
      <span className={`${s.statValue} ${accent ? s.accent : ''}`}>
        {value}
        {unit && <span className={s.statUnit}> {unit}</span>}
      </span>
      {note && <span className={s.statNote}>{note}</span>}
    </div>
  );
}

export default function TrafficMix({n, initialShare = DEFAULT_RUST_SHARE, initialType = 'unary'}) {
  const [sharePct, setSharePct] = useState(initialShare);
  const [type, setType] = useState(initialType);
  const paths = TRAFFIC_MIX_DATA[type];
  const rustShare = sharePct / 100;
  const stats = summarize(paths, rustShare);

  return (
    <figure className={s.fig}>
      <div className={s.art}>
        <div className={s.head}>
          <span className={s.eyebrow}>
            {n && <span className={s.num}>{n}</span>}
            LITELLM_RUST_FIRST=1 · /V1/MESSAGES · MIXED TRAFFIC
          </span>
          <p className={s.title}>The more requests Rust serves, the less the whole mix costs</p>
        </div>

        <div className={s.controls}>
          <label className={s.slider}>
            <span className={s.controlLabel}>
              Share of requests served by Rust
              <output className={s.shareValue}>{sharePct}%</output>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={sharePct}
              onChange={e => setSharePct(Number(e.target.value))}
              aria-valuetext={`${sharePct}% served by Rust, ${100 - sharePct}% forwarded to Python`}
            />
            <span className={s.sliderEnds}>
              <span>0%, all forwarded</span>
              <span>100%, all Rust</span>
            </span>
          </label>
          <div className={s.toggleWrap}>
            <span className={s.controlLabel}>Request type</span>
            <div className={s.toggle} role="group" aria-label="Request type">
              {Object.entries(TRAFFIC_MIX_DATA).map(([key, d]) => (
                <button
                  key={key}
                  type="button"
                  className={`${s.toggleBtn} ${key === type ? s.toggleOn : ''}`}
                  aria-pressed={key === type}
                  onClick={() => setType(key)}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={s.stats} aria-live="polite">
          <Stat label="CPU per request" value={fmt(stats.cpu)} unit="ms" note="mean across the mix" />
          <Stat label="CPU saving" value={`${fmt(stats.speedup, 1)}x`} note="less CPU than Python alone" accent />
          {QUANTILES.map(({key, label}) => (
            <Stat
              key={key}
              label={`${label} latency`}
              value={fmt(stats[key])}
              unit="ms"
              note={`Python alone ${fmt(paths.pythonAlone[key])} ms`}
            />
          ))}
        </div>

        <div className={s.legend}>
          <span className={s.key}>
            <i className={`${s.swatch} ${s.swRs}`} />
            Served by Rust, {pct(rustShare)}
          </span>
          <span className={s.key}>
            <i className={`${s.swatch} ${s.swPy}`} />
            Forwarded to Python, {pct(1 - rustShare)}
          </span>
          <span className={s.key}>
            <i className={`${s.swatch} ${s.swRef}`} />
            Python alone, for reference
          </span>
        </div>
        <div className={s.scroll}>
          <MixChart paths={paths} rustShare={rustShare} stats={stats} typeLabel={paths.label} />
        </div>
      </div>
      <figcaption>
        Modelled from single-request latency quantiles measured against a mock upstream on 2 cores. Your mix, hardware
        and providers will differ.
      </figcaption>
    </figure>
  );
}
