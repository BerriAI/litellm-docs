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
const BINS = 46; // histogram bins, equal width on the log axis
const QUANTILES = [
  {key: 'p50', q: 0.5, label: 'Median'},
  {key: 'p90', q: 0.9, label: 'p90'},
  {key: 'p99', q: 0.99, label: 'p99'},
];

// --- Latency model -------------------------------------------------------------------------
// Each path's distribution is a piecewise log-linear quantile function through five knots:
// p0 = 0.85 x p50, p50, p90, p99 and p100 = 1.3 x p99. Its inverse, the CDF, is then piecewise
// linear in log(latency). The histogram bins that CDF: a bin's mass is the CDF at its right edge
// minus the CDF at its left edge.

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

// Bin edges in ms, evenly spaced on the log axis.
const BIN_EDGES = Array.from({length: BINS + 1}, (_, i) => X_MIN * Math.pow(X_MAX / X_MIN, i / BINS));

// Share of all requests that lands in each bin, split by path, for one request type and one Rust
// share (0 to 1). `reference` is every request forwarded to Python, so the bars fill it at 0%.
export function histogram(paths, rustShare) {
  const mass = (path, i) => cdf(path, BIN_EDGES[i + 1]) - cdf(path, BIN_EDGES[i]);
  return Array.from({length: BINS}, (_, i) => ({
    lo: BIN_EDGES[i],
    hi: BIN_EDGES[i + 1],
    rust: rustShare * mass(paths.rust, i),
    forwarded: (1 - rustShare) * mass(paths.forwarded, i),
    reference: mass(paths.forwarded, i),
  }));
}

// Upper bound and ticks for the share axis: the tallest stacked bar or reference bin across every
// request type at this Rust share, rounded up to a round step, so no bar clips and the scale
// holds still when the reader flips the request type.
function shareAxis(rustShare) {
  let tallest = 0;
  Object.values(TRAFFIC_MIX_DATA).forEach(paths =>
    histogram(paths, rustShare).forEach(b => (tallest = Math.max(tallest, b.rust + b.forwarded, b.reference))),
  );
  const step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5].find(st => tallest / st <= 5) || 1;
  const count = Math.max(1, Math.ceil(tallest / step - 1e-9));
  return {max: count * step, ticks: Array.from({length: count + 1}, (_, i) => i * step)};
}

// --- Drawing -------------------------------------------------------------------------------

const fmt = (v, digits = 2) => v.toFixed(digits);
const pct = share => `${Math.round(share * 100)}%`;

const W = 760;
const H = 356;
const LEFT = 56;
const RIGHT = W - 24;
const TOP = 60;
const BOTTOM = H - 46;
const BAR_GAP = 1; // px between neighbouring bars
const MARK_ROW = 14; // px between staggered quantile labels
const MARK_WIDTH = 80; // px one "p50 1.23 ms" label needs, including its gap
const sx = ms => LEFT + (Math.log(ms / X_MIN) / Math.log(X_MAX / X_MIN)) * (RIGHT - LEFT);
const r1 = v => Math.round(v * 10) / 10;

// Unfilled step outline over the bins that hold any of `key`, dropping to the baseline at both ends.
function stepPath(bins, key, sy) {
  const used = bins.filter(b => b[key] > 0);
  if (!used.length) return '';
  const steps = used.map(b => `V${r1(sy(b[key]))}H${r1(sx(b.hi))}`).join('');
  return `M${r1(sx(used[0].lo))} ${r1(sy(0))}${steps}V${r1(sy(0))}`;
}

function MixChart({paths, rustShare, stats, typeLabel}) {
  const bins = histogram(paths, rustShare);
  const axis = shareAxis(rustShare);
  const sy = share => BOTTOM - (share / axis.max) * (BOTTOM - TOP);

  // Quantile lines span the plot. Each label sits to the right of its line, above the plot. When
  // two lines are closer than a label is wide, the left one is raised a row, so no label overlaps
  // another label or another line.
  const marks = QUANTILES.map(({key}) => ({key, ms: stats[key], x: sx(stats[key]), row: 0}));
  for (let i = marks.length - 2; i >= 0; i--) {
    if (marks[i + 1].x - marks[i].x < MARK_WIDTH) marks[i].row = marks[i + 1].row + 1;
  }

  const inRange = bins.reduce((sum, b) => sum + b.rust + b.forwarded, 0);
  const peak = bins.reduce((best, b) => (b.rust + b.forwarded > best.rust + best.forwarded ? b : best), bins[0]);
  const label =
    `Histogram of latency per request for ${typeLabel.toLowerCase()} requests with ${pct(rustShare)} served by Rust ` +
    `and ${pct(1 - rustShare)} forwarded to Python: ${BINS} bins of equal width on a log axis from ${X_MIN} to ${X_MAX} ms, ` +
    `each bar the share of requests in that bin, stacked by path. ` +
    `The tallest bar holds ${pct(peak.rust + peak.forwarded)} of requests, between ${fmt(peak.lo)} and ${fmt(peak.hi)} ms` +
    `${inRange < 0.995 ? `, and ${pct(1 - inRange)} of requests fall outside the axis` : ''}. ` +
    `Vertical lines mark the mixed traffic at p50 ${fmt(stats.p50)} ms, p90 ${fmt(stats.p90)} ms and p99 ${fmt(stats.p99)} ms. ` +
    `An outline shows every request forwarded to Python: p50 ${fmt(paths.forwarded.p50)} ms, ` +
    `p90 ${fmt(paths.forwarded.p90)} ms, p99 ${fmt(paths.forwarded.p99)} ms.`;

  return (
    <svg className={s.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {axis.ticks.map(t => (
        <g key={t}>
          <line x1={LEFT} x2={RIGHT} y1={r1(sy(t))} y2={r1(sy(t))} className={s.grid} />
          <text x={LEFT - 8} y={r1(sy(t) + 4)} className={s.tick} textAnchor="end">{pct(t)}</text>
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
      <text x={LEFT} y={H - 8} className={s.tick}>Vertical: share of requests per bin</text>

      {bins.map((b, i) => {
        const x = r1(sx(b.lo) + BAR_GAP / 2);
        const width = r1(sx(b.hi) - sx(b.lo) - BAR_GAP);
        const rustTop = sy(b.rust);
        const mixTop = sy(b.rust + b.forwarded);
        return (
          <g key={i}>
            {b.rust > 0 && <rect x={x} y={r1(rustTop)} width={width} height={r1(BOTTOM - rustTop)} className={s.barRs} />}
            {b.forwarded > 0 && (
              <rect x={x} y={r1(mixTop)} width={width} height={r1(rustTop - mixTop)} className={s.barPy} />
            )}
          </g>
        );
      })}
      <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} className={s.axis} />
      <path d={stepPath(bins, 'reference', sy)} className={s.lineRef} />

      {marks.map(m => {
        const base = TOP - 8 - m.row * MARK_ROW;
        return (
          <g key={m.key}>
            <line x1={r1(m.x)} x2={r1(m.x)} y1={base - 9} y2={BOTTOM} className={s.guide} />
            <text x={r1(m.x + 5)} y={base} className={s.mark}>
              {m.key}
              <tspan className={s.markValue}> {fmt(m.ms)} ms</tspan>
            </text>
          </g>
        );
      })}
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
            All requests on Python, outline
          </span>
          <span className={s.key}>
            <i className={`${s.swatch} ${s.swGuide}`} />
            p50, p90, p99 of the mix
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
