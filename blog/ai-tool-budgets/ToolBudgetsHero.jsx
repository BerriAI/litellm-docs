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
        <p className={styles.eyebrow}>SHARED AI BUDGETS</p>
        <h1 id="ai-tool-budgets-title">One budget<br/>across your<br/><span>AI tools.</span></h1>
        <p className={styles.subtitle}>Manage Claude Code, Cursor and Codex<br className={styles.desktopBreak}/> spend through LiteLLM.</p>
      </div>
      <figure className={styles.interface}>
        <picture>
          <source media="(max-width: 900px)" srcSet="/img/ai-tool-budgets/hero-product-mobile.png"/>
          <img src="/img/ai-tool-budgets/hero-product.png" width="1280" height="1491" alt="LiteLLM team budget: $266 spent of $500. Claude Code uses $120, Cursor $75, Codex $48 and GitHub Copilot $23. Individual tool caps are unset."/>
        </picture>
        <figcaption>PRODUCT PREVIEW · DEMO DATA</figcaption>
      </figure>
      <div className={styles.heroFoot}>One team budget across four coding tools.</div>
    </div>
  </section>;
}

export function ProductScreenshot({src,alt,children}) {
  return <figure className={styles.productShot} data-full-width><a href={src} aria-label={'View full-size image. '+alt}><img src={src} alt={alt} loading="lazy"/></a><figcaption>{children} <a href={src}>View full size</a>.</figcaption></figure>;
}
