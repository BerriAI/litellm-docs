import React, {useId, useState} from 'react';
import styles from './styles.module.css';

// Left region: identities inside LiteLLM. Right region: customers of your app.
// Each entry is also a tab, so the text is in the page for readers and agents.
const IDENTITIES = [
  {
    key: 'user',
    title: 'Internal user',
    lines: [
      'A person with a LiteLLM account, for example an employee who signs in with SSO.',
      'When the person joins a team, the person is also a team member of that team.',
      'Give the person a personal budget for requests that are not in a team.',
    ],
  },
  {
    key: 'team',
    title: 'Team',
    lines: [
      'A group of internal users and keys. All members use the same model access, permissions, and budget.',
      'Use a team for a project or a business unit.',
    ],
  },
  {
    key: 'member',
    title: 'Team member',
    lines: [
      'The same internal user, with a membership in one team. One person can be a member of more than one team.',
      'A member budget sets a limit for that person in the team. The team budget continues to apply.',
    ],
  },
  {
    key: 'org',
    title: 'Organization',
    lines: [
      'An optional Enterprise parent of teams. An organization has its own budget and its own administrators.',
      'Use an organization to keep the teams of one business unit or tenant together.',
    ],
  },
  {
    key: 'key',
    title: 'Virtual key',
    lines: [
      'A credential that an API client sends to LiteLLM.',
      'A user, a team, or both can own the key. The key can have its own access rules and limits.',
    ],
  },
  {
    key: 'service',
    title: 'Service account key',
    lines: [
      'A key that a team owns. No user owns the key.',
      'Use it for a production workload. The key continues to work when you delete a user account.',
      'The key does not get the proxy admin role, because it has no user owner.',
    ],
  },
  {
    key: 'admin',
    title: 'Proxy admin',
    lines: [
      'A role on an internal user account. It is not an identity.',
      'A proxy admin can change the settings of all teams and organizations.',
    ],
  },
  {
    key: 'customer',
    title: 'Customer',
    customer: true,
    lines: [
      'A person or an account that uses your application. A customer has no LiteLLM account.',
      'Your application sends the customer ID in a header, for example x-litellm-customer-member-id. Older integrations use the user field.',
      'Customer Management has its own organizations, teams, and members. These are not the internal organizations and teams.',
      'LiteLLM uses the ID to record spend and to apply customer budgets. The ID does not change the owner of the request.',
    ],
  },
];

function Node({id, x, y, w, h, title, sub, selected, onSelect, container, customer, children}) {
  const isSelected = selected === id;
  const cls = [styles.node, isSelected ? styles.selected : '', customer ? styles.customerNode : ''].join(' ');
  return (
    <g
      className={cls}
      tabIndex={-1}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
    >
      <rect x={x} y={y} width={w} height={h} rx="12" className={container ? styles.container : styles.nodeRect} />
      <text x={x + 14} y={y + 22} className={styles.nodeTitle}>{title}</text>
      {sub && (
        <text x={x + 14} y={y + 40} className={styles.nodeSub}>{sub}</text>
      )}
      {children}
    </g>
  );
}

function KeyChip({x, y, label, onSelect}) {
  const width = label.length * 7 + 22;
  return (
    <g
      className={styles.node}
      onClick={(e) => {
        e.stopPropagation();
        onSelect('key');
      }}
    >
      <rect x={x} y={y} width={width} height="22" rx="11" className={styles.chip} />
      <text x={x + width / 2} y={y + 15} textAnchor="middle" className={styles.chipText}>{label}</text>
    </g>
  );
}

