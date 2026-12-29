import React from 'react';
import {models, colors, ProviderMark, HeroFooter} from './heroData';

const plot = {left: 640, width: 510, top: 382, bottom: 642};
const threshold = 20;
const thresholdX = plot.left + plot.width * threshold / 100;

export default function HeroTriage() {
  return <svg
    viewBox="0 0 1400 740"
    role="img"
    aria-label="Prompt cache read share across four models. Two models are below a 20 percent threshold and one model has a regression."
    style={{display: 'block', width: '100%', height: 'auto'}}
  >
    <g fontFamily="Geist, Arial, sans-serif">
      <circle cx="154" cy="314" r="4" fill={colors.red} />
      <text x="173" y="323" fontSize="28" fontWeight="400" fill={colors.white}>
        2 low-cache models <tspan fill={colors.dim}>·</tspan> 1 regression
      </text>
      <text x="1246" y="321" textAnchor="end" fontSize="21" fill={colors.muted}>
        Cache read / input tokens
      </text>

      <g fontFamily="Geist Mono, monospace" fontSize="20" fill={colors.muted}>
        <text x="154" y="369">MODEL</text>
        <text x="1246" y="369" textAnchor="end">HIT RATE</text>
        {[0, 50, 100].map(value => {
          const x = plot.left + plot.width * value / 100;
          return <g key={value}>
            <path d={`M${x},${plot.top} V${plot.bottom}`} stroke={colors.line} />
            <text x={x} y="672" textAnchor={value === 0 ? 'start' : value === 100 ? 'end' : 'middle'}>
              {value}%
            </text>
          </g>;
        })}
      </g>

      {models.map((model, index) => {
        const y = 414 + index * 66;
        const tone = model.status ? colors.red : colors.white;
        return <g key={model.model}>
          <ProviderMark model={model} x={154} y={y - 18} size={32} />
          <text x="204" y={y - 3} fontSize="23" fill={colors.white}>{model.provider}</text>
          <text x="204" y={y + 23} fontSize="20" fill={colors.muted}>{model.model}</text>
          {model.status && <text x="600" y={y + 7} textAnchor="end" fontSize="20" fill={colors.red}>
            {model.status}
          </text>}
          <rect x={plot.left} y={y - 10} width={plot.width} height="22" rx="4" fill={colors.track} />
          <rect x={plot.left} y={y - 10} width={plot.width * model.hitRate / 100} height="22" rx="4" fill={model.status?colors.red:colors.bar} />
          <text x="1246" y={y + 10} textAnchor="end" fontSize="31" fontWeight="400" fill={tone}>
            {model.hitRate.toFixed(1)}%
          </text>
        </g>;
      })}
      <g>
        <path d={`M${thresholdX},${plot.top} V${plot.bottom}`} stroke={colors.background} strokeWidth="8" />
        <path d={`M${thresholdX},${plot.top} V${plot.bottom}`} stroke={colors.red} strokeWidth="3.5" />
        <circle cx={thresholdX} cy={plot.bottom} r="5" fill={colors.red} />
        <rect x={thresholdX - 128} y="340" width="256" height="38" rx="5" fill={colors.red} />
        <text x={thresholdX} y="366" textAnchor="middle" fontSize="22" fontWeight="600" fill={colors.background}>
          20% alert threshold
        </text>
        <path d={`M${thresholdX - 7},378 L${thresholdX},386 L${thresholdX + 7},378`} fill={colors.red} />
      </g>
    </g>
    <HeroFooter />
  </svg>;
}
