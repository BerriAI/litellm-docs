import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './styles.module.css';

const TEMPLATES = [
  {
    title: 'Cost efficiency',
    target: 'Coding agents',
    summary: 'Repeated work, failed commands, context growth, and cost-reduction experiments.',
  },
  {
    title: 'Engineering workflows',
    target: 'Coding agents',
    summary: 'Recurring tasks that shared instructions, scripts, or tools could handle.',
  },
  {
    title: 'Resolution quality',
    target: 'Support agents',
    summary: 'Unresolved requests, repeated troubleshooting, and escalation decisions.',
  },
  {
    title: 'Knowledge gaps',
    target: 'Support agents',
    summary: 'Missing guidance, failed retrieval, and conflicting answers.',
  },
  {
    title: 'Tool reliability',
    target: 'Tool-using agents',
    summary: 'Tool failures, repeated calls, and workarounds.',
  },
  {
    title: 'Unexpected usage',
    target: 'Any agent',
    summary: 'Usage boundaries and attempts to redirect the agent.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Ask a question',
    desc: 'Pick a starter template or write your own prompt.',
    href: '#1-choose-a-template-or-write-a-question',
  },
  {
    num: '02',
    title: 'Set scope and budget',
    desc: 'Choose agents, dates, filters, and a USD limit.',
    href: '#2-set-scope-and-analysis-budget',
  },
  {
    num: '03',
    title: 'Review and test',
    desc: 'Inspect ranked changes, trace citations, and checks.',
    href: '#3-review-findings-and-test-changes',
  },
];

export function ReportFlow() {
  return (
    <nav className={styles.flow} aria-label="Report workflow">
      {STEPS.map((step) => (
        <a key={step.num} href={step.href} className={styles.flowStep}>
          <span className={styles.flowNum}>{step.num}</span>
          <span className={styles.flowTitle}>{step.title}</span>
          <span className={styles.flowDesc}>{step.desc}</span>
        </a>
      ))}
    </nav>
  );
}

export function ReportScreenshot({src, alt, caption, maxWidth}) {
  const url = useBaseUrl(src);
  return (
    <figure className={styles.figure} style={maxWidth ? {maxWidth} : undefined}>
      <a href={url} className={styles.shotLink} target="_blank" rel="noopener noreferrer">
        <img src={url} alt={alt} loading="lazy" />
      </a>
      {caption && <figcaption className={styles.caption}>{caption}</figcaption>}
    </figure>
  );
}

export function TemplateGrid() {
  return (
    <div className={styles.templates}>
      {TEMPLATES.map((tpl) => (
        <div key={tpl.title} className={styles.templateCard}>
          <div className={styles.templateHeader}>
            <span className={styles.templateTitle}>{tpl.title}</span>
            <span className={styles.templateBadge}>{tpl.target}</span>
          </div>
          <p className={styles.templateBody}>{tpl.summary}</p>
        </div>
      ))}
    </div>
  );
}

export function PromptExample({title, question, criteria}) {
  return (
    <div className={styles.exampleBox}>
      {title && <span className={styles.exampleBadge}>{title}</span>}
      <div className={styles.exampleField}>
        <span className={styles.exampleLabel}>Question</span>
        <p className={styles.exampleText}>{question}</p>
      </div>
      <div className={styles.exampleField}>
        <span className={styles.exampleLabel}>What to look for</span>
        <p className={styles.exampleText}>{criteria}</p>
      </div>
    </div>
  );
}
