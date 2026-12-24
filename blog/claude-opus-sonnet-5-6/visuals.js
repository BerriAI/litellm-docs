import React from 'react';
import s from './visuals.module.css';

const PRICES = [
  ['Input', '$4.00', '$2.00'],
  ['Output', '$20.00', '$10.00'],
  ['Cache read', '$0.20', '$0.10'],
];
const WRITES = [
  ['5 min', '$5.00', '$2.50'],
  ['1 h', '$8.00', '$4.00'],
];

export function PricingCard() {
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.priceHead}>
          <div>
            <div className={s.eyebrow}>Price per 1M tokens, Claude API</div>
            <div className={s.model}>claude-*-5-6</div>
          </div>
          <span className={s.badgeSame}>Same as the 5.5 models</span>
        </div>
        <div className={s.grid} role="table" aria-label="Claude Opus 5.6 and Claude Sonnet 5.6 prices per 1M tokens">
          <div className={s.row} role="row">
            <span role="columnheader"><span className={s.srOnly}>Token type</span></span>
            <span className={s.colHead} role="columnheader">Opus 5.6</span>
            <span className={s.colHead} role="columnheader">Sonnet 5.6</span>
          </div>
          {PRICES.map(([label, opus, sonnet]) => (
            <div className={s.row} role="row" key={label}>
              <span className={s.rowHead} role="rowheader">{label}</span>
              <span className={s.big} role="cell">{opus}</span>
              <span className={s.big} role="cell">{sonnet}</span>
            </div>
          ))}
          {WRITES.map(([ttl, opus, sonnet]) => (
            <div className={s.row} role="row" key={ttl}>
              <span className={s.rowHead} role="rowheader">Cache write <em className={s.ttl}>{ttl}</em></span>
              <span className={s.cacheWrite} role="cell">{opus}</span>
              <span className={s.cacheWrite} role="cell">{sonnet}</span>
            </div>
          ))}
        </div>
        <div className={s.chips}>
          <span className={s.chip}>Claude API batch 50% off</span>
          <span className={s.chip}>Claude API inference_geo: "us" 1.1x</span>
          <span className={s.chip}>Bedrock us. profiles +10%</span>
          <span className={s.chipOff}>Opus 5.6 fast mode not listed for Claude API or Bedrock</span>
        </div>
      </div>
      <figcaption className={s.cap}>
        Both models have a 1M-token context window and 128K max output. Bedrock global. profiles cost the same as the Claude API.
      </figcaption>
    </figure>
  );
}
