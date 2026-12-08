import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import s from './diagrams.module.css';

function Markers({id}) {
  return (
    <defs>
      {[
        ['', '#52658f'],
        ['-a', '#648cf0'],
        ['-ok', '#53c7b8'],
        ['-ind', '#8f98c7'],
        ['-v', '#9e97ff'],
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

/* 1. Autonomous vs. Delegated execution paths — intentionally static & scannable */
export function TwoModesDiagram() {
  const id = 'oai-modes';
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.scroll}>
          <svg
            className={s.svg}
            viewBox="0 0 780 300"
            role="img"
            aria-label="Autonomous and delegated Okta agent identity flows through LiteLLM">
            <Markers id={id} />
            <rect width="780" height="300" fill="#0d111c" />

            {/* Row 1: Autonomous */}
            <text x={22} y={30} className={s.sectionLabel} fill="#9aa8cc">
              AUTONOMOUS · NO HUMAN IN THE LOOP
            </text>

            <text x={72} y={84} className={s.muted} textAnchor="middle">
              No user
            </text>

            <path d="M296 78 L412 78" className={s.wireInd} markerEnd={`url(#${id}-ind)`} />
            <path d="M582 78 L640 78" className={s.wireOk} markerEnd={`url(#${id}-ok)`} />

            <rect x={174} y={48} width={122} height={60} rx={8} className={s.box} />
            <text x={235} y={74} className={s.t} textAnchor="middle">Agent</text>
            <text x={235} y={93} className={s.s} textAnchor="middle">Own Okta app</text>

            <text x={354} y={68} className={s.tagInd} textAnchor="middle">Okta token</text>
            <text x={354} y={96} className={s.monoMuted} textAnchor="middle">sub == cid</text>

            <rect x={418} y={48} width={164} height={60} rx={8} className={s.boxKey} />
            <text x={500} y={74} className={s.tAccent} textAnchor="middle">LiteLLM</text>
            <text x={500} y={93} className={s.s} textAnchor="middle">Checks agent grants</text>

            <text x={611} y={68} className={s.tagOk} textAnchor="middle">allow</text>

            <rect x={646} y={48} width={114} height={60} rx={8} className={s.boxOk} />
            <text x={703} y={74} className={s.tOk} textAnchor="middle">Models</text>
            <text x={703} y={93} className={s.s} textAnchor="middle">&amp; MCP tools</text>

            <text x={500} y={128} className={s.monoMuted} textAnchor="middle">
              spend log -&gt; actor_agent_id
            </text>

            {/* Divider */}
            <line x1={22} y1={148} x2={758} y2={148} stroke="#1d2944" strokeWidth="1" />

            {/* Row 2: Delegated */}
            <text x={22} y={176} className={s.sectionLabel} fill="#86a8ff">
              DELEGATED · ACTING FOR A SIGNED-IN USER
            </text>

            <path d="M112 224 L168 224" className={s.wire} markerEnd={`url(#${id})`} />
            <path d="M296 224 L412 224" className={s.wireA} markerEnd={`url(#${id}-a)`} />
            <path d="M582 224 L640 224" className={s.wireOk} markerEnd={`url(#${id}-ok)`} />

            <rect x={22} y={194} width={90} height={60} rx={8} className={s.box} />
            <text x={67} y={220} className={s.t} textAnchor="middle">User</text>
            <text x={67} y={239} className={s.s} textAnchor="middle">SSO session</text>

            <text x={140} y={214} className={s.muted} textAnchor="middle">prompt</text>

            <rect x={174} y={194} width={122} height={60} rx={8} className={s.box} />
            <text x={235} y={220} className={s.t} textAnchor="middle">Agent</text>
            <text x={235} y={239} className={s.s} textAnchor="middle">Token exchange</text>

            <text x={354} y={214} className={s.tagAccent} textAnchor="middle">Okta token</text>
            <text x={354} y={242} className={s.monoMuted} textAnchor="middle">uid + cid</text>

            <rect x={418} y={194} width={164} height={60} rx={8} className={s.boxKey} />
            <text x={500} y={220} className={s.tAccent} textAnchor="middle">LiteLLM</text>
            <text x={500} y={239} className={s.s} textAnchor="middle">Team + agent grants</text>

            <text x={611} y={214} className={s.tagOk} textAnchor="middle">allow</text>

            <rect x={646} y={194} width={114} height={60} rx={8} className={s.boxOk} />
            <text x={703} y={220} className={s.tOk} textAnchor="middle">Models</text>
            <text x={703} y={239} className={s.s} textAnchor="middle">&amp; MCP tools</text>

            <text x={500} y={276} className={s.monoMuted} textAnchor="middle">
              spend log -&gt; actor_agent_id + verified_human_user_id
            </text>
          </svg>
        </div>
      </div>
      <figcaption className={s.cap}>
        Autonomous agents authenticate as themselves. Delegated agents exchange the user's token for one naming both the user and the agent.
      </figcaption>
    </figure>
  );
}

/* 2. Multi-agent delegation chain — static, crisp audit-chain visual */
export function SubagentChainDiagram() {
  const id = 'oai-chain';
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.scroll}>
          <svg
            className={s.svg}
            viewBox="0 0 780 220"
            role="img"
            aria-label="Subagent delegation chain showing each hop stacking its client_id into agent_actor_chain before reaching LiteLLM">
            <Markers id={id} />
            <rect width="780" height="220" fill="#0d111c" />

            {/* Hop wires */}
            <path d="M158 64 L224 64" className={s.wire} markerEnd={`url(#${id})`} />
            <path d="M364 64 L430 64" className={s.wireA} markerEnd={`url(#${id}-a)`} />
            <path d="M578 64 L624 64" className={s.wireOk} markerEnd={`url(#${id}-ok)`} />

            {/* Hop 1: Chat app */}
            <rect x={20} y={32} width={138} height={64} rx={8} className={s.box} />
            <text x={89} y={59} className={s.t} textAnchor="middle">Chat app</text>
            <text x={89} y={79} className={s.monoMuted} textAnchor="middle">0oa1chatapp</text>

            <text x={191} y={52} className={s.muted} textAnchor="middle">exchange</text>

            {/* Hop 2: Assistant */}
            <rect x={230} y={32} width={134} height={64} rx={8} className={s.box} />
            <text x={297} y={59} className={s.t} textAnchor="middle">Assistant</text>
            <text x={297} y={79} className={s.monoMuted} textAnchor="middle">0oa1assistant</text>

            <text x={397} y={52} className={s.tagAccent} textAnchor="middle">exchange</text>

            {/* Hop 3: Subagent */}
            <rect x={436} y={32} width={142} height={64} rx={8} className={s.boxKey} />
            <text x={507} y={59} className={s.tAccent} textAnchor="middle">Subagent</text>
            <text x={507} y={79} className={s.monoAccent} textAnchor="middle">0oa1research</text>

            <text x={601} y={52} className={s.tagOk} textAnchor="middle">call</text>

            {/* Hop 4: LiteLLM */}
            <rect x={630} y={32} width={130} height={64} rx={8} className={s.boxOk} />
            <text x={695} y={59} className={s.tOk} textAnchor="middle">LiteLLM</text>
            <text x={695} y={79} className={s.s} textAnchor="middle">Checks subagent</text>

            {/* Audit record strip */}
            <rect x={20} y={124} width={740} height={74} rx={8} fill="#111829" stroke="#223254" />
            <text x={36} y={147} className={s.sectionLabel} fill="#86a8ff">
              AGENT_ACTOR_CHAIN (NEWEST CALLER PREPENDED AT EACH EXCHANGE)
            </text>

            <g transform="translate(36, 158)">
              <text x={0} y={19} className={s.monoMuted}>[</text>

              <rect x={14} y={2} width={136} height={26} rx={6} fill="#16284f" stroke="#5b8cff" />
              <text x={82} y={19} className={s.monoAccent} textAnchor="middle">&quot;0oa1research&quot;</text>
              <text x={156} y={19} className={s.monoMuted}>,</text>

              <rect x={168} y={2} width={142} height={26} rx={6} fill="#14203b" stroke="#3c5896" />
              <text x={239} y={19} className={s.monoLight} textAnchor="middle">&quot;0oa1assistant&quot;</text>
              <text x={316} y={19} className={s.monoMuted}>,</text>

              <rect x={328} y={2} width={128} height={26} rx={6} fill="#141d33" stroke="#2f4370" />
              <text x={392} y={19} className={s.monoLight} textAnchor="middle">&quot;0oa1chatapp&quot;</text>

              <text x={464} y={19} className={s.monoMuted}>]</text>

              <rect x={512} y={2} width={196} height={26} rx={13} fill="#10292d" stroke="#36a89a" />
              <text x={610} y={19} className={s.tagOk} textAnchor="middle">logged on research-subagent</text>
            </g>
          </svg>
        </div>
      </div>
      <figcaption className={s.cap}>
        Each hop exchanges the parent token with Okta and stacks its own client ID on top. LiteLLM checks the outermost subagent's permissions and logs the full chain.
      </figcaption>
    </figure>
  );
}

