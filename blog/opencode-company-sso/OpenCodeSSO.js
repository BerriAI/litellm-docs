import React from 'react';
import Link from '@docusaurus/Link';
import CodeBlock from '@theme/CodeBlock';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './launch.module.css';

const IMG = '/img/blog/opencode-company-sso';
const DOCS = 'https://opencode.ai/docs/enterprise';

const steps = [
  {img: 'step-1.jpg', title: 'IT ships one config', text: 'One file names your identity provider and points OpenCode at LiteLLM. Policies block every other provider.'},
  {img: 'step-2.jpg', title: 'Developers pick Sign in with Acme SSO', text: 'In /connect, LiteLLM offers the company sign-in. Nobody pastes an API key.'},
  {img: 'step-3.jpg', title: 'Okta does the sign-in', text: 'The usual company sign-in page opens. OpenCode renews the token in the background.'},
  {img: 'step-4.jpg', title: 'Each person sees their team’s models', text: 'LiteLLM reads the Okta groups in the token and lists only the models of those teams.'},
  {img: 'step-5.jpg', title: 'Usage lands under the person and the team', text: 'Every request shows in LiteLLM logs with the signed-in email and team, with spend tracked for both.'},
];

const opencodeConfig = `{
  "$schema": "https://opencode.ai/config.json",
  "identities": {
    "acme": {
      "type": "oidc",
      "name": "Acme SSO",
      "issuer": "https://acme.okta.com/oauth2/<auth-server-id>",
      "client_id": "<client-id>",
      "scope": "openid profile email offline_access",
      "callback_port": 51121
    }
  },
  "providers": {
    "litellm": {
      "identity": "acme",
      "settings": { "baseURL": "https://ai.company.example" }
    }
  },
  "policies": [
    { "action": "provider.use", "resource": "*", "effect": "deny" },
    { "action": "provider.use", "resource": "litellm", "effect": "allow" }
  ]
}`;

const litellmConfig = `general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    public_key_url: https://<okta-domain>/oauth2/<auth-server-id>/v1/keys
    audience: api://ai-gateway
    user_id_jwt_field: email
    user_email_jwt_field: email
    team_ids_jwt_field: groups
    user_id_upsert: true
    enforce_team_based_model_access: true`;

const teamCmd = `curl https://ai.company.example/team/new \\
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"team_id": "platform", "models": ["platform-coder", "platform-vision"]}'`;

function Step({step, index}) {
  return (
    <figure className={styles.step}>
      <div className={styles.shot}>
        <img src={useBaseUrl(`${IMG}/${step.img}`)} alt={step.title} loading="lazy" width="1600" height="900" />
      </div>
      <figcaption>
        <span className={styles.num}>{String(index + 1).padStart(2, '0')}</span>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
      </figcaption>
    </figure>
  );
}

export default function OpenCodeSSO() {
  const video = useBaseUrl(`${IMG}/demo.mp4`);
  const poster = useBaseUrl(`${IMG}/cover.jpg`);
  return (
    <div className={styles.root} data-full-width>
      <header className={styles.hero}>
        <div className={styles.inner}>
          <div className={styles.masthead}>
            <Link to="/blog" aria-label="Back to the LiteLLM blog">
              <img src={useBaseUrl('/img/brand/litellm-logo-white.png')} alt="LiteLLM" width="120" />
            </Link>
            <span>OPENCODE × LITELLM / DECEMBER 2026</span>
          </div>
          <h1>Sign in to OpenCode<br /><span>with your company SSO</span></h1>
          <p className={styles.lede}>
            Developers sign in once with Okta. OpenCode sends their token to LiteLLM, and their groups decide which models they get. No API keys to hand out, rotate, or leak.
          </p>
          <div className={styles.videoCard}>
            <video autoPlay muted loop playsInline controls preload="metadata" poster={poster}>
              <source src={video} type="video/mp4" />
            </video>
          </div>
          <p className={styles.videoCap}>The full flow in 40 seconds: Okta, OpenCode, LiteLLM Enterprise.</p>
        </div>
      </header>

      <section className={styles.section} aria-labelledby="flow-title">
        <h2 id="flow-title">How it works</h2>
        <div className={styles.steps}>
          {steps.map((s, i) => <Step key={s.img} step={s} index={i} />)}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="setup-title">
        <h2 id="setup-title">Set it up</h2>
        <p className={styles.intro}>
          Company sign-in is in OpenCode main and ships in the next OpenCode release. On the LiteLLM side it uses <Link to="/docs/proxy/token_auth">JWT auth</Link>, an Enterprise feature. The OpenCode team tested it with the <Link to="/release_notes/v1.113.1/v1-113-1">LiteLLM 1.113.x release</Link>.
        </p>
        <div className={styles.setup}>
          <div>
            <span className={styles.num}>OPENCODE</span>
            <h3>Deliver one config to every machine</h3>
            <p>Use MDM, the system config file, or a manifest on your domain.</p>
            <CodeBlock language="json" title="/etc/opencode/opencode.json">{opencodeConfig}</CodeBlock>
          </div>
          <div>
            <span className={styles.num}>LITELLM</span>
            <h3>Turn on JWT auth</h3>
            <p>Set <code>JWT_ISSUER</code> to the same Okta issuer.</p>
            <CodeBlock language="yaml" title="config.yaml">{litellmConfig}</CodeBlock>
            <h3 className={styles.gap}>Make one team per group</h3>
            <p>The team ID is the Okta group name.</p>
            <CodeBlock language="bash">{teamCmd}</CodeBlock>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <a href={`${DOCS}#company-sign-in`}>OpenCode company sign-in docs</a>
        <a href={`${DOCS}#litellm`}>Okta and LiteLLM setup</a>
        <Link to="/docs/proxy/jwt_user_team_auth">Map JWT claims to LiteLLM teams</Link>
      </footer>
    </div>
  );
}
