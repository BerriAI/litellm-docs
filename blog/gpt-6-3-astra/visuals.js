import React from 'react';
import s from './visuals.module.css';

const PRICES = [
  ['Input', '$8.00', '$16.00'],
  ['Output', '$40.00', '$60.00'],
  ['Cached input', '$0.40', '$0.80'],
];

export function PricingCard() {
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.priceHead}>
          <div>
            <div className={s.eyebrow}>Price per 1M tokens</div>
            <div className={s.model}>gpt-6.3-astra</div>
          </div>
          <span className={s.badgeSame}>Same as GPT-6.2 Astra</span>
        </div>
        <div className={s.grid} role="table" aria-label="GPT-6.3 Astra prices per 1M tokens">
          <div className={s.row} role="row">
            <span role="columnheader"><span className={s.srOnly}>Token type</span></span>
            <span className={s.colHead} role="columnheader">Up to 272K input</span>
            <span className={s.colHead} role="columnheader">Above 272K input</span>
          </div>
          {PRICES.map(([label, base, long]) => (
            <div className={s.row} role="row" key={label}>
              <span className={s.rowHead} role="rowheader">{label}</span>
              <span className={s.big} role="cell">{base}</span>
              <span className={s.long} role="cell">{long}</span>
            </div>
          ))}
          {[['30 min', '$10.00', '$20.00'], ['12 h', '$20.00', '$40.00']].map(([ttl, base, long]) => (
            <div className={s.row} role="row" key={ttl}>
              <span className={s.rowHead} role="rowheader">Cache write <em className={s.ttl}>{ttl}</em></span>
              <span className={s.cacheWrite} role="cell">{base}</span>
              <span className={s.long} role="cell">{long}</span>
            </div>
          ))}
        </div>
        <div className={s.chips}>
          <span className={s.chip}>Fast mode 2x</span>
          <span className={s.chip}>Batch 50% off</span>
          <span className={s.chipOff}>No Flex</span>
          <span className={s.chip}>Audio at the text rate, 20 tokens/sec</span>
        </div>
      </div>
      <figcaption className={s.cap}>
        Above 272K input tokens, the long-context rates apply to the whole request.
      </figcaption>
    </figure>
  );
}

const ROWS = [
  ['Pro mode', 'reasoning.mode: "pro"', <span className={s.ok}>Supported</span>, <span className={s.bad}>400</span>],
  ['Ultrafast tier', 'service_tier: "ultrafast"', <span className={s.ok}>Supported</span>, <span className={s.bad}>400</span>],
  ['gpt-astra-latest', 'LiteLLM alias, v1.110.0+', <span className={s.dim}>Before reload</span>, <span className={s.ok}>After reload</span>],
  ['Audio input', 'Responses API', <span className={s.dim}>No</span>, <span className={s.ok}>Native</span>],
  ['Video input', 'video_read tool', <span className={s.dim}>No</span>, <span className={s.ok}>Yes</span>],
  ['Persistent reasoning', 'beta, Responses API', <span className={s.dim}>No</span>, <span className={s.ok}>24h per turn</span>],
];

export function ChangeTable() {
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.grid} role="table" aria-label="What changes from GPT-6.2 Astra to GPT-6.3 Astra">
          <div className={s.cmpRow} role="row">
            <span role="columnheader"><span className={s.srOnly}>Feature</span></span>
            <span className={s.colHead} role="columnheader">GPT-6.2 Astra</span>
            <span className={s.colHead} role="columnheader">GPT-6.3 Astra</span>
          </div>
          {ROWS.map(([label, hint, before, after]) => (
            <div className={s.cmpRow} role="row" key={label}>
              <span role="rowheader">
                <span className={s.rowHead}>{label}</span>
                <span className={s.hint}>{hint}</span>
              </span>
              <span className={s.cell} role="cell">{before}</span>
              <span className={s.cell} role="cell">{after}</span>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

function Markers({id}) {
  return (
    <defs>
      {[
        ['', '#52658f'],
        ['-ok', '#53c7b8'],
        ['-bad', '#f08a7a'],
      ].map(([suffix, stroke]) => (
        <marker
          key={suffix}
          id={`${id}${suffix}`}
          viewBox="0 0 8 8"
          refX="6.5"
          refY="4"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto">
          <path d="M1.5 1.5 L6.5 4 L1.5 6.5" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      ))}
    </defs>
  );
}

export function AliasDiagram() {
  const id = 'astra-alias';
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.scroll}>
          <svg
            className={s.svg}
            viewBox="0 0 780 290"
            role="img"
            aria-label="A request for gpt-astra-latest goes through LiteLLM to gpt-6.3-astra at OpenAI. Requests with Pro mode or Ultrafast come back as a 400.">
            <Markers id={id} />
            <rect width="780" height="290" fill="#0d111c" />

            <text x={22} y={30} className={s.sectionLabel} fill="#9aa8cc">AFTER YOU RELOAD PRICE DATA</text>

            <rect x={22} y={58} width={170} height={70} rx={8} className={s.box} />
            <text x={107} y={86} className={s.t} textAnchor="middle">Your app</text>
            <text x={107} y={108} className={s.monoLight} textAnchor="middle">gpt-astra-latest</text>

            <path d="M192 93 L292 93" className={s.wire} markerEnd={`url(#${id})`} />
            <text x={242} y={84} className={s.muted} textAnchor="middle">request</text>

            <rect x={298} y={58} width={184} height={70} rx={8} className={s.boxKey} />
            <text x={390} y={86} className={s.tAccent} textAnchor="middle">LiteLLM</text>
            <text x={390} y={108} className={s.s} textAnchor="middle">alias resolves to 6.3</text>

            <path d="M482 93 L582 93" className={s.wireOk} markerEnd={`url(#${id}-ok)`} />
            <text x={532} y={84} className={s.tagOk} textAnchor="middle">200</text>

            <rect x={588} y={58} width={170} height={70} rx={8} className={s.boxOk} />
            <text x={673} y={86} className={s.tOk} textAnchor="middle">OpenAI</text>
            <text x={673} y={108} className={s.monoOk} textAnchor="middle">gpt-6.3-astra</text>

            <line x1={22} y1={160} x2={758} y2={160} stroke="#1d2944" strokeWidth="1" />

            <text x={22} y={188} className={s.sectionLabel} fill="#f3a596">SAME ALIAS, OLD SETTINGS</text>

            <rect x={22} y={210} width={170} height={56} rx={8} className={s.box} />
            <text x={107} y={234} className={s.monoLight} textAnchor="middle">mode: "pro"</text>
            <text x={107} y={252} className={s.monoLight} textAnchor="middle">tier: "ultrafast"</text>

            <path d="M192 238 L582 238" className={s.wireBad} markerEnd={`url(#${id}-bad)`} />
            <text x={390} y={230} className={s.tagBad} textAnchor="middle">no longer supported on 6.3</text>

            <rect x={588} y={210} width={170} height={56} rx={8} className={s.boxBad} />
            <text x={673} y={236} className={s.tBad} textAnchor="middle">400</text>
            <text x={673} y={254} className={s.s} textAnchor="middle">Bad request</text>
          </svg>
        </div>
      </div>
      <figcaption className={s.cap}>
        Requests to the alias reach GPT-6.3 Astra once prices are reloaded on v1.110.0 and above. Pro mode and Ultrafast settings that worked on 6.2 now fail.
      </figcaption>
    </figure>
  );
}
