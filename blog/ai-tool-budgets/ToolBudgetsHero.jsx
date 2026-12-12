import React from 'react';
import styles from './launch.module.css';

const tools = [
  {name: 'Claude Code', logo: 'claude.svg', spend: 120},
  {name: 'GitHub Copilot', logo: 'github_copilot.svg', spend: 90},
  {name: 'Antigravity', logo: 'antigravity-color.svg', spend: 56},
];
const budget = 500;
const used = tools.reduce((total, tool) => total + tool.spend, 0);

export default function ToolBudgetsHero() {
  return <section className={styles.hero} data-full-width aria-labelledby="ai-tool-budgets-title">
    <div className={styles.heroInner}>
      <header className={styles.masthead}>
        <img src="/img/brand/litellm-logo-white.png" width="146" height="40" alt="LiteLLM"/>
        <span>SHARED AI BUDGETS</span>
      </header>
      <h1 id="ai-tool-budgets-title" className={styles.title}>One budget across<br/>your AI tools.</h1>
      <div className={styles.tools}>
        {tools.map(tool => <div className={styles.tool} key={tool.name}>
          <div className={styles.toolLogo}><img src={'/img/ai-tool-budgets/logos/'+tool.logo} alt="" width="120" height="120"/></div>
          <div className={styles.toolName}>{tool.name}</div>
          <div className={styles.toolSpend}>${tool.spend}<span> used</span></div>
        </div>)}
      </div>
      <div className={styles.consumption}>
        <div className={styles.consumptionValue}><strong>${used}<span> used</span></strong><span>of ${budget}</span></div>
        <div className={styles.consumptionTrack} role="progressbar" aria-label="Demo team budget used" aria-valuenow={used} aria-valuemin={0} aria-valuemax={budget}>
          <span style={{width: `${used / budget * 100}%`}}/>
        </div>
        <div className={styles.consumptionDetail}><span>{(used / budget * 100).toFixed(1)}% of team budget</span><span>${budget-used} remaining</span></div>
      </div>
      <figure className={styles.interface}>
        <img src="/img/ai-tool-budgets/hero-product.png" width="1280" height="1318" alt="LiteLLM team budget: $266 spent of $500 across Claude Code, GitHub Copilot and Antigravity. Individual tool caps are unset."/>
        <figcaption>Inside LiteLLM</figcaption>
      </figure>
      <footer className={styles.heroFoot}><span>Route your tools through LiteLLM. Share one budget.</span><span>PRODUCT PREVIEW · DEMO DATA</span></footer>
    </div>
  </section>;
}

export function ProductScreenshot({src,alt,children}) {
  return <figure className={styles.productShot} data-full-width><a href={src} aria-label={'View full-size image. '+alt}><img src={src} alt={alt} loading="lazy"/></a><figcaption>{children} <a href={src}>View full size</a>.</figcaption></figure>;
}
