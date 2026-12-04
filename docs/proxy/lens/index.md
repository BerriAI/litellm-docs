---
slug: /proxy/lens
title: LiteLLM Lens
description: See how people use AI across your company, or investigate and improve the agents you build. Choose a Lens workspace and explore it with demo data.
image: /img/lens/lens_hero_labeled.gif
---

# LiteLLM Lens

Lens 0.10.0 gives you two ways to use the same AI traces. An administrator chooses a workspace the first time they open a new Lens installation.

<span id="feature-guides" />

## What are you using Lens for? {#how-lens-works}

**[I want to understand how my company uses AI.](./company-usage.md)** See what people work on, where the money goes, and which changes could save money.

**[I want to improve agents I’m building.](./agent-development.md)** Inspect an agent run, investigate recurring failures, and test a fix against real examples.

Turn on **Demo data** at the top right of Lens to try either workspace with sample traces. Turn it off to return to your data.

## Get started

If Lens is already running, open **Lens** in your LiteLLM sidebar or sign in to your standalone Lens instance. To try it locally, start Docker and run this in an empty folder:

```sh
curl -fsSLO https://raw.githubusercontent.com/BerriAI/lens/main/deploy/lens/compose.yaml && docker compose up --wait && docker compose logs -n1 credentials
```

Open [http://localhost:4318/ui/](http://localhost:4318/ui/) and paste the setup token that the command prints. You do not need a LiteLLM gateway, Kubernetes, or a model provider key. The [standalone quickstart](./deployment/local.md) covers sign-in and the first trace.

To run Lens for a team, use [Docker Compose on a server](./deployment/server.md) or [Kubernetes](./deployment/kubernetes.md). To use your existing LiteLLM login and team permissions, [connect Lens to your gateway](./deployment/litellm.md).


## Change workspaces

If you upgrade an installation that already has traces or configuration, Lens opens in agent development. An administrator can change **Settings > Workspace experience > Run analysis for**, then select **Save changes**. The choice applies to everyone. Only enabled analyses can make model calls.

Choose **Both experiences** to enable both. Each person can then use **My view** in the same settings to switch workspaces.

Lens is in [Beta](../../development_stages.md#beta).
