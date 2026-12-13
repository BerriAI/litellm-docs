import React from 'react';
import Layout from '@theme/Layout';
import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import {AgentBand, SalesBand, Tiles, UseCases} from '@site/src/components/Conversion';
import LiteLLMFlow from '@site/src/components/LiteLLMFlow';
import QuickStartBox from '@site/src/components/QuickStartBox';
import styles from './index.module.css';

const POPULAR = [
  {icon: 'gateway', title: 'Gateway quickstart', text: 'Run the gateway with Docker and Postgres, open the admin UI, and create your first virtual key in 5 minutes.', to: '/docs/proxy/docker_quick_start'},
  {icon: 'sdk', title: 'SDK quickstart', text: 'Install with uv add litellm, then call any provider with completion().', to: '/docs/'},
  {icon: 'agent', title: 'Connect Claude Code and Codex', text: 'Point coding agents and OpenAI SDKs at your gateway.', to: '/docs/proxy/client_setup/overview'},
  {icon: 'mcp', title: 'Providers', text: 'OpenAI, Anthropic, Bedrock, Agent Platform, Azure, and 100+ more.', to: '/docs/providers'},
  {icon: 'budget', title: 'Keys, budgets, and costs', text: 'Virtual keys with spend limits per key, team, and tag.', to: '/docs/proxy/virtual_keys', more: 'Budgets', moreTo: '/docs/proxy/budgets'},
  {icon: 'regions', title: 'Deploy to production', text: 'Helm, Terraform, and Kubernetes on AWS, GCP, and Azure.', to: '/docs/proxy/deploy'},
];

export default function Home() {
  return (
    <Layout
      title="LiteLLM documentation"
      description="Docs for LiteLLM, the most widely used open-source AI gateway: a Python SDK and a self-hosted gateway that give 100+ LLM providers one OpenAI-compatible API, with keys, budgets, spend tracking, and guardrails.">
      <Head>
        <link rel="alternate" type="text/markdown" href="/index.md" title="LiteLLM docs home (markdown)" />
      </Head>
      <main className={styles.page}>
        <header className={styles.hero}>
          <div className={styles.heroText}>
            <h1 className={styles.title}>The most widely used open&#8209;source AI gateway.</h1>
            <p className={styles.lead}>
              LiteLLM gives your apps one OpenAI-compatible API for 100+ LLM providers, MCP tools, and A2A agents.
              It enforces keys and budgets and records the cost of every request.
            </p>
          </div>
        </header>

        <LiteLLMFlow copyCommand={false} agentPrompt={false} />

        <QuickStartBox source="docs-home" />

        <AgentBand source="docs-home" />

        <UseCases source="docs-home" />

        <section className={styles.section}>
          <h2 className={styles.h2}>Most-read guides</h2>
          <Tiles items={POPULAR} columns={3} />
        </section>

        <SalesBand source="docs-home" />
      </main>
    </Layout>
  );
}
