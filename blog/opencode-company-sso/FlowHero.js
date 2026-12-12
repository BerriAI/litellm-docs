import React from 'react';
import styles from './flow-hero.module.css';

/* Hero diagram. OpenCode and LiteLLM are the two main blocks on one request line.
   Okta sits above the line: OpenCode signs in once, and LiteLLM checks the token
   signature with Okta's public keys. Okta is not in the request path. */

const Y = 270; // main request line
const OC = {x: 40, y: 170, w: 260, h: 200};
const GW = {x: 520, y: 150, w: 300, h: 240};
const OKTA = {x: 330, y: 24, w: 170, h: 60};
const PROVIDERS = ['Anthropic', 'OpenAI', 'Bedrock', '+ 100 more'];
const PX = 900;
const PW = 190;
const providerY = (i) => 150 + i * 48;
const providerPath = (i) => `M ${GW.x + GW.w} ${Y} C 860 ${Y}, 860 ${providerY(i) + 20}, ${PX} ${providerY(i) + 20}`;
const requestPath = `M ${OC.x + OC.w} ${Y} L ${GW.x - 6} ${Y}`;
const signInPath = `M 170 ${OC.y} C 170 96, 236 54, ${OKTA.x} 54`;
const jwksPath = `M 600 ${GW.y} C 600 92, 560 54, ${OKTA.x + OKTA.w} 54`;

const ROWS = ['✓ token verified · alice@acme.com', 'group platform → team → models', 'spend · per user, per team'];

function Dot({path, dur, begin, className}) {
  return (
    <circle r="4" className={className || styles.dot}>
      <animateMotion dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" path={path} />
    </circle>
  );
}

export default function FlowHero() {
  return (
    <figure className={styles.card} aria-label="OpenCode signs in once with Okta, then sends each request to LiteLLM Enterprise with the Okta token. LiteLLM checks the token, picks the team's models, tracks spend, and routes to model providers.">
      <svg className={styles.svg} viewBox="0 0 1120 410" role="img" aria-hidden="true">
        <defs>
          <marker id="oc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 z" className={styles.arrowHead} />
          </marker>
        </defs>

        {/* Okta, above the request line */}
        <path d={signInPath} className={styles.dashed} />
        <path d={jwksPath} className={styles.dotted} />
        <text x="40" y="130" className={styles.label}>① sign in once</text>
        <text x="614" y="104" className={styles.labelMuted}>checks signature (JWKS)</text>
        <g transform={`translate(${OKTA.x} ${OKTA.y})`}>
          <rect width={OKTA.w} height={OKTA.h} rx="8" className={styles.okta} />
          <text x={OKTA.w / 2} y="27" textAnchor="middle" className={styles.oktaTitle}>Okta</text>
          <text x={OKTA.w / 2} y="46" textAnchor="middle" className={styles.labelMuted}>company SSO</text>
        </g>

        {/* Request line and providers */}
        <path d={requestPath} className={styles.request} markerEnd="url(#oc-arrow)" />
        <text x={(OC.x + OC.w + GW.x) / 2} y={Y - 14} textAnchor="middle" className={styles.label}>② Bearer &lt;Okta token&gt;</text>
        <text x={(OC.x + OC.w + GW.x) / 2} y={Y + 26} textAnchor="middle" className={styles.labelMuted}>← team models</text>
        {PROVIDERS.map((p, i) => <path key={p} d={providerPath(i)} className={styles.request} />)}

        <Dot path={requestPath} dur={1.6} begin={0} />
        <Dot path={requestPath} dur={1.6} begin={-0.8} />
        {PROVIDERS.map((p, i) => <Dot key={p} path={providerPath(i)} dur={1.8} begin={-i * 0.45} />)}

        {/* OpenCode */}
        <g transform={`translate(${OC.x} ${OC.y})`}>
          <rect width={OC.w} height={OC.h} rx="12" className={styles.opencode} />
          <line x1="0" y1="34" x2={OC.w} y2="34" className={styles.divider} />
          <circle cx="18" cy="17" r="4" className={styles.dim} />
          <circle cx="31" cy="17" r="4" className={styles.dim} />
          <circle cx="44" cy="17" r="4" className={styles.dim} />
          <text x="58" y="21" className={styles.labelMuted}>terminal</text>
          <text x="22" y="92" className={styles.wordmark}>opencode</text>
          <text x="22" y="120" className={styles.labelMuted}>alice@acme.com</text>
          <g transform="translate(22 148)">
            <rect width="216" height="28" rx="6" className={styles.chip} />
            <text x="12" y="19" className={styles.label}>opencode.json · set by IT</text>
          </g>
        </g>

        {/* LiteLLM */}
        <g transform={`translate(${GW.x} ${GW.y})`}>
          <rect width={GW.w} height={GW.h} rx="14" className={styles.gateway} />
          <text x="20" y="42" className={styles.gwTitle}>LiteLLM Enterprise</text>
          <text x="20" y="64" className={styles.gwSub}>AI gateway</text>
          {ROWS.map((r, i) => (
            <g key={r} transform={`translate(20 ${80 + i * 50})`}>
              <rect width={GW.w - 40} height="40" rx="7" className={styles.gwRow} />
              <text x="12" y="25" className={styles.gwMono}>{r}</text>
            </g>
          ))}
        </g>

        {/* Right side */}
        <text x={PX} y="138" className={styles.header}>MODEL PROVIDERS</text>
        {PROVIDERS.map((p, i) => (
          <g key={p} transform={`translate(${PX} ${providerY(i)})`}>
            <rect width={PW} height="40" rx="8" className={styles.node} />
            <text x="14" y="25" className={i === 3 ? styles.textMuted : styles.text}>{p}</text>
          </g>
        ))}
      </svg>

      <ol className={styles.compact} aria-hidden="true">
        <li><i>1</i><div><b>Okta</b><span>Sign in once in the browser.</span></div></li>
        <li className={styles.compactOc}><i>2</i><div><b className={styles.compactMark}>opencode</b><span>Sends the token with each request.</span></div></li>
        <li className={styles.compactGw}><i>3</i><div><b>LiteLLM Enterprise</b><span>Checks the token, maps the group to a team, tracks spend.</span></div></li>
        <li><i>4</i><div><b>Anthropic · OpenAI · Bedrock</b><span>And 100+ more model providers.</span></div></li>
      </ol>
    </figure>
  );
}
