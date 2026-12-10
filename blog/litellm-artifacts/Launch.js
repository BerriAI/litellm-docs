import React from 'react';
import Link from '@docusaurus/Link';
import CodeBlock from '@theme/CodeBlock';
import {PostByline} from '@theme/BlogPostPage';
import styles from './launch.module.css';

const assets = '/img/blog/litellm-artifacts/';
const disableConfig = `general_settings:
  artifacts_enabled: false`;
const connect = `codex mcp add litellm --url "$LITELLM_BASE_URL/mcp" \\
  --bearer-token-env-var LITELLM_API_KEY`;

export default function Launch() {
  return <div className={styles.root} data-full-width>
    <header className={styles.hero}>
      <img className={styles.canopy} src={assets + 'canopy.webp'} alt="" fetchPriority="high" />
      <div className={styles.shade} />
      <div className={styles.heroInner}>
        <h1>Artifacts</h1>
        <p>Publish interactive pages on your LiteLLM gateway with the agents and models you already use.</p>
        <a className={styles.jump} href="#use">Get started <span aria-hidden="true">↓</span></a>
      </div>
    </header>
    <div className={styles.reading}>
      <div className={styles.byline}><PostByline horizontal /></div>
      <section className={styles.intro}>
        <h2>What is an artifact?</h2>
        <p className={styles.lead}>An artifact is an interactive HTML page your agent publishes on your LiteLLM gateway. It could be a support dashboard, a diagram, or a prototype. You get a link you can open again or share with a colleague.</p>
        <p>The publishing tool is native to LiteLLM. Claude Code, Codex, Cursor, and other MCP clients can call it. Use a tool-calling model from the provider your agent already works with. Switching providers leaves your published pages on the gateway.</p>
        <p className={styles.release}>Artifacts will ship in LiteLLM v1.115.0, enabled by default on gateways with Postgres and the dashboard. To try it before then, use a build that includes <a href="https://github.com/BerriAI/litellm/pull/57337">#57337</a> and <a href="https://github.com/BerriAI/litellm/pull/57870">#57870</a>.</p>
      </section>
      <section id="use">
        <h2>Publish your first page</h2>
        <p>If your agent is already connected, start with the prompt below. To connect Codex for the first time, set <code>LITELLM_BASE_URL</code> to the root URL of your gateway and <code>LITELLM_API_KEY</code> to your LiteLLM user key in the shell where you run Codex. Then run this command.</p>
        <CodeBlock language="bash">{connect}</CodeBlock>
        <p>Open a session with the gateway connected. Try this prompt with sample data.</p>
        <CodeBlock language="text">{`Make a support dashboard with a button to switch weeks.
Tickets from Monday to Friday:
This week: 12, 19, 28, 21, 16
Last week: 14, 23, 11, 17, 9
Publish it as a LiteLLM artifact.`}</CodeBlock>
        <p>Your agent writes a self-contained page and calls <code>litellm_publish_artifact</code>. LiteLLM stores it and returns its link. Open the link, sign in, and select <strong>Last week</strong> to change the chart.</p>
        <figure className={styles.product}><img src={assets + 'support-inbox.webp'} alt="The LiteLLM viewer displays Support inbox with Last week selected, 74 tickets, and a bar for each weekday." loading="lazy" /><figcaption>Switching weeks in the example report changes the chart and the total.</figcaption></figure>
        <p>To change the page itself, ask the agent to update this artifact. It can pass the original artifact ID to the same tool and keep the link you already shared.</p>
        <h3>Share it from the dashboard</h3>
        <p>New artifacts are private. Open <strong>Artifacts</strong> in the LiteLLM dashboard, find your page, and select <strong>Share</strong> from its row menu.</p>
        <figure className={styles.product}><img src={assets + 'library.webp'} alt="The Artifacts dashboard shows the private Support inbox page and the row menu on the right." loading="lazy" /><figcaption>The Artifacts tab lists pages you own or can open.</figcaption></figure>
        <p>Invite a colleague by email or user ID or choose <strong>Everyone on this gateway</strong>, then select <strong>Save</strong>. That option lets any signed-in gateway user open the link. Gateways that restrict sharing by organization omit it.</p>
        <figure className={styles.dialog}><img src={assets + 'sharing.webp'} alt="Share Support inbox dialog with Everyone on this gateway selected and the Save button at the bottom." loading="lazy" /><figcaption>Saving a sharing change applies it to the same link.</figcaption></figure>
        <p><Link to="/docs/mcp_artifacts">Read the Artifacts guide</Link> for more client setup examples and access controls.</p>
      </section>
      <section id="storage">
        <h2>Where artifacts are stored</h2>
        <p>LiteLLM saves each artifact’s HTML in Postgres by default. For object storage, you can use Amazon S3, an S3-compatible service such as Cloudflare R2 or MinIO, or Azure Blob Storage.</p>
        <p>Your bucket or container can stay private. Readers open the same LiteLLM link, and the gateway checks the ownership and sharing permissions in Postgres before it fetches the page. <Link to="/docs/mcp_artifacts#storage">See the S3 and Azure configuration examples</Link>.</p>
      </section>
      <section id="opt-out">
        <h2>Turning artifacts off</h2>
        <p>Artifacts are enabled by default on any LiteLLM 1.115+ gateway with Postgres and the dashboard. Agents already connected to the gateway’s main <code>/mcp</code> endpoint with a user-owned LiteLLM key discover <code>litellm_publish_artifact</code> with no config changes. To opt out, set <code>artifacts_enabled</code> to <code>false</code> under <code>general_settings</code> in <code>config.yaml</code> and restart the gateway.</p>
        <CodeBlock language="yaml" title="config.yaml">{disableConfig}</CodeBlock>
      </section>
      <footer className={styles.credit}>Artwork adapted from Henri Rousseau’s <a href="https://www.nga.gov/artworks/61253-tropical-forest-monkeys"><i>Tropical Forest with Monkeys</i></a> (1910), National Gallery of Art, Washington. Public domain.</footer>
    </div>
  </div>;
}
