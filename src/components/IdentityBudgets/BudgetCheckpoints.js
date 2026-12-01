import React, {useId, useState} from 'react';
import styles from './styles.module.css';

// One row of budget checkpoints. Each scenario says which checkpoints a request
// passes through. States: on (always checks), off (does not apply), optin
// (checks only with apply_user_budget_to_team_keys), ifset (checks when that
// scope exists and has a cap).
const GATES = [
  {key: 'key', title: 'Key'},
  {key: 'member', title: 'Member'},
  {key: 'team', title: 'Team'},
  {key: 'org', title: 'Org'},
  {key: 'personal', title: 'Personal'},
  {key: 'proxy', title: 'Proxy-wide'},
];

const SCENARIOS = [
  {
    key: 'personal',
    title: 'Personal key',
    gates: {key: 'on', member: 'off', team: 'off', org: 'ifset', personal: 'on', proxy: 'ifset'},
    lines: [
      'An internal user sends the request with a personal key. The key is not in a team.',
      'LiteLLM checks the key cap and the personal cap of the user.',
      'If the key has an organization, LiteLLM also checks the organization cap.',
    ],
    blockAt: 'personal',
    blockLine: 'The personal cap is full. LiteLLM stops the request. The key cap is not full, but that does not help.',
  },
  {
    key: 'team',
    title: 'Team key',
    gates: {key: 'on', member: 'on', team: 'on', org: 'ifset', personal: 'optin', proxy: 'ifset'},
    lines: [
      'A team member sends the request with a team key.',
      'LiteLLM checks the key cap, the member cap, the team cap, and the organization cap.',
    ],
    blockAt: 'team',
    blockLine: 'The team cap is full. LiteLLM stops the request. A larger member cap does not help.',
  },
  {
    key: 'service',
    title: 'Service account key',
    gates: {key: 'on', member: 'off', team: 'on', org: 'ifset', personal: 'off', proxy: 'ifset'},
    lines: [
      'A workload sends the request with a service account key. No user owns the key.',
      'LiteLLM checks the key cap, the team cap, and the organization cap.',
      'No personal cap or member cap applies, because the key has no user owner.',
    ],
    blockAt: 'key',
    blockLine: 'The key cap is full. LiteLLM stops the request. The team cap is not full, but that does not help.',
  },
  {
    key: 'sso-none',
    title: 'Claude Code SSO, no team',
    gates: {key: 'off', member: 'off', team: 'off', org: 'off', personal: 'on', proxy: 'ifset'},
    lines: [
      'A user signs in to Claude Code with SSO. The user is not in a team.',
      'Sign-in does not make a virtual key. Thus, no key cap applies.',
      'LiteLLM checks only the personal cap of the user.',
    ],
    blockAt: 'personal',
    blockLine: 'The personal cap is full. LiteLLM stops the request until the next budget period starts.',
  },
  {
    key: 'sso-team',
    title: 'Claude Code SSO, in a team',
    gates: {key: 'off', member: 'on', team: 'on', org: 'ifset', personal: 'optin', proxy: 'ifset'},
    lines: [
      'A user signs in to Claude Code with SSO. The session uses one team of the user.',
      'LiteLLM checks the member cap, the team cap, and the organization cap.',
    ],
    blockAt: 'member',
    blockLine: 'The member cap is full. LiteLLM stops the request. The team cap is not full, but that does not help.',
  },
];

const GATE_X = 110;
const GATE_W = 100;
const GATE_STEP = 120;
const PILL_X = 14;
const PILL_W = 70;
const WIRE_Y = 172;

const STATE_TEXT = {
  on: 'checks',
  off: 'n/a',
  optin: 'opt-in',
  ifset: 'if set',
};

function resolveState(state, optIn) {
  if (state === 'optin' && optIn) return 'on-optin';
  return state;
}

function Gate({index, title, state, full}) {
  const x = GATE_X + index * GATE_STEP;
  const cx = x + GATE_W / 2;
  let rectCls = styles.gate;
  let stateCls = styles.stateOn;
  let label = STATE_TEXT[state];
  if (state === 'off') {
    rectCls = styles.gateOff;
    stateCls = styles.stateOff;
  } else if (state === 'optin') {
    rectCls = styles.gateOptin;
    stateCls = styles.stateOptin;
  } else if (state === 'on-optin') {
    rectCls = styles.gateOptin;
    stateCls = styles.stateOptin;
    label = 'checks';
  } else if (state === 'ifset') {
    rectCls = styles.gateIfSet;
    stateCls = styles.stateIfSet;
  }
  if (full) {
    rectCls = styles.gateFull;
    stateCls = styles.stateFull;
    label = 'full';
  }
  const checks = state !== 'off' && state !== 'optin';
  return (
    <g>
      <line x1={cx} y1={140} x2={cx} y2={WIRE_Y - 6} className={styles.wire} />
      <rect x={x} y={40} width={GATE_W} height={100} rx="12" className={rectCls} />
      <text x={cx} y={66} textAnchor="middle" className={state === 'off' ? styles.gateTitleOff : styles.gateTitle}>{title}</text>
      <text x={cx} y={88} textAnchor="middle" className={`${styles.gateState} ${stateCls}`}>{label}</text>
      {checks && (
        <g>
          <rect x={cx - 30} y={106} width="60" height="8" rx="4" className={styles.meter} />
          <rect x={cx - 30} y={106} width={full ? 60 : 26} height="8" rx="4" className={full ? styles.meterFull : styles.meterFill} />
        </g>
      )}
    </g>
  );
}

