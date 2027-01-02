// Launch post components: the structure of a frontier-lab launch post
// (split-word hero, narrow reading column, tabbed benchmark cards, quote
// cards, per-category eval tables, footnotes) in LiteLLM's palette and type.
//
// Every component is SSR-safe for Docusaurus: nothing touches window during
// render, and the hero canvas only starts in an effect.

import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import styles from './launch.module.css';

/* ------------------------------------------------------------------ hero */

function useFieldCanvas(ref) {
  // Slow drifting points on the hero, the LiteLLM stand-in for a starfield.
  // Paused off screen and disabled for reduced motion.
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, raf = 0, visible = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const points = [];
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      points.length = 0;
      const n = Math.round((w * h) / 5200);
      for (let i = 0; i < n; i++) {
        points.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() < 0.08 ? 1.4 : 0.7,
          v: 0.04 + Math.random() * 0.12,
          p: Math.random() * Math.PI * 2,
        });
      }
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      for (const pt of points) {
        if (!reduce) pt.x = (pt.x + pt.v) % w;
        const a = 0.35 + 0.45 * Math.sin(t / 1400 + pt.p);
        ctx.fillStyle = `rgba(206, 220, 255, ${reduce ? 0.6 : a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduce && visible) raf = requestAnimationFrame(draw);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(draw);
    });
    resize();
    io.observe(canvas);
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [ref]);
}

export function LaunchHero({left, right, title, subtitle, kicker, date, logo = '/img/brand/litellm-logo-white.png'}) {
  const canvas = useRef(null);
  useFieldCanvas(canvas);
  return (
    <header className={styles.hero} data-full-width>
      <canvas ref={canvas} className={styles.field} aria-hidden="true" />
      <div className={styles.heroTop}>
        <img src={logo} alt="LiteLLM" height="22" />
        <span>{kicker}</span>
      </div>
      <div className={styles.split} aria-hidden="true">
        <span>{left}</span>
        <span>{right}</span>
      </div>
      <div className={styles.heroFoot}>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {date && <time>{date}</time>}
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ body */

// Wraps everything after the truncate marker. Markdown written inside it
// (with blank lines around it) reads in the narrow column; components break
// out wider on their own.
export function LaunchBody({children}) {
  return (
    <div className={styles.body} data-full-width>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ tabs */

function Tabs({labels, active, onChange, label}) {
  const refs = useRef([]);
  const onKey = (e, i) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const next = (i + d + labels.length) % labels.length;
    onChange(next);
    refs.current[next]?.focus();
  };
  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {labels.map((l, i) => (
        <button
          key={l}
          ref={(el) => (refs.current[i] = el)}
          type="button"
          role="tab"
          aria-selected={i === active}
          tabIndex={i === active ? 0 : -1}
          className={styles.tab}
          onClick={() => onChange(i)}
          onKeyDown={(e) => onKey(e, i)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- charts */

const COLORS = {featured: '#8fa3ff', ours: '#4f6dff', other: '#c98552'};
const MARKERS = ['circle', 'square', 'diamond', 'triangle'];
const FONT = "'Geist Mono', ui-monospace, monospace";
const INK = 'rgba(232, 238, 255, 0.92)';
const MUTED = 'rgba(200, 212, 245, 0.55)';
const GRID = 'rgba(200, 212, 245, 0.12)';

function fmt(v, kind) {
  if (v == null || Number.isNaN(v)) return '';
  if (kind === 'pct') return `${Math.round(v * 10) / 10}%`;
  if (kind === 'usd') return v >= 100 ? `$${Math.round(v).toLocaleString('en-US')}` : `$${Math.round(v * 100) / 100}`;
  if (kind === 'ms') return v >= 1000 ? `${Math.round(v).toLocaleString('en-US')} ms` : `${Math.round(v * 100) / 100} ms`;
  if (kind === 'x') return `${Math.round(v * 100) / 100}x`;
  return `${Math.round(v * 1000) / 1000}`;
}

function ticks(min, max, count = 5) {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || raw;
  // Start at or below min and end at or above max, so no point falls off the plot.
  const start = Math.floor(min / step), end = Math.ceil(max / step - 1e-9);
  const out = [];
  for (let i = start; i <= end; i++) out.push(Math.round(i * step * 1e6) / 1e6);
  return out;
}

function Marker({shape, x, y, color, size = 6}) {
  const s = size;
  if (shape === 'star') {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.48 : s * 1.25;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      p.push(`${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`);
    }
    return <polygon points={p.join(' ')} fill={color} />;
  }
  if (shape === 'square') return <rect x={x - s * 0.8} y={y - s * 0.8} width={s * 1.6} height={s * 1.6} fill={color} />;
  if (shape === 'diamond') return <polygon points={`${x},${y - s} ${x + s},${y} ${x},${y + s} ${x - s},${y}`} fill={color} />;
  if (shape === 'triangle') return <polygon points={`${x},${y - s} ${x + s},${y + s * 0.8} ${x - s},${y + s * 0.8}`} fill={color} />;
  return <circle cx={x} cy={y} r={s * 0.85} fill={color} />;
}

function seriesStyle(rows) {
  // Featured series gets the star; the rest cycle through shapes in order of
  // first appearance, so the legend and the plot always agree.
  const out = new Map();
  let i = 0;
  for (const r of rows) {
    if (out.has(r.series)) continue;
    const shape = r.group === 'featured' ? 'star' : MARKERS[i++ % MARKERS.length];
    out.set(r.series, {shape, color: COLORS[r.group] || COLORS.other, group: r.group});
  }
  return out;
}

function Legend({styleMap}) {
  return (
    <ul className={styles.legend}>
      {[...styleMap].map(([name, s]) => (
        <li key={name}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <Marker shape={s.shape} x={7} y={7} color={s.color} size={5} />
          </svg>
          {name}
        </li>
      ))}
    </ul>
  );
}

const W = 560, H = 360, M = {l: 58, r: 20, t: 16, b: 46};

function Scatter({rows, metric, xKind, yKind, yLabel, styleMap, svgRef, title}) {
  const pts = rows.filter((r) => r.x && r.x[metric] != null);
  const xs = pts.map((r) => r.x[metric]);
  const ys = pts.map((r) => r.y);
  const xt = ticks(Math.min(0, ...xs), Math.max(...xs) * 1.08);
  const yt = ticks(Math.min(...ys) * 0.9, Math.max(...ys) * 1.04);
  const sx = (v) => M.l + ((v - xt[0]) / (xt[xt.length - 1] - xt[0])) * (W - M.l - M.r);
  const sy = (v) => H - M.b - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * (H - M.t - M.b);
  const bySeries = new Map();
  for (const r of pts) {
    if (!bySeries.has(r.series)) bySeries.set(r.series, []);
    bySeries.get(r.series).push(r);
  }
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className={styles.chart} xmlns="http://www.w3.org/2000/svg">
      {yt.map((v) => (
        <g key={`y${v}`}>
          <line x1={M.l} x2={W - M.r} y1={sy(v)} y2={sy(v)} stroke={GRID} />
          <text x={M.l - 8} y={sy(v) + 4} textAnchor="end" fill={MUTED} fontFamily={FONT} fontSize="11">{fmt(v, yKind)}</text>
        </g>
      ))}
      {xt.map((v) => (
        <text key={`x${v}`} x={sx(v)} y={H - M.b + 18} textAnchor="middle" fill={MUTED} fontFamily={FONT} fontSize="11">{fmt(v, xKind)}</text>
      ))}
      <text x={(M.l + W - M.r) / 2} y={H - 8} textAnchor="middle" fill={INK} fontFamily={FONT} fontSize="12">{metric}</text>
      <text transform={`translate(14 ${(H - M.b + M.t) / 2}) rotate(-90)`} textAnchor="middle" fill={INK} fontFamily={FONT} fontSize="12">{yLabel}</text>
      {[...bySeries].map(([name, list]) => {
        const s = styleMap.get(name);
        const sorted = [...list].sort((a, b) => a.x[metric] - b.x[metric]);
        return (
          <g key={name}>
            {sorted.length > 1 && (
              <polyline points={sorted.map((r) => `${sx(r.x[metric])},${sy(r.y)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="1.6" opacity="0.85" />
            )}
            {sorted.map((r, i) => (
              <g key={`${name}-${i}`}>
                <title>{`${name}${r.label ? ` (${r.label})` : ''}: ${fmt(r.y, yKind)} at ${fmt(r.x[metric], xKind)}`}</title>
                <Marker shape={s.shape} x={sx(r.x[metric])} y={sy(r.y)} color={s.color} size={s.shape === 'star' ? 7 : 5.5} />
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function Bars({rows, yKind, yLabel, styleMap, svgRef, title}) {
  const ys = rows.map((r) => r.y);
  const yt = ticks(0, Math.max(...ys) * 1.12);
  const top = yt[yt.length - 1];
  const sy = (v) => H - M.b - (v / top) * (H - M.t - M.b);
  const band = (W - M.l - M.r) / rows.length;
  const bw = Math.min(64, band * 0.62);
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className={styles.chart} xmlns="http://www.w3.org/2000/svg">
      {yt.map((v) => (
        <g key={`y${v}`}>
          <line x1={M.l} x2={W - M.r} y1={sy(v)} y2={sy(v)} stroke={GRID} />
          <text x={M.l - 8} y={sy(v) + 4} textAnchor="end" fill={MUTED} fontFamily={FONT} fontSize="11">{fmt(v, yKind)}</text>
        </g>
      ))}
      <text transform={`translate(14 ${(H - M.b + M.t) / 2}) rotate(-90)`} textAnchor="middle" fill={INK} fontFamily={FONT} fontSize="12">{yLabel}</text>
      {rows.map((r, i) => {
        const s = styleMap.get(r.series);
        const cx = M.l + band * i + band / 2;
        return (
          <g key={r.series}>
            <rect x={cx - bw / 2} y={sy(r.y)} width={bw} height={Math.max(1, sy(0) - sy(r.y))} fill={s.color} opacity={s.group === 'featured' ? 1 : 0.8} />
            <text x={cx} y={sy(r.y) - 7} textAnchor="middle" fill={INK} fontFamily={FONT} fontSize="11">{fmt(r.y, yKind)}</text>
            <text x={cx} y={H - M.b + 18} textAnchor="middle" fill={MUTED} fontFamily={FONT} fontSize="10.5">{r.series.length > 16 ? `${r.series.slice(0, 15)}…` : r.series}</text>
          </g>
        );
      })}
    </svg>
  );
}

function download(svg, name) {
  const clone = svg.cloneNode(true);
  clone.setAttribute('width', W * 2);
  clone.setAttribute('height', H * 2);
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', '100%');
  bg.setAttribute('height', '100%');
  bg.setAttribute('fill', '#060a1f');
  clone.insertBefore(bg, clone.firstChild);
  const blob = new Blob([new XMLSerializer().serializeToString(clone)], {type: 'image/svg+xml'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.svg`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// One chart in a card: title, optional x-axis switch, download, legend,
// plot, then the italic caption that states the result in a sentence.
export function ChartCard({data, chart, title, caption, kind = 'scatter', yLabel = 'Score', yKind = 'pct', xKinds = {}, lowerIsBetter = false}) {
  const spec = data?.charts?.[chart];
  const svgRef = useRef(null);
  const selectId = useId();
  const metrics = spec?.xMetrics || [];
  const [metric, setMetric] = useState(metrics[0]);
  const styleMap = useMemo(() => seriesStyle(spec?.rows || []), [spec]);
  if (!spec) return <p className={styles.missing}>No data for chart "{chart}". Run scripts/csv-to-json.mjs.</p>;
  const fullTitle = lowerIsBetter ? `${title} (lower is better)` : title;
  return (
    <figure className={styles.card}>
      <div className={styles.cardHead}>
        <h3>{fullTitle}</h3>
        <button type="button" className={styles.iconButton} onClick={() => download(svgRef.current, chart)} aria-label={`Download ${title} as SVG`}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M8 2v8m0 0 3-3m-3 3L5 7M3 13h10" /></svg>
        </button>
      </div>
      {kind === 'scatter' && metrics.length > 1 && (
        <label className={styles.select} htmlFor={selectId}>
          <span className={styles.srOnly}>X axis</span>
          <select id={selectId} value={metric} onChange={(e) => setMetric(e.target.value)}>
            {metrics.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
      )}
      <Legend styleMap={styleMap} />
      {kind === 'bar' ? (
        <Bars rows={spec.rows} yKind={yKind} yLabel={yLabel} styleMap={styleMap} svgRef={svgRef} title={fullTitle} />
      ) : (
        <Scatter rows={spec.rows} metric={metric} xKind={xKinds[metric]} yKind={yKind} yLabel={yLabel} styleMap={styleMap} svgRef={svgRef} title={fullTitle} />
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

// A pill tab row over several ChartCards. Each tab is the props of one card.
export function BenchmarkTabs({data, tabs, label = 'Benchmarks'}) {
  const [active, setActive] = useState(0);
  const t = tabs[active];
  return (
    <section className={styles.wide} data-full-width aria-label={label}>
      {tabs.length > 1 && <Tabs labels={tabs.map((x) => x.tab || x.title)} active={active} onChange={setActive} label={label} />}
      <div role="tabpanel">
        <ChartCard key={t.chart} data={data} {...t} />
      </div>
    </section>
  );
}

/* ----------------------------------------------------------- media, quotes */

// Demo recordings or screenshots behind the same pill tabs.
export function DemoTabs({tabs, label = 'Demos'}) {
  const [active, setActive] = useState(0);
  const t = tabs[active];
  return (
    <section className={styles.wide} data-full-width aria-label={label}>
      {tabs.length > 1 && <Tabs labels={tabs.map((x) => x.tab)} active={active} onChange={setActive} label={label} />}
      <figure className={styles.media} role="tabpanel">
        {t.video ? (
          <video key={t.video} src={t.video} poster={t.poster} controls playsInline preload="metadata" aria-label={t.alt} />
        ) : (
          <img key={t.image} src={t.image} alt={t.alt} loading="lazy" />
        )}
        {t.caption && <figcaption>{t.caption}</figcaption>}
      </figure>
    </section>
  );
}

// A real customer or partner quote. Use the company's own logo file.
export function QuoteCard({logo, company, quote, name, role}) {
  return (
    <figure className={styles.quote} data-full-width>
      {logo ? <img src={logo} alt={company} height="22" /> : <span className={styles.quoteCompany}>{company}</span>}
      <blockquote>“{quote}”</blockquote>
      <figcaption>{name}{role ? `, ${role}` : ''}{company ? `, ${company}` : ''}</figcaption>
    </figure>
  );
}

/* ---------------------------------------------------- appendix and notes */

// A footnote can be cited more than once (in prose and again in EvalTables),
// so citations carry data-fnref and Footnotes gives the id to the first one.
export function Fn({n}) {
  return <sup className={styles.fn}><a href={`#fn-${n}`} data-fnref={n}>{n}</a></sup>;
}

// One table per category, models as columns with the featured one first.
export function EvalTables({data}) {
  return (
    <div className={styles.wide} data-full-width>
      {data.categories.map((c) => (
        <section key={c.name} className={styles.evalGroup}>
          <h3>{c.name}</h3>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{c.name}</th>
                  {c.models.map((m, i) => <th key={m} scope="col" className={i === 0 ? styles.featuredCol : undefined}>{m}</th>)}
                </tr>
              </thead>
              <tbody>
                {c.rows.map((r) => (
                  <tr key={r.benchmark}>
                    <th scope="row">{r.benchmark}</th>
                    {r.cells.map((cell, i) => (
                      <td key={c.models[i]} className={i === 0 ? styles.featuredCol : undefined}>
                        {cell.v || '-'}
                        {cell.fn && <Fn n={cell.fn} />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

export function Footnotes({items}) {
  // After hydration, so the server HTML never repeats an id.
  useEffect(() => {
    items.forEach((_, i) => {
      const id = `fnref-${i + 1}`;
      const first = document.querySelector(`[data-fnref="${i + 1}"]`);
      if (first && !document.getElementById(id)) first.id = id;
    });
  }, [items]);
  return (
    <section className={styles.footnotes} data-full-width aria-labelledby="footnotes-title">
      <h2 id="footnotes-title">Footnotes</h2>
      <ol>
        {items.map((text, i) => (
          <li key={i} id={`fn-${i + 1}`}>
            {text} <a href={`#fnref-${i + 1}`} aria-label="Back to text">↩</a>
          </li>
        ))}
      </ol>
    </section>
  );
}