/* 3. MCP credential boundary — static token termination & credential swap */
export function McpIsolationDiagram() {
  const id = 'oai-mcp';
  return (
    <figure className={s.fig}>
      <div className={s.card}>
        <div className={s.scroll}>
          <svg
            className={s.svg}
            viewBox="0 0 780 250"
            role="img"
            aria-label="Agent Okta token terminates at LiteLLM; LiteLLM acquires separate Linear OAuth and ID-JAG credentials for downstream MCP servers">
            <Markers id={id} />
            <rect width="780" height="250" fill="#0d111c" />

            {/* Static rails */}
            <path d="M168 124 L280 124" className={s.wireA} markerEnd={`url(#${id}-a)`} />
            <path d="M478 100 C526 100, 526 68, 574 68" className={s.wireOk} markerEnd={`url(#${id}-ok)`} />
            <path d="M478 148 C526 148, 526 180, 574 180" className={s.wireV} markerEnd={`url(#${id}-v)`} />

            {/* Agent box */}
            <rect x={22} y={90} width={146} height={68} rx={8} className={s.box} />
            <text x={95} y={119} className={s.t} textAnchor="middle">Agent</text>
            <text x={95} y={139} className={s.s} textAnchor="middle">Holds Okta token</text>

            {/* LiteLLM box */}
            <rect x={286} y={76} width={192} height={96} rx={10} className={s.boxKey} />
            <text x={382} y={110} className={s.tAccent} textAnchor="middle">LiteLLM</text>
            <text x={382} y={131} className={s.s} textAnchor="middle">Verifies agent &amp;</text>
            <text x={382} y={149} className={s.s} textAnchor="middle">swaps credential</text>

            {/* Vertical token boundary wall */}
            <line x1={382} y1={28} x2={382} y2={76} stroke="#4f7be0" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.65" />
            <line x1={382} y1={172} x2={382} y2={224} stroke="#4f7be0" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.65" />
            <text x={382} y={20} className={s.sectionLabel} fill="#8aabff" textAnchor="middle">
              OKTA TOKEN TERMINATES HERE
            </text>

            {/* Destination boxes */}
            <rect x={580} y={36} width={178} height={64} rx={8} className={s.boxOk} />
            <text x={669} y={64} className={s.tOk} textAnchor="middle">Linear MCP</text>
            <text x={669} y={83} className={s.s} textAnchor="middle">Per-user OAuth</text>

            <rect x={580} y={148} width={178} height={64} rx={8} className={s.boxV} />
            <text x={669} y={176} className={s.tV} textAnchor="middle">Spend Service</text>
            <text x={669} y={195} className={s.s} textAnchor="middle">Okta Cross App Access</text>

            {/* Crisp static credential badges */}
            <rect x={180} y={96} width={88} height={22} rx={11} fill="#182b57" stroke="#6b96ff" />
            <text x={224} y={111} className={s.monoAccent} textAnchor="middle">Okta JWT</text>
            <text x={224} y={146} className={s.muted} textAnchor="middle">stops at LiteLLM</text>

            <rect x={486} y={40} width={86} height={22} rx={11} fill="#102d2f" stroke="#4fd1be" />
            <text x={529} y={55} className={s.tagOk} textAnchor="middle">Linear token</text>

            <rect x={486} y={188} width={86} height={22} rx={11} fill="#1e1c3d" stroke="#9e97ff" />
            <text x={529} y={203} className={s.tagV} textAnchor="middle">ID-JAG token</text>
          </svg>
        </div>
      </div>
      <figcaption className={s.cap}>
        The agent's Okta token stops at LiteLLM. Downstream MCP servers only receive the credential configured for that server.
      </figcaption>
    </figure>
  );
}

/* 4. Recorded walkthrough */
export function DemoVideo() {
  const videoSrc = useBaseUrl('/img/blog/okta-agent-identity/demo.mp4');
  const posterSrc = useBaseUrl('/img/blog/okta-agent-identity/demo-poster.jpg');
  return (
    <figure className={s.fig}>
      <div className={s.videoCard}>
        <video
          controls
          playsInline
          preload="metadata"
          poster={posterSrc}
          className={s.video}>
          <source src={videoSrc} type="video/mp4" />
        </video>
      </div>
      <figcaption className={s.cap}>
        Live run against an Okta org: assistant delegates to research-subagent, calling Spend Service (ID-JAG) and Linear MCP (per-user OAuth).
      </figcaption>
    </figure>
  );
}
