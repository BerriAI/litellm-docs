import React, {useEffect, useRef, useState} from 'react';
import styles from './agent-identity-hero.module.css';

// Ambient background depth swarm on the left (conveys massive scale)
const SWARM_DEPTH = [
  {id: 'sd-0', x: 52, y: 76, s: 0.6, o: 0.2},
  {id: 'sd-1', x: 132, y: 58, s: 0.56, o: 0.16},
  {id: 'sd-2', x: 226, y: 74, s: 0.62, o: 0.2},
  {id: 'sd-3', x: 324, y: 68, s: 0.58, o: 0.18},
  {id: 'sd-4', x: 74, y: 368, s: 0.6, o: 0.18},
  {id: 'sd-5', x: 176, y: 386, s: 0.56, o: 0.16},
  {id: 'sd-6', x: 282, y: 374, s: 0.62, o: 0.2},
  {id: 'sd-7', x: 366, y: 356, s: 0.58, o: 0.18},
  {id: 'sd-8', x: 112, y: 146, s: 0.72, o: 0.26},
  {id: 'sd-9', x: 248, y: 312, s: 0.72, o: 0.26},
];

// 6 inbound lanes carrying anonymous agent hexagons from the left swarm into the gateway (x = 418)
const INBOUND_LANES = [
  {id: 'in-0', yStart: 108, yEnd: 150, dur: 5.4, begin: -0.6},
  {id: 'in-1', yStart: 156, yEnd: 182, dur: 4.8, begin: -2.4},
  {id: 'in-2', yStart: 204, yEnd: 214, dur: 5.1, begin: -1.3},
  {id: 'in-3', yStart: 256, yEnd: 246, dur: 4.6, begin: -3.5},
  {id: 'in-4', yStart: 304, yEnd: 278, dur: 5.3, begin: -0.9},
  {id: 'in-5', yStart: 352, yEnd: 310, dur: 4.9, begin: -2.9},
].map((lane) => ({
  ...lane,
  d: `M -24 ${lane.yStart} C 145 ${lane.yStart}, 275 ${lane.yEnd}, 418 ${lane.yEnd}`,
}));

// Four right-hand destination nodes where verified agents route
const DESTINATIONS = [
  {
    id: 'llms',
    title: 'LLM Providers',
    sub: 'Claude · GPT-5 · Gemini',
    color: '#38bdf8',
    x: 842,
    y: 68,
    portY: 100,
    gateY: 148,
    icon: 'models',
  },
  {
    id: 'mcp',
    title: 'MCP Tools',
    sub: 'Linear · GitHub · Slack',
    color: '#c084fc',
    x: 842,
    y: 158,
    portY: 190,
    gateY: 202,
    icon: 'mcp',
  },
  {
    id: 'apis',
    title: 'Internal APIs',
    sub: 'Spend · Billing · CRM',
    color: '#fbbf24',
    x: 842,
    y: 248,
    portY: 280,
    gateY: 256,
    icon: 'api',
  },
  {
    id: 'audit',
    title: 'Audit & Spend Log',
    sub: 'agent_id · user · act',
    color: '#34d399',
    x: 842,
    y: 338,
    portY: 370,
    gateY: 312,
    icon: 'audit',
  },
].map((dest) => ({
  ...dest,
  d: `M 514 ${dest.gateY} C 646 ${dest.gateY}, 710 ${dest.portY}, 842 ${dest.portY}`,
  runnerPath: `M 466 ${dest.gateY} L 514 ${dest.gateY} C 646 ${dest.gateY}, 710 ${dest.portY}, 842 ${dest.portY} L 910 ${dest.portY}`,
}));

