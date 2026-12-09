---
keywords: [litellm integrations list, integration directory]
title: Integrations
sidebar_label: Overview
---

import NavigationCards from '@site/src/components/NavigationCards';

export const Logo = ({ src }) => (
  <img src={src} alt="" />
);

This section covers integrations with various tools and services that can be used with LiteLLM (either Proxy or SDK).

---

## AI Coding Tools {#ai-tools}

Connect coding tools and AI apps to the LiteLLM Gateway.

<NavigationCards
columns={3}
items={[
  {
    icon: <Logo src="/img/integrations/anthropic.png" />,
    title: "Claude Code",
    description: "Use LiteLLM with Claude Code.",
    to: "/docs/integrations/coding_tools/claude_code",
  },
  {
    icon: <Logo src="/img/cloud-agent-workshop/codex.svg" />,
    title: "Codex",
    description: "Connect the Codex CLI to LiteLLM.",
    to: "/docs/integrations/coding_tools/codex",
  },
  {
    icon: <Logo src="/img/integrations/opencode.png" />,
    title: "OpenCode",
    description: "Open source coding assistant.",
    to: "/docs/integrations/coding_tools/opencode",
  },
  {
    icon: <Logo src="/img/integrations/github-copilot.png" />,
    title: "GitHub Copilot",
    description: "GitHub Copilot integration.",
    to: "/docs/integrations/coding_tools/github_copilot",
  },
  {
    icon: <Logo src="/img/integrations/cursor.png" />,
    title: "Cursor",
    description: "AI code editor integration.",
    to: "/docs/integrations/coding_tools/cursor",
  },
  {
    icon: <Logo src="/img/integrations/openwebui.png" />,
    title: "OpenWebUI",
    description: "Connect your self-hosted chat interface to LiteLLM.",
    to: "/docs/integrations/coding_tools/openwebui",
  },
  {
    icon: <Logo src="/img/integrations/anthropic.png" />,
    title: "Claude Desktop & Cowork",
    description: "Connect Claude Desktop and Cowork to your gateway.",
    to: "/docs/integrations/coding_tools/claude_desktop_cowork",
  },
  {
    icon: <Logo src="/img/integrations/openclaw.png" />,
    title: "OpenClaw",
    description: "Connect your OpenClaw assistant to LiteLLM.",
    to: "/docs/integrations/coding_tools/openclaw",
  },
  {
    icon: <Logo src="/img/integrations/google.png" />,
    title: "Gemini CLI",
    description: "Connect the Gemini CLI to LiteLLM.",
    to: "/docs/integrations/coding_tools/gemini_cli",
  },
  {
    icon: <Logo src="/img/integrations/qwen.png" />,
    title: "Qwen Code CLI",
    description: "Connect the Qwen Code CLI to LiteLLM.",
    to: "/docs/integrations/coding_tools/qwen_code_cli",
  },
  {
    icon: <Logo src="/img/integrations/retool.png" />,
    title: "Retool Assist",
    description: "Connect Retool Assist to LiteLLM.",
    to: "/docs/integrations/coding_tools/retool_assist",
  },
]}
/>

---

## Observability

Track, debug, and analyze LLM calls with observability platforms.

<NavigationCards
columns={1}
items={[
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "LiteLLM Lens (Native)",
    description: "Recommended for tracing AI sessions, investigating failures, and tracking spend by user and team.",
    to: "/docs/proxy/lens",
  },
]}
/>

### Other observability options

<NavigationCards
columns={3}
items={[
  {
    icon: <Logo src="/img/hex/hex-logo-blue.svg" />,
    title: "Hex",
    description: "Analyze daily team costs in Hex, then set budgets and routing in LiteLLM.",
    to: "/blog/hex-litellm-roi",
  },
  {
    icon: <Logo src="/img/integrations/langfuse.png" />,
    title: "Langfuse",
    description: "LLM observability and analytics.",
    to: "/docs/observability/langfuse_integration",
  },
  {
    icon: <Logo src="/img/integrations/datadog.png" />,
    title: "Datadog",
    description: "Metrics, traces, and dashboards.",
    to: "/docs/observability/datadog",
  },
  {
    icon: <Logo src="/img/integrations/grafana.png" />,
    title: "Grafana Cloud",
    description: "LLM traces, GenAI metrics, and dashboards.",
    to: "/docs/observability/grafana_cloud",
  },
  {
    icon: <Logo src="/img/integrations/opentelemetry.png" />,
    title: "OpenTelemetry",
    description: "Vendor-neutral tracing.",
    to: "/docs/observability/opentelemetry_integration",
  },
  {
    icon: <Logo src="/img/integrations/langsmith.png" />,
    title: "LangSmith",
    description: "LLM debugging and evaluation.",
    to: "/docs/observability/langsmith_integration",
  },
  {
    icon: <Logo src="/img/integrations/arize.png" />,
    title: "Arize / Phoenix",
    description: "ML observability and evaluation.",
    to: "/docs/observability/opentelemetry_v2",
  },
  {
    icon: <Logo src="/img/integrations/helicone.png" />,
    title: "Helicone",
    description: "LLM request logging and analytics.",
    to: "/docs/observability/helicone_integration",
  },
  {
    icon: <Logo src="/img/integrations/mlflow.png" />,
    title: "MLflow",
    description: "Experiment tracking.",
    to: "/docs/observability/mlflow",
  },
  {
    icon: <Logo src="/img/integrations/wandb.png" />,
    title: "Weights & Biases",
    description: "ML experiment tracking.",
    to: "/docs/observability/wandb_integration",
  },
  {
    icon: <Logo src="/img/integrations/posthog.png" />,
    title: "PostHog",
    description: "Product analytics.",
    to: "/docs/observability/posthog_integration",
  },
]}
/>

