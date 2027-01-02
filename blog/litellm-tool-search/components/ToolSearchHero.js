import React from 'react';
import Link from '@docusaurus/Link';
import styles from './hero.module.css';

const COLUMNS = 25;
const ROWS = 10;
// Catalog positions of the five tools keyword search loads for "github create issue".
const LOADED = new Set([2, 3, 4, 5, 9]);

const STATS = [
  {value: '95%', label: 'fewer input tokens'},
  {value: '93%', label: 'lower cost per task'},
  {value: '49/50', label: 'right tool, same as loading all 250'},
  {value: '0', label: 'lines of proxy config'},
];

function ToolField() {
  return (
    <svg
      className={styles.field}
      viewBox="0 0 1160 300"
      role="img"
      aria-label="250 tools on the left, one litellm_tool_search call in the middle, five loaded tools on the right"
    >
      <g>
        {Array.from({length: COLUMNS * ROWS}, (_, i) => {
          const x = (i % COLUMNS) * 17;
          const y = Math.floor(i / COLUMNS) * 27 + 14;
          const lit = LOADED.has(i);
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width="11"
              height="17"
              rx="1.5"
              className={lit ? styles.toolLit : styles.tool}
              style={{animationDelay: `${(i % 13) * 0.11}s`}}
            />
          );
        })}
      </g>
      <text x="0" y="296" className={styles.fieldLabel}>
        250 TOOLS, NOT IN THE PROMPT
      </text>

      <path d="M440 150 H520" className={styles.wire} />
      <g transform="translate(520 118)">
        <rect width="250" height="64" rx="32" className={styles.pill} />
        <text x="125" y="39" textAnchor="middle" className={styles.pillText}>
          litellm_tool_search
        </text>
      </g>
      <text x="645" y="216" textAnchor="middle" className={styles.fieldLabel}>
        query: &quot;github create issue&quot;
      </text>
      <path d="M770 150 H850" className={styles.wire} />

      <g transform="translate(850 32)">
        {[
          'github__create_issue',
          'github__add_issue_comment',
          'github__create_or_update_file',
          'github__create_pull_request',
          'github__list_issues',
        ].map(
          (name, i) => (
            <g key={name} transform={`translate(0 ${i * 48})`}>
              <rect width="310" height="38" rx="3" className={i === 0 ? styles.loadedFirst : styles.loaded} />
              <text x="16" y="24" className={i === 0 ? styles.loadedTextFirst : styles.loadedText}>
                {name}
              </text>
            </g>
          ),
        )}
      </g>
      <text x="850" y="296" className={styles.fieldLabel}>
        5 LOADED WITH FULL SCHEMAS
      </text>
    </svg>
  );
}

export default function ToolSearchHero({title}) {
  return (
    <header className={styles.root} data-full-width>
      <div className={styles.inner}>
        <div className={styles.top}>
          <Link to="/blog" aria-label="Back to the LiteLLM blog">
            <img src="/img/brand/litellm-logo-white.png" width="136" alt="LiteLLM" />
          </Link>
          <span>PREVIEW / DECEMBER 2026</span>
        </div>
        <div className={styles.titleRow}>
          <h1>
            <span className={styles.srOnly}>{title}</span>
            <span aria-hidden="true">Tool Search</span>
          </h1>
          <p>
            250 tools.
            <br /> One search.
          </p>
        </div>
        <p className={styles.intro}>
          Add one entry to <code>tools</code> on any chat completion. The AI Gateway keeps your
          functions and your MCP tools out of the prompt until the model searches for them, on any
          model, with no proxy config.
        </p>
        <code className={styles.snippet}>
          tools=[{'{'}&quot;type&quot;: &quot;litellm_tool_search&quot;{'}'}, *my_250_tools]
        </code>
        <dl className={styles.stats}>
          {STATS.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.value}</dt>
              <dd>{stat.label}</dd>
            </div>
          ))}
        </dl>
        <ToolField />
        <div className={styles.footer}>
          <a href="#the-problem-with-a-big-tool-list">
            Read the benchmark <span aria-hidden="true">↓</span>
          </a>
          <Link to="/docs/completion/tool_search">
            Use it <span aria-hidden="true">↗</span>
          </Link>
          <span>CLAUDE SONNET 4.6 · 250 TOOLS · 50 TASKS</span>
        </div>
      </div>
    </header>
  );
}