// Verified agent badges traveling smoothly from the gateway to their authorized destination
const VERIFIED_RUNNERS = [
  {id: 'vr-0', destIdx: 0, label: 'code-agent', color: '#38bdf8', dur: 5.6, begin: -1.2},
  {id: 'vr-1', destIdx: 0, label: 'research-agent', color: '#38bdf8', dur: 5.6, begin: -4.0},
  {id: 'vr-2', destIdx: 1, label: 'assistant-agent', color: '#c084fc', dur: 5.2, begin: -2.1},
  {id: 'vr-3', destIdx: 1, label: 'deploy-agent', color: '#c084fc', dur: 5.2, begin: -4.7},
  {id: 'vr-4', destIdx: 2, label: 'spend-agent', color: '#fbbf24', dur: 5.8, begin: -0.8},
  {id: 'vr-5', destIdx: 2, label: 'incident-agent', color: '#fbbf24', dur: 5.8, begin: -3.7},
  {id: 'vr-6', destIdx: 3, label: 'audit record', color: '#34d399', dur: 4.8, begin: -1.6},
  {id: 'vr-7', destIdx: 3, label: 'spend log', color: '#34d399', dur: 4.8, begin: -4.0},
];

function AnonymousAgentNode({scale = 1, opacity = 1}) {
  return (
    <g transform={`scale(${scale})`} opacity={opacity}>
      <polygon
        points="0,-14 12,-7 12,7 0,14 -12,7 -12,-7"
        fill="#0f172a"
        stroke="#7b8fb2"
        strokeWidth="1.2"
        strokeDasharray="3 2"
      />
      <rect x="-6.5" y="-3.2" width="13" height="6.4" rx="3.2" fill="#1e293b" stroke="#64748b" strokeWidth="0.85" />
      <circle cx="-2.8" cy="0" r="1.2" fill="#94a3b8" />
      <circle cx="2.8" cy="0" r="1.2" fill="#94a3b8" />
    </g>
  );
}

function VerifiedAgentPill({label, color}) {
  return (
    <g>
      <rect
        x="-63"
        y="-13"
        width="126"
        height="26"
        rx="13"
        fill="#0a1328"
        fillOpacity="0.96"
        stroke={color}
        strokeWidth="1.2"
      />
      <circle cx="-49" cy="0" r="6.5" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="1" />
      <path
        d="M -51.8 0.2 L -49.8 2.2 L -46.2 -1.8"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text x="-38" y="3.5" className={styles.runnerLabel} fill="#eef4ff">
        {label}
      </text>
    </g>
  );
}

function DestinationIcon({type, color}) {
  switch (type) {
    case 'models':
      return (
        <path
          d="M 0,-7 L 2,-2 L 7,0 L 2,2 L 0,7 L -2,2 L -7,0 L -2,-2 Z"
          fill={color}
          opacity="0.95"
        />
      );
    case 'mcp':
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-6" y="-5" width="5" height="10" rx="1.5" />
          <rect x="1" y="-5" width="5" height="10" rx="1.5" />
          <line x1="-1" y1="0" x2="1" y2="0" />
        </g>
      );
    case 'api':
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round">
          <ellipse cx="0" cy="-4.5" rx="6" ry="2.2" />
          <path d="M -6,-4.5 L -6,4.5 C -6,5.8 -3.3,6.8 0,6.8 C 3.3,6.8 6,5.8 6,4.5 L 6,-4.5" />
          <path d="M -6,0 C -6,1.3 -3.3,2.3 0,2.3 C 3.3,2.3 6,1.3 6,0" />
        </g>
      );
    case 'audit':
    default:
      return (
        <g fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 0,-6.8 L 5.8,-4.2 L 5.8,0.8 C 5.8,4 3.1,6 0,7.2 C -3.1,6 -5.8,4 -5.8,0.8 L -5.8,-4.2 Z" />
          <path d="M -2.6 0.4 L -0.6 2.4 L 3 -1.6" />
        </g>
      );
  }
}

