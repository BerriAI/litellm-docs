import React from 'react';
import HeroTriage from './HeroTriage';
import {models, colors, ProviderMark} from './heroData';
import styles from './launch.module.css';

function CompactBars() {
  return <svg className={styles.compactScene} viewBox="0 0 720 620" role="img" aria-label="Illustrative cache-read share for four models across Google Gemini, OpenAI, Anthropic and Amazon Bedrock. Two models fall below the 20 percent threshold and one has a regression.">
    <g fontFamily="Geist, Arial, sans-serif">
      <text x="40" y="30" fontSize="24" fill={colors.white}>2 low-cache models · 1 regression</text>
      {models.map((model,index)=>{
        const y=150+index*102;
        return <g key={model.provider}>
          <ProviderMark model={model} x={40} y={y-23} size={38}/>
          <text x="98" y={y-1} fontSize="25" fill={colors.white}>{model.provider}</text>
          <text x="98" y={y+27} fontSize="17" fill={colors.muted}>{model.model}</text>
          <rect x="300" y={y-10} width="300" height="18" fill={colors.track}/>
          <rect x="300" y={y-10} width={model.hitRate*3} height="18" fill={model.status?colors.red:colors.bar}/>
          <text x="680" y={y+5} textAnchor="end" fontSize="28" fill={model.status?colors.red:colors.white}>{model.hitRate.toFixed(1)}%</text>
          {model.status==='Drop'&&<text x="680" y={y+33} textAnchor="end" fontSize="18" fill={colors.red}>65.7 pp drop</text>}
        </g>;
      })}
      <path d="M360,110 V520" stroke={colors.background} strokeWidth="8"/>
      <path d="M360,110 V520" stroke={colors.red} strokeWidth="3.5"/>
      <circle cx="360" cy="520" r="5" fill={colors.red}/>
      <rect x="232" y="60" width="256" height="44" rx="5" fill={colors.red}/>
      <text x="360" y="89" textAnchor="middle" fontSize="22" fontWeight="600" fill={colors.background}>20% alert threshold</text>
      <path d="M353,104 L360,112 L367,104" fill={colors.red}/>
      <text x="300" y="560" fontSize="20" fill={colors.muted}>0%</text>
      <text x="600" y="560" textAnchor="end" fontSize="20" fill={colors.muted}>100%</text>
      <path d="M40,586 H680" stroke={colors.line}/>
      <text x="40" y="616" fontFamily="Geist Mono, monospace" fontSize="18" fill={colors.muted}>ILLUSTRATIVE MODEL USAGE</text>
    </g>
  </svg>;
}

export default function PromptCachingHero() {
  return <section className={styles.hero} data-full-width data-hero-variant="triage" data-palette="cobalt" aria-labelledby="prompt-caching-title">
    <div className={styles.heroInner}>
      <header className={styles.heading}>
        <div className={styles.masthead}>
          <img src="/img/brand/litellm-logo-white.png" width="130" height="35" alt="LiteLLM"/>
          <p className={styles.eyebrow}>AI GATEWAY / OBSERVABILITY</p>
        </div>
        <h1 id="prompt-caching-title">Prompt Caching Alerts</h1>
        <p className={styles.subtitle}>Find the models that need attention.</p>
      </header>
      <div className={styles.scene}><HeroTriage/></div>
      <CompactBars/>
    </div>
  </section>;
}

export function ProductScreenshot({src,alt,children}) {
  return <figure className={styles.productShot} data-full-width>
    <a href={src} aria-label={'View full-size image. '+alt}><img src={src} alt={alt} loading="lazy"/></a>
    <figcaption>{children} <a href={src}>View full size</a>.</figcaption>
  </figure>;
}