[View all observability integrations →](/docs/integrations/observability_integrations)

---

## Alerting & Monitoring

Set up alerts, metrics collection, and infrastructure monitoring.

<NavigationCards
columns={2}
items={[
  {
    icon: <Logo src="/img/integrations/prometheus.png" />,
    title: "Prometheus",
    description: "Metrics collection and monitoring.",
    to: "/docs/proxy/prometheus",
  },
  {
    icon: <Logo src="/img/integrations/pagerduty.png" />,
    title: "PagerDuty",
    description: "Incident response and alerting.",
    to: "/docs/proxy/pagerduty",
  },
  {
    icon: <Logo src="/img/integrations/slack.png" />,
    title: "Alerting",
    description: "Slack, Teams, and webhook alerts.",
    to: "/docs/proxy/alerting",
  },
  {
    icon: <Logo src="/img/integrations/pyroscope.png" />,
    title: "Pyroscope",
    description: "Continuous profiling.",
    to: "/docs/proxy/pyroscope_profiling",
  },
]}
/>

---

## Guardrail Providers

Add safety and content filtering to LLM calls.

<NavigationCards
columns={3}
items={[
  {
    icon: <Logo src="/img/integrations/lakera.png" />,
    title: "Lakera AI",
    description: "Prompt injection detection.",
    to: "/docs/proxy/guardrails/lakera_ai",
  },
  {
    icon: <Logo src="/img/integrations/azure.png" />,
    title: "Azure Content Safety",
    description: "Content moderation.",
    to: "/docs/proxy/guardrails/azure_content_guardrail",
  },
  {
    icon: <Logo src="/img/integrations/aws.png" />,
    title: "Bedrock Guardrails",
    description: "AWS Bedrock safety.",
    to: "/docs/proxy/guardrails/bedrock",
  },
  {
    icon: <Logo src="/img/integrations/openai.png" />,
    title: "OpenAI Moderation",
    description: "OpenAI content policy.",
    to: "/docs/proxy/guardrails/openai_moderation",
  },
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "Secret Detection",
    description: "Prevent credential leaks.",
    to: "/docs/proxy/guardrails/secret_detection",
  },
  {
    icon: <Logo src="/img/integrations/microsoft.png" />,
    title: "PII Masking",
    description: "Mask sensitive data.",
    to: "/docs/proxy/guardrails/pii_masking_v2",
  },
]}
/>

[View all guardrail providers →](/docs/guardrail_providers)

---

## Policies

Define and enforce usage policies across your LLM deployment.

<NavigationCards
columns={3}
items={[
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "Guardrail Policies",
    description: "Policy-based guardrail rules.",
    to: "/docs/proxy/guardrails/guardrail_policies",
  },
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "Policy Flow Builder",
    description: "Visual policy configuration.",
    to: "/docs/proxy/guardrails/policy_flow_builder",
  },
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "Policy Templates",
    description: "Pre-built policy templates.",
    to: "/docs/proxy/guardrails/policy_templates",
  },
]}
/>

---

## Agent SDKs

Use LiteLLM with agent frameworks and SDKs.

<NavigationCards
columns={3}
items={[
  {
    icon: <Logo src="/img/integrations/openai.png" />,
    title: "OpenAI Agents SDK",
    description: "Build agents with OpenAI's SDK.",
    to: "/docs/tutorials/openai_agents_sdk",
  },
  {
    icon: <Logo src="/img/integrations/anthropic.png" />,
    title: "Claude Agent SDK",
    description: "Build agents with Anthropic's SDK.",
    to: "/docs/tutorials/claude_agent_sdk",
  },
  {
    icon: <Logo src="/img/integrations/google.png" />,
    title: "Google ADK",
    description: "Google Agent Development Kit.",
    to: "/docs/tutorials/google_adk",
  },
  {
    icon: <Logo src="/img/integrations/copilotkit.png" />,
    title: "CopilotKit",
    description: "In-app AI copilots.",
    to: "/docs/tutorials/copilotkit_sdk",
  },
  {
    icon: <Logo src="/img/integrations/letta.png" />,
    title: "Letta",
    description: "Build stateful LLM agents with persistent memory.",
    to: "/docs/integrations/letta",
  },
  {
    icon: <Logo src="/img/integrations/livekit.png" />,
    title: "LiveKit",
    description: "Real-time voice and video AI agents.",
    to: "/docs/tutorials/livekit_xai_realtime",
  },
]}
/>

---

## Prompt Management

Manage, version, and deploy prompts.

<NavigationCards
columns={3}
items={[
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "LiteLLM Prompt Management",
    description: "Built-in prompt management.",
    to: "/docs/proxy/litellm_prompt_management",
  },
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "Custom Prompt Management",
    description: "Bring your own prompt store.",
    to: "/docs/proxy/custom_prompt_management",
  },
  {
    icon: <Logo src="/img/integrations/arize.png" />,
    title: "Arize Phoenix Prompts",
    description: "Prompt management with Phoenix.",
    to: "/docs/proxy/arize_phoenix_prompts",
  },
]}
/>

---

## Manage with AI Agents

Use AI agents to manage your LiteLLM deployment: create users, teams, keys, models, and more via natural language.

<NavigationCards
columns={1}
items={[
  {
    icon: <Logo src="/img/brand/litellm-monogram-blue.svg" />,
    title: "LiteLLM Skills",
    description: "Manage LiteLLM via Claude Code: create keys, teams, models, and more using natural language commands.",
    to: "/docs/tutorials/claude_code_skills",
  },
]}
/>
