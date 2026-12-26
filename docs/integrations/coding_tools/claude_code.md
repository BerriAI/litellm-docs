---
title: Claude Code
description: Connect Claude Code to LiteLLM with gateway-managed models or your Claude subscription, and publish artifacts on your gateway.
hide_table_of_contents: true
---

import DocCardList from '@theme/DocCardList';

{/* keep-version-note */}

Connect Claude Code to LiteLLM with gateway-managed models or your Claude subscription.

## Publish artifacts from Claude Code {#artifacts}

LiteLLM supports artifacts in Claude Code <SinceVersion v="1.115.0" />. Ask Claude Code for a report, a guide, or an interactive dashboard, and it publishes the page on your gateway and gives you a private link to share. This works with any tool-calling model on your gateway.

<img src="/img/blog/litellm-artifacts/support-inbox.webp" alt="An interactive report published as a LiteLLM artifact" style={{ maxWidth: '480px', width: '100%' }} />

A proxy admin [turns Artifacts on](../../artifacts/setup.md#enable-artifacts) once. Then set `LITELLM_BASE_URL` to your gateway URL and `LITELLM_API_KEY` to your virtual key, and connect Claude Code:

```bash
claude mcp add --transport http litellm "$LITELLM_BASE_URL/mcp" \
  --header 'x-litellm-api-key: Bearer ${LITELLM_API_KEY}'
```

Start Claude Code and ask it to "publish a LiteLLM artifact". The [Artifacts guide](../../mcp_artifacts.md#publish-a-page) has a sample prompt, and [Find and share artifacts](../../artifacts/sharing.md) covers who can open a page.

## Setup and guides

<DocCardList />
