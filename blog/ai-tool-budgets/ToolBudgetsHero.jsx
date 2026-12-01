import React from 'react';
import styles from './launch.module.css';

export default function ToolBudgetsHero() {
  return <section className={styles.hero} data-full-width aria-labelledby="ai-tool-budgets-title">
    <div className={styles.heroInner}>
      <header className={styles.masthead}>
        <img src="/img/brand/litellm-logo-blue.png" width="146" height="40" alt="LiteLLM"/>
        <span>AI GATEWAY / COST CONTROLS</span>
      </header>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>PER AI TOOL LIMITS</p>
        <h1 id="ai-tool-budgets-title">Give each<br/>coding tool<br/><span>its own budget.</span></h1>
        <p className={styles.subtitle}>Set team caps, member defaults,<br className={styles.desktopBreak}/> and overrides from LiteLLM.</p>
      </div>
      <figure className={styles.interface}>
        <picture>
          <source media="(max-width: 900px)" srcSet="/img/ai-tool-budgets/hero-product-mobile.png"/>
          <img src="/img/ai-tool-budgets/hero-product.png" width="1120" height="915" alt="LiteLLM member tool limits. Cursor has reached its $50 limit with a member override. Claude Code has spent $42 of its $50 team default and is near its limit."/>
        </picture>
        <figcaption>PRODUCT PREVIEW · DEMO DATA</figcaption>
      </figure>
      <div className={styles.heroFoot}>One member. Separate limits for each tool.</div>
    </div>
  </section>;
}

export function ProductScreenshot({src,alt,children}) {
  return <figure className={styles.productShot} data-full-width><a href={src} aria-label={'View full-size image. '+alt}><img src={src} alt={alt} loading="lazy"/></a><figcaption>{children} <a href={src}>View full size</a>.</figcaption></figure>;
}