export default function AgentIdentityHero() {
  const svgRef = useRef(null);
  const figureRef = useRef(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setPaused(preference.matches);
    updatePreference();
    preference.addEventListener('change', updatePreference);
    return () => preference.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    const figure = figureRef.current;
    if (!svg || !figure || typeof svg.pauseAnimations !== 'function') return undefined;
    let visible = true;

    const sync = () => {
      if (paused || document.hidden || !visible) svg.pauseAnimations();
      else svg.unpauseAnimations();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(figure);
    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      svg.pauseAnimations();
    };
  }, [paused]);

  return (
    <figure ref={figureRef} className={`${styles.hero} ${paused ? styles.paused : ''}`}>
      <svg
        ref={svgRef}
        className={styles.stage}
        viewBox="0 0 1100 460"
        role="img"
        aria-label="Unidentified agents enter the Okta and LiteLLM Identity Gateway and emerge as verified agent identities routing to LLM Providers, MCP Tools, Internal APIs, and the Audit and Spend Log.">
        <defs>
          <radialGradient id="swarm-bg" cx="44%" cy="50%" r="62%">
            <stop offset="0%" stopColor="#101c3a" stopOpacity="1" />
            <stop offset="52%" stopColor="#080e1f" stopOpacity="1" />
            <stop offset="100%" stopColor="#050811" stopOpacity="1" />
          </radialGradient>

          <pattern id="arch-grid" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.85" fill="#6d89c4" opacity="0.14" />
          </pattern>

          <radialGradient id="gate-aura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4f7ef7" stopOpacity="0.3" />
            <stop offset="55%" stopColor="#2563eb" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#050811" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="gate-glass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#142349" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#0b142b" stopOpacity="0.97" />
            <stop offset="100%" stopColor="#10203d" stopOpacity="0.95" />
          </linearGradient>

          <linearGradient id="gate-stroke" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#7ea8ff" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.88" />
          </linearGradient>

          <linearGradient id="scan-sweep" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="in-lane-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#64748b" stopOpacity="0.06" />
            <stop offset="65%" stopColor="#94a3b8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.52" />
          </linearGradient>

          <clipPath id="gate-clip">
            <rect x="418" y="88" width="96" height="284" rx="16" />
          </clipPath>

          <clipPath id="left-clip">
            <rect x="0" y="0" width="420" height="460" />
          </clipPath>

          <clipPath id="right-clip">
            <rect x="512" y="0" width="332" height="460" />
          </clipPath>
        </defs>

        {/* Precision dark canvas + subtle engineering dot grid */}
        <rect width="1100" height="460" fill="url(#swarm-bg)" />
        <rect width="1100" height="460" fill="url(#arch-grid)" />

        {/* Soft ambient aura behind the gateway */}
        <ellipse cx="466" cy="230" rx="185" ry="200" fill="url(#gate-aura)" className={styles.bloomPulse} />

        {/* Ambient depth swarm on the left */}
        <g aria-hidden="true">
          {SWARM_DEPTH.map((d) => (
            <g key={d.id} transform={`translate(${d.x}, ${d.y})`}>
              <AnonymousAgentNode scale={d.s} opacity={d.o} />
            </g>
          ))}
        </g>

        {/* Inbound lane tracks converging into the gateway */}
        <g aria-hidden="true">
          {INBOUND_LANES.map((lane) => (
            <path key={lane.id} d={lane.d} fill="none" stroke="url(#in-lane-grad)" strokeWidth="1.2" />
          ))}
        </g>

        {/* Animated upright anonymous agent hexagons moving into the gateway */}
        <g aria-hidden="true" clipPath="url(#left-clip)">
          {INBOUND_LANES.map((lane) => (
            <React.Fragment key={`mov-${lane.id}`}>
              <g>
                <AnonymousAgentNode scale={0.96} opacity={0.9} />
                <animateMotion
                  path={lane.d}
                  dur={`${lane.dur}s`}
                  begin={`${lane.begin}s`}
                  repeatCount="indefinite"
                />
              </g>
              <g>
                <AnonymousAgentNode scale={0.86} opacity={0.68} />
                <animateMotion
                  path={lane.d}
                  dur={`${lane.dur}s`}
                  begin={`${lane.begin - lane.dur / 2}s`}
                  repeatCount="indefinite"
                />
              </g>
            </React.Fragment>
          ))}
        </g>

        {/* Outbound routing tracks from the gateway to each destination */}
        <g aria-hidden="true">
          {DESTINATIONS.map((dest) => (
            <g key={`track-${dest.id}`}>
              <path d={dest.d} fill="none" stroke={dest.color} strokeWidth="5" opacity="0.09" />
              <path d={dest.d} fill="none" stroke={dest.color} strokeWidth="1.35" opacity="0.46" />
              <circle cx="514" cy={dest.gateY} r="3.4" fill={dest.color} opacity="0.92" />
              <circle cx="842" cy={dest.portY} r="3.4" fill={dest.color} opacity="0.92" />
            </g>
          ))}
        </g>

        {/* Animated verified agent identity pills routing from the gateway to their destinations */}
        <g aria-hidden="true" clipPath="url(#right-clip)">
          {VERIFIED_RUNNERS.map((runner) => {
            const dest = DESTINATIONS[runner.destIdx];
            return (
              <g key={runner.id}>
                <VerifiedAgentPill label={runner.label} color={runner.color} />
                <animateMotion
                  path={dest.runnerPath}
                  dur={`${runner.dur}s`}
                  begin={`${runner.begin}s`}
                  repeatCount="indefinite"
                />
              </g>
            );
          })}
        </g>

        {/* Center: Sleek Okta × LiteLLM Identity Gateway */}
        <g>
          <line x1="466" y1="68" x2="466" y2="392" stroke="#5d8aff" strokeWidth="1" opacity="0.2" />

          <rect
            x="418"
            y="88"
            width="96"
            height="284"
            rx="16"
            fill="url(#gate-glass)"
            stroke="url(#gate-stroke)"
            strokeWidth="1.4"
          />

          <g clipPath="url(#gate-clip)" aria-hidden="true">
            <rect
              x="418"
              y="88"
              width="96"
              height="68"
              fill="url(#scan-sweep)"
              className={styles.scanBeam}
            />
          </g>

          {/* Official LiteLLM monogram */}
          <g transform="translate(442, 146) scale(0.128)">
            <path fill="#f1f5ff" d="M296.11,254.16c7.79-1.07,7.43-12.43.39-13.28-6.58-.79-14.5.86-21.17-.23l-50.86.37c-7.25,2.25-6.45,12.27,1.1,13.28l70.54-.14Z" />
            <path fill="#f1f5ff" d="M309.42,196.83c-35.23-15.22-72.84-26.08-109.96-35.87-33.05-8.71-69.92-16.92-103.8-21.32-31.89-4.14-63.43-3.41-95.51-3.23v6.54c36.23-.59,71.45.42,107.34,5.91,48.38,7.41,99.06,19.56,145.78,33.98,27.15,8.38,53.59,18.79,79.2,31.01l.1,67.98c12.46-2,31.2-8.81,39.28-20.3l-.04-24.63c-10.86-17.17-45.21-32.66-62.4-40.09Z" />
            <path fill="#f1f5ff" d="M14.79,115.72c-.07.12-.14.23-.21.35,23.36.36,46.79,1.59,69.97,4.75,36.98,5.04,75.62,13.61,111.4,24.06,17.99,5.25,35.13,13.22,54.25,12.22,4.13-.22,8.25-1.11,12.36-1.52l-.56-.73c-22.47-16.17-52.91-34.43-91.33-48.5C101.55,81.06,39.38,81.29.08,85.13l.05,31.74c3.47-.28,6.94-.56,10.39-.99,1.4-.02,2.84-.06,4.28-.16Z" />
            <path fill="#f1f5ff" d="M333.75-.37L37.67.08C16.84.11-.03,17.02,0,37.85l.06,39.13c27.48-4.04,66.25-6.26,112.14,2.78,1.52.3,6.38,1.29,12.73,2.77,54.99,12.83,104.51,41.22,151.11,71.93,22.76,14.99,46.61,30.85,68.19,47.42,8.92,6.85,19.82,15.04,27.57,24.61l-.29-189.2c-.03-20.83-16.94-37.69-37.77-37.66Z" />
            <path fill="#f1f5ff" d="M92.09,245.59h6.39s0,.03,0,.03l57.07-.09-48.14-66.6c-.53-.87-3.85-2.78-4.61-2.78h-4.75s0,.18,0,.18h-6.06s0-.09,0-.09l-91.76.14.11,69.62,91.76-.14v-.28Z" />
            <path fill="#f1f5ff" d="M.4,298.26l.05,35.68c.03,20.83,16.94,37.69,37.77,37.66l296.08-.45c20.83-.03,37.69-16.94,37.66-37.77l-.09-59.31c-17.35,19.08-52.22,22.16-75.65,23.75l-295.82.45Z" />
            <path fill="#f1f5ff" d="M159.06,253.3c-20.19.1-40.38.04-60.58.04v.26s-42.72.07-42.72.07c-.83.12-1.69.18-2.17,0l-53.25.08v9.76s166.32-.25,166.32-.25c-1.47-1.7-5.76-9.61-7.6-9.96Z" />
          </g>

          <line x1="442" y1="220" x2="490" y2="220" stroke="#4766a3" strokeWidth="1" opacity="0.55" />

          {/* Crisp Okta identity ring + wordmark */}
          <circle cx="466" cy="256" r="14" fill="none" stroke="#60a5fa" strokeWidth="5.2" />
          <text x="466" y="294" className={styles.oktaWord} textAnchor="middle">
            okta
          </text>

          {/* Zero-config governance status pill */}
          <rect x="434" y="330" width="64" height="20" rx="10" fill="#0d282c" stroke="#34d399" strokeWidth="0.9" opacity="0.95" />
          <circle cx="446" cy="340" r="2.6" fill="#34d399" />
          <text x="472" y="343.5" className={styles.gateStatus} textAnchor="middle">
            AUTO
          </text>
        </g>

        {/* Right: Four crisp destination cards */}
        <g>
          {DESTINATIONS.map((dest) => (
            <g key={dest.id} transform={`translate(${dest.x}, ${dest.y})`}>
              <rect
                x="0"
                y="0"
                width="218"
                height="64"
                rx="12"
                fill="#0b1328"
                fillOpacity="0.94"
                stroke={dest.color}
                strokeWidth="1.2"
                strokeOpacity="0.62"
              />
              <rect
                x="12"
                y="14"
                width="36"
                height="36"
                rx="9"
                fill={dest.color}
                fillOpacity="0.14"
                stroke={dest.color}
                strokeWidth="0.9"
                strokeOpacity="0.45"
              />
              <g transform="translate(30, 32)">
                <DestinationIcon type={dest.icon} color={dest.color} />
              </g>
              <text x="60" y="28" className={styles.destTitle}>
                {dest.title}
              </text>
              <text x="60" y="45" className={styles.destSub} fill={dest.color}>
                {dest.sub}
              </text>
            </g>
          ))}
        </g>

        {/* Clean header & footer typography */}
        <text x="466" y="56" className={styles.prismTitle} textAnchor="middle">
          OKTA  ×  LITELLM
        </text>
        <text x="466" y="406" className={styles.prismSub} textAnchor="middle">
          IDENTITY GATEWAY
        </text>

        <text x="40" y="432" className={styles.cornerMeta} textAnchor="start">
          UNIDENTIFIED AGENT SWARM
        </text>
        <text x="1060" y="432" className={styles.cornerMeta} textAnchor="end">
          VERIFIED · ROUTED · AUDITED
        </text>
      </svg>

      <button
        type="button"
        className={styles.control}
        aria-pressed={paused}
        onClick={() => setPaused((p) => !p)}>
        {paused ? 'Play' : 'Pause'}
      </button>
    </figure>
  );
}