export default function BudgetCheckpoints() {
  const id = useId().replace(/:/g, '');
  const [scenarioKey, setScenarioKey] = useState('team');
  const [optIn, setOptIn] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const scenario = SCENARIOS.find((s) => s.key === scenarioKey);
  const hasOptIn = Object.values(scenario.gates).includes('optin');

  const blockIndex = GATES.findIndex((g) => g.key === scenario.blockAt);
  const end = blocked
    ? GATE_X + blockIndex * GATE_STEP + GATE_W / 2 - PILL_W - 8 - PILL_X
    : 830 - PILL_W - PILL_X - 6;
  const stopX = GATE_X + blockIndex * GATE_STEP + GATE_W / 2;

  const lines = [...scenario.lines];
  if (hasOptIn) {
    lines.push(
      optIn
        ? 'The opt-in is on. LiteLLM also checks the personal cap of the user.'
        : 'LiteLLM does not check the personal cap. To check it, set apply_user_budget_to_team_keys to true.',
    );
  }
  if (blocked) lines.push(scenario.blockLine);

  return (
    <figure className={styles.figure}>
      <div className={styles.tabs} role="tablist" aria-label="Types of request">
        {SCENARIOS.map((s) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={s.key === scenarioKey}
            className={s.key === scenarioKey ? styles.tabActive : styles.tab}
            onClick={() => setScenarioKey(s.key)}
          >
            {s.title}
          </button>
        ))}
      </div>
      <div className={styles.viewport}>
        <svg className={styles.diagram} viewBox="0 28 900 168" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
          <title id={`${id}-title`}>Budget checks for: {scenario.title}</title>
          <desc id={`${id}-desc`}>{lines.join(' ')}</desc>

          <path d={`M ${PILL_X + PILL_W} ${WIRE_Y} H 830`} className={styles.wire} />
          <text x="846" y={WIRE_Y + 5} className={styles.endpoint}>Model</text>

          {GATES.map((g, i) => (
            <Gate
              key={g.key}
              index={i}
              title={g.title}
              state={resolveState(scenario.gates[g.key], optIn)}
              full={blocked && g.key === scenario.blockAt}
            />
          ))}

          <g key={`${scenarioKey}-${blocked}-${optIn}`}>
            <g className={blocked ? styles.travelerBlocked : styles.traveler} style={{'--end': `${end}px`}}>
              <rect x={PILL_X} y={WIRE_Y - 13} width={PILL_W} height="26" rx="13" className={styles.request} />
              <text x={PILL_X + PILL_W / 2} y={WIRE_Y + 4} textAnchor="middle" className={styles.requestText}>request</text>
            </g>
            {blocked ? (
              <g>
                <line x1={stopX - 9} y1={WIRE_Y - 9} x2={stopX + 9} y2={WIRE_Y + 9} className={styles.stopMark} />
                <line x1={stopX + 9} y1={WIRE_Y - 9} x2={stopX - 9} y2={WIRE_Y + 9} className={styles.stopMark} />
              </g>
            ) : (
              <text x="846" y={WIRE_Y - 16} className={styles.pass}>OK</text>
            )}
          </g>
        </svg>
      </div>
      <div className={styles.controls}>
        <span className={styles.controlsLabel}>Try it:</span>
        <button type="button" className={blocked ? styles.toggleOn : styles.toggle} aria-pressed={blocked} onClick={() => setBlocked((b) => !b)}>
          {blocked ? 'Show an accepted request' : 'Fill one cap'}
        </button>
        {hasOptIn && (
          <button
            type="button"
            className={optIn ? styles.toggleOn : styles.toggle}
            aria-pressed={optIn}
            onClick={() => setOptIn((o) => !o)}
            title="Sets apply_user_budget_to_team_keys in general_settings"
          >
            {optIn ? 'Personal cap: checked' : 'Also check the personal cap'} (<code>apply_user_budget_to_team_keys: {optIn ? 'true' : 'false'}</code>)
          </button>
        )}
      </div>
      <ul className={styles.legend}>
        <li><span className={styles.swatch} style={{borderColor: 'var(--ifm-color-primary-dark)'}} />checks</li>
        <li><span className={styles.swatch} style={{borderColor: 'var(--ifm-color-emphasis-500)'}} />checks if the scope has a cap</li>
        <li><span className={styles.swatch} style={{borderColor: '#d97706', borderStyle: 'dashed'}} />opt-in</li>
        <li><span className={styles.swatch} style={{borderColor: 'var(--ifm-color-emphasis-200)', borderStyle: 'dashed'}} />does not apply</li>
      </ul>
      <ul className={styles.caption} aria-live="polite">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </figure>
  );
}
