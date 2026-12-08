import React, {useState} from 'react';
import styles from './launch.module.css';
import capture from './capture.json';

const title = 'Use your Google Antigravity subscription through LiteLLM';
const number = (value) => new Intl.NumberFormat('en-US').format(value);

function HeroFrame({left, right, variant, children}) {
  return (
    <section className={`${styles.hero} ${styles[variant]}`} data-full-width>
      <div className={styles.inner}>
        <header className={styles.masthead}>
          <img className={styles.litellmLogo} src="/img/brand/litellm-logo-white.png" alt="LiteLLM" width="146" height="40" />
          <span className={styles.antigravityBrand}>
            <img src="/img/antigravity-launch/antigravity-color.svg" alt="" width="36" height="36" />
            Google Antigravity
          </span>
        </header>
        <h1 className={styles.title} aria-label={`${left} ${right}: ${title}`}>
          <span>{left}</span> <span>{right}</span>
        </h1>
        <p className={styles.subtitle}>{title}</p>
        {children}
      </div>
    </section>
  );
}

function ObservedUsage() {
  return (
    <dl className={styles.metrics}>
      <div><dt>Generation requests</dt><dd>{number(capture.requests)}</dd></div>
      <div><dt>Total tokens</dt><dd>{number(capture.tokens)}</dd></div>
      <div><dt>Spend at default settings</dt><dd>$0</dd></div>
    </dl>
  );
}

export function SpendRevealed() {
  const [routed, setRouted] = useState(false);

  return (
    <HeroFrame left="Spend" right="revealed" variant="revealed">
      <div className={styles.card}>
        <div className={styles.switch} role="group" aria-label="Compare Antigravity routing">
          <button type="button" aria-pressed={!routed} onClick={() => setRouted(false)}>Before</button>
          <button type="button" aria-pressed={routed} onClick={() => setRouted(true)}>After</button>
        </div>
        <div className={styles.comparison} aria-live="polite">
          <div>
            <p className={styles.eyebrow}>Usage / Top agents</p>
            <h2>{routed ? 'Antigravity' : 'No Antigravity entry'}</h2>
            {routed ? <ObservedUsage /> : <p>Antigravity goes directly to Google. LiteLLM has no usage to show for these requests.</p>}
          </div>
          <div>
            <p className={styles.eyebrow}>Logs / Request Logs</p>
            <h2>{routed ? 'Requests visible' : 'No request rows'}</h2>
            <p>{routed ? 'Open a request to see its model, tokens, and cost under the LiteLLM key.' : 'Requests that bypass the gateway do not appear in its logs.'}</p>
          </div>
        </div>
        <p className={styles.note}>Google owns subscription billing and quota in both cases.</p>
      </div>
    </HeroFrame>
  );
}

export function TwoSignIns() {
  return (
    <HeroFrame left="Two" right="sign-ins" variant="signIns">
      <div className={styles.identity}>
        <div><span className={styles.eyebrow}>01 / LiteLLM</span><h2>Gateway access</h2><p>Your LiteLLM key identifies the request in Usage and Request Logs.</p></div>
        <div><span className={styles.eyebrow}>02 / Google</span><h2>Subscription access</h2><p>Your Google sign-in tells Code Assist which subscription and quota to use.</p></div>
      </div>
    </HeroFrame>
  );
}

export function FollowTheRequest() {
  return (
    <HeroFrame left="Follow" right="the request" variant="request">
      <ol className={styles.route}>
        <li><span>01</span><h2>Antigravity CLI</h2><p>Send a prompt</p></li>
        <li><span>02</span><h2>LiteLLM Gateway</h2><p>Record the request and its token usage</p></li>
        <li><span>03</span><h2>Google Code Assist</h2><p>Serve the request under your plan</p></li>
      </ol>
    </HeroFrame>
  );
}

export function LaunchBody({children}) {
  return <div className={styles.body}>{children}</div>;
}