export default function IdentityMap() {
  const id = useId().replace(/:/g, '');
  const [selected, setSelected] = useState('user');
  const current = IDENTITIES.find((i) => i.key === selected);
  const nodeProps = {selected, onSelect: setSelected};

  return (
    <figure className={styles.figure}>
      <div className={styles.tabs} role="tablist" aria-label="Identities in LiteLLM">
        {IDENTITIES.map((i) => (
          <button
            key={i.key}
            type="button"
            role="tab"
            aria-selected={i.key === selected}
            className={i.key === selected ? styles.tabActive : styles.tab}
            onClick={() => setSelected(i.key)}
          >
            {i.title}
          </button>
        ))}
      </div>
      <div className={styles.viewport}>
        <svg className={styles.diagram} viewBox="0 0 800 470" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
          <title id={`${id}-title`}>Identities inside LiteLLM and customers outside LiteLLM. Selected: {current.title}</title>
          <desc id={`${id}-desc`}>{current.lines.join(' ')}</desc>

          {/* Inside LiteLLM */}
          <rect x="10" y="10" width="540" height="356" rx="16" className={styles.region} />
          <text x="26" y="32" className={styles.regionLabel}>Inside LiteLLM: has a LiteLLM identity</text>

          <Node id="org" x={30} y={44} w={500} h={196} title="Organization" sub="contains teams. Optional, Enterprise." container {...nodeProps}>
            <Node id="team" x={50} y={92} w={460} h={132} title="Team" container {...nodeProps}>
              <Node id="member" x={66} y={124} w={200} h={88} title="Team member" sub="team role: admin or user" {...nodeProps}>
                <KeyChip x={80} y={178} label="team key: user + team" onSelect={setSelected} />
              </Node>
              <Node id="service" x={290} y={124} w={204} h={88} title="Service account key" sub="the team owns it" {...nodeProps}>
                <KeyChip x={304} y={178} label="team, no user" onSelect={setSelected} />
              </Node>
            </Node>
          </Node>

          {/* An internal user joins a team as a team member */}
          <path d="M 166 258 V 214" className={styles.samePerson} />
          <path d="M 166 213 L 160 223 L 172 223 Z" className={styles.flowArrow} />
          <rect x="176" y="226" width="70" height="20" rx="10" className={styles.samePersonPill} />
          <text x="211" y="240" textAnchor="middle" className={styles.samePersonText}>joins as</text>

          <Node id="user" x={30} y={258} w={236} h={92} title="Internal user" sub="person with one proxy role" {...nodeProps}>
            <KeyChip x={44} y={316} label="personal key: user, no team" onSelect={setSelected} />
          </Node>

          <Node id="admin" x={290} y={258} w={240} h={92} title="Proxy admin" sub="a role on an internal user" {...nodeProps}>
            <rect x={304} y={316} width="150" height="22" rx="11" className={styles.badge} />
            <text x={379} y={331} textAnchor="middle" className={styles.badgeText}>role, not an identity</text>
          </Node>

          {/* Outside LiteLLM */}
          <rect x="570" y="10" width="220" height="356" rx="16" className={styles.regionCustomer} />
          <text x="586" y="32" className={styles.regionLabel}>Outside LiteLLM</text>

          <Node id="customer" x={590} y={124} w={184} h={88} title="Customer" sub="no LiteLLM account" customer {...nodeProps}>
            <text x={604} y={194} className={styles.labelLinkText}>member-id: acme-alice</text>
          </Node>

          <text x="680" y="246" textAnchor="middle" className={styles.nodeSub}>Your app names it in a header</text>
          <text x="680" y="264" textAnchor="middle" className={styles.nodeSub}>or in the user field.</text>
          <text x="680" y="282" textAnchor="middle" className={styles.nodeSub}>LiteLLM records spend for it.</text>
          <text x="680" y="300" textAnchor="middle" className={styles.nodeSub}>The ID is not a login.</text>

          {/* Every request runs as one key or session */}
          <path d="M 280 368 V 402" className={styles.flowLink} />
          <path d="M 280 406 L 274 396 L 286 396 Z" className={styles.flowArrow} />
          <text x="292" y="390" className={styles.flowText}>a key authenticates the request</text>

          <path d="M 680 404 V 372" className={styles.labelLink} />
          <path d="M 680 368 L 674 378 L 686 378 Z" className={styles.labelArrow} />
          <text x="668" y="390" textAnchor="end" className={styles.flowTextCustomer}>names a customer</text>

          <rect x="10" y="408" width="780" height="52" rx="14" className={styles.requestBand} />
          <text x="400" y="430" textAnchor="middle" className={styles.nodeTitle}>LLM request</text>
          <text x="400" y="448" textAnchor="middle" className={styles.nodeSub}>runs as one personal key, team key, service account key or sign-in session</text>
        </svg>
      </div>
      <p className={styles.captionTitle}>{current.title}</p>
      <ul className={styles.caption} aria-live="polite">
        {current.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </figure>
  );
}
