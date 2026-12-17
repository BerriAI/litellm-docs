import React from 'react';
import Link from '@docusaurus/Link';
import CodeBlock from '@theme/CodeBlock';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Head from '@docusaurus/Head';
import {PostByline} from '@theme/BlogPostPage';
import FlowHero from './FlowHero';
import styles from './launch.module.css';

const IMG = '/img/blog/opencode-company-sso';
const DOCS = 'https://opencode.ai/docs/enterprise';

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

/* Step 4: the full opencode.json, with the three parts that matter outlined. */
function ConfigPanel() {
  const [copied, setCopied] = React.useState(false);
  const k = (t) => <span className={styles.k}>"{t}"</span>;
  const s = (t) => <span className={styles.s}>"{t}"</span>;
  const copy = () => {
    navigator.clipboard?.writeText(opencodeConfig).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className={styles.panel} aria-label="opencode.json with the identity, the LiteLLM provider, and the policies outlined">
      <div className={styles.panelBar}>
        <span>opencode.json</span>
        <button type="button" onClick={copy} className={styles.copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <pre className={styles.panelCode}>
{'{\n'}
{'  '}{k('$schema')}{': '}{s('https://opencode.ai/config.json')}{',\n'}
<span className={styles.mark} data-label="1  Your identity provider">
{'  '}{k('identities')}{': {\n'}
{'    '}{k('acme')}{': {\n'}
{'      '}{k('type')}{': '}{s('oidc')}{',\n'}
{'      '}{k('name')}{': '}{s('Acme SSO')}{',\n'}
{'      '}{k('issuer')}{': '}{s('https://acme.okta.com/oauth2/<auth-server-id>')}{',\n'}
{'      '}{k('client_id')}{': '}{s('<client-id>')}{',\n'}
{'      '}{k('scope')}{': '}{s('openid profile email offline_access')}{',\n'}
{'      '}{k('callback_port')}{': '}<span className={styles.k}>51121</span>{'\n'}
{'    }\n'}
{'  },'}
</span>{'\n'}
<span className={styles.mark} data-label="2  LiteLLM uses it">
{'  '}{k('providers')}{': {\n'}
{'    '}{k('litellm')}{': {\n'}
{'      '}{k('identity')}{': '}{s('acme')}{',\n'}
{'      '}{k('settings')}{': { '}{k('baseURL')}{': '}{s('https://ai.company.example')}{' }\n'}
{'    }\n'}
{'  },'}
</span>{'\n'}
<span className={styles.mark} data-label="3  Only LiteLLM">
{'  '}{k('policies')}{': [\n'}
{'    { '}{k('action')}{': '}{s('provider.use')}{', '}{k('resource')}{': '}{s('*')}{', '}{k('effect')}{': '}{s('deny')}{' },\n'}
{'    { '}{k('action')}{': '}{s('provider.use')}{', '}{k('resource')}{': '}{s('litellm')}{', '}{k('effect')}{': '}{s('allow')}{' }\n'}
{'  ]'}
</span>{'\n'}
{'}'}
      </pre>
    </div>
  );
}

/* A small terminal frame for the OpenCode steps. */
function Terminal({children, label}) {
  return (
    <div className={styles.term} role="img" aria-label={label}>
      <div className={styles.termBar}><i /><i /><i /><span>opencode</span></div>
      <div className={styles.termBody}>{children}</div>
    </div>
  );
}

function Figure({children, caption}) {
  return (
    <figure className={styles.fig}>
      {children}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const faqs = [
  {
    q: 'Do I need LiteLLM Enterprise?',
    a: 'Yes, for company sign-in with JWT auth. Without Enterprise, remove the identity from the OpenCode config. Developers then select Sign in with LiteLLM in /connect, which needs LiteLLM v1.99.0 or later. LiteLLM SSO is free for up to 5 users.',
  },
  {
    q: 'Which identity providers can I use?',
    a: 'You can use any OpenID Connect provider. Okta is the tested setup.',
  },
  {
    q: 'Can developers sign in over SSH or in a container?',
    a: 'Yes. After the sign-in, the browser cannot load the last page. Copy its URL and paste it into the OpenCode sign-in prompt.',
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({'@type': 'Question', name: f.q, acceptedAnswer: {'@type': 'Answer', text: f.a}})),
};

function SetupStep({n, title, children, code}) {
  return (
    <li className={code ? styles.setupStep : `${styles.setupStep} ${styles.noCode}`}>
      <div className={styles.setupText}>
        <span className={styles.tag}>STEP {n}</span>
        <h3>{title}</h3>
        {children}
      </div>
      {code && <div className={styles.setupCode}>{code}</div>}
    </li>
  );
}

export default function OpenCodeSSO() {
  const video = useBaseUrl(`${IMG}/demo.mp4`);
  return (
    <div className={styles.root} data-full-width>
      <Head>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Head>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.masthead}>
            <Link to="/blog">← Blog</Link>
            <span>COMPANY SSO · DECEMBER 2026</span>
          </div>
          <div className={styles.heroText}>
            <h1>OpenCode <span className={styles.x} aria-label="and">×</span> LiteLLM</h1>
            <p className={styles.lede}>Developers sign in with their company SSO. LiteLLM then links each developer to a LiteLLM user and team.</p>
          </div>
          <FlowHero />
        </div>
      </header>

      <div className={styles.byline}><PostByline horizontal /></div>

      <article className={styles.body}>
        <p className={styles.opening}>
          You can now use LiteLLM Enterprise in OpenCode out of the box. LiteLLM is a{' '}
          <a href="https://github.com/anomalyco/opencode/pull/68347">built-in OpenCode provider</a>, and developers can sign
          in with their <a href="https://github.com/anomalyco/opencode/pull/68709">company SSO</a> instead of an API key.
        </p>
        <p className={styles.releaseNote}>
          Needs <a href="https://github.com/anomalyco/opencode/releases/tag/v2.6.0">OpenCode v2.6.0</a> and <Link to="/release_notes/v1.112.0/v1-112-0">LiteLLM v1.112.0</Link> or later.
        </p>

        <h2>Key benefits</h2>
        <ul className={styles.gains}>
          <li><strong>Model details from LiteLLM.</strong> OpenCode gets the limits, tool and image support, and prices of each model from LiteLLM.</li>
          <li><strong>No API keys to share.</strong> Developers sign in with their company account, such as Okta. With the <code>offline_access</code> scope, OpenCode renews the token.</li>
          <li><strong>Team models only.</strong> LiteLLM maps Okta groups to LiteLLM teams. Each developer sees only the models of their team.</li>
          <li><strong>Spend per person and team.</strong> LiteLLM creates the user at the first sign-in. It records spend for the user and for the team.</li>
        </ul>

        <h2>How it works</h2>
        <p>Developers connect to LiteLLM and get their models in a few steps.</p>

        <ol className={styles.steps}>
          <li>
            <h3>Select LiteLLM in <code>/connect</code></h3>
            <p>Type <code>/connect</code> in OpenCode and select LiteLLM. Then select <strong>Sign in with Acme SSO</strong>.</p>
            <Figure caption="The sign-in option shows the identity name from the config.">
              <Terminal label="OpenCode connect dialog showing Sign in with Acme SSO">
                <div className={styles.row}><b>Connect LiteLLM</b><em>esc</em></div>
                <div className={`${styles.row} ${styles.sel}`}>Sign in with Acme SSO</div>
              </Terminal>
            </Figure>
          </li>
          <li>
            <h3>Sign in with Okta</h3>
            <p>OpenCode opens the Okta sign-in page in the browser. After the sign-in, OpenCode keeps the token and renews it.</p>
            <Figure caption="Okta lets in only the people that you assign to the app.">
              <img className={styles.shot} src={useBaseUrl(`${IMG}/okta-sign-in.png`)} alt="Okta sign-in page" width="520" height="470" loading="lazy" />
            </Figure>
          </li>
          <li>
            <h3>Use the team models</h3>
            <p>OpenCode shows the models of the developer's LiteLLM team. If a developer is in more than one team, the list shows the models of one team. Requests can still use the models of all their teams.</p>
            <Figure caption="Alice is in the platform group. She sees the models of the platform team.">
              <Terminal label="OpenCode model list with platform-coder and platform-vision">
                <div className={styles.row}><span className={styles.dim}>Connected</span>alice@acme.com · Acme SSO</div>
                <div className={styles.gapRow} />
                <div className={styles.row}><b>Select model</b><em>esc</em></div>
                <div className={`${styles.row} ${styles.dim}`}>LiteLLM</div>
                <div className={`${styles.row} ${styles.sel}`}>platform-coder</div>
                <div className={styles.row}>platform-vision</div>
              </Terminal>
            </Figure>
          </li>
          <li>
            <h3>See requests per person</h3>
            <p>Each request goes to LiteLLM with the developer's identity. Logs and spend show the person and the team.</p>
            <Figure caption="The data that LiteLLM records for each request.">
              <dl className={styles.log}>
                <dt>User</dt><dd>alice@acme.com</dd>
                <dt>Team</dt><dd>platform</dd>
                <dt>Model</dt><dd>platform-coder</dd>
              </dl>
            </Figure>
          </li>
        </ol>

        <h2>Watch the flow</h2>
        <video className={styles.video} controls playsInline preload="metadata" poster={useBaseUrl(`${IMG}/video-poster.jpg`)}>
          <source src={video} type="video/mp4" />
        </video>
        <p className={styles.credit}>Demo by the OpenCode team, with Okta and LiteLLM Enterprise.</p>
      </article>

      <section className={styles.setup} aria-labelledby="setup-title">
        <h2 id="setup-title">Set it up</h2>
        <p className={styles.setupIntro}>
          LiteLLM uses <Link to="/docs/proxy/token_auth">JWT auth</Link> for company sign-in. JWT auth is a LiteLLM Enterprise
          feature. Do these steps in this order.
        </p>
        <ol className={styles.setupSteps}>
          <SetupStep n="1" title="Create an app in Okta">
            <p>Create an OIDC app of the type <strong>Native Application</strong>. Turn on the Authorization Code and Refresh Token grants with PKCE. Add <code>http://127.0.0.1:51121/callback</code> as a sign-in redirect URI.</p>
            <p>Add a custom authorization server with the audience <code>api://ai-gateway</code> and an access policy for the app. Add the <code>email</code> and <code>groups</code> claims to the access token. Then assign the app to the groups that can sign in.</p>
            <p><a href={`${DOCS}#okta`}>See the full Okta steps</a>.</p>
          </SetupStep>
          <SetupStep n="2" title="Turn on JWT auth in LiteLLM" code={<CodeBlock language="yaml" title="config.yaml">{litellmConfig}</CodeBlock>}>
            <p>Add these settings to the proxy config. Set the <code>JWT_ISSUER</code> environment variable to the same Okta issuer. These settings need LiteLLM v1.112.0 or later.</p>
          </SetupStep>
          <SetupStep n="3" title="Create one team for each Okta group" code={<CodeBlock language="bash">{teamCmd}</CodeBlock>}>
            <p>Use the Okta group name as the team ID. Add the models that the group can use. Give a team to each group that signs in.</p>
          </SetupStep>
          <SetupStep n="4" title="Add the OpenCode config to each machine" code={<ConfigPanel />}>
            <p>OpenCode reads a system config file on each machine. The settings in this file apply to all users on the machine.</p>
            <ul className={styles.paths}>
              <li>macOS: <code>/Library/Application Support/opencode/opencode.json</code></li>
              <li>Linux: <code>/etc/opencode/opencode.json</code></li>
              <li>Windows: <code>C:\ProgramData\opencode\opencode.json</code></li>
            </ul>
            <p>To deploy the settings to many laptops, use your device management (MDM) tool. On macOS, you can also deploy them as managed preferences, for example with Jamf. On Windows, use Intune or Group Policy to set a registry value. See the <a href={`${DOCS}#deploy`}>OpenCode deploy steps</a>.</p>
            <p>The <code>policies</code> block lets developers use only LiteLLM.</p>
          </SetupStep>
        </ol>
      </section>

      <section className={styles.faq} aria-labelledby="faq-title">
        <h2 id="faq-title">Frequently asked questions</h2>
        {faqs.map((f) => (
          <div key={f.q} className={styles.faqItem}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
        <div className={styles.links}>
          <a href={`${DOCS}#company-sign-in`}>OpenCode company sign-in docs</a>
          <a href={`${DOCS}#litellm`}>Okta and LiteLLM setup</a>
          <Link to="/docs/proxy/jwt_user_team_auth">Map JWT claims to LiteLLM teams</Link>
        </div>
      </section>
    </div>
  );
}
