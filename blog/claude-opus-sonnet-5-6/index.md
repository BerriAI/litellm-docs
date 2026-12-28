---
slug: claude-opus-sonnet-5-6
title: "Claude Opus 5.6 and Claude Sonnet 5.6 Pricing and Day 0 Support on LiteLLM"
date: 2026-12-21T21:00:00
authors:
  - misbah
  - kerry
description: "Claude Opus 5.6 costs $4 / $20 per 1M tokens and Claude Sonnet 5.6 costs $2 / $10, the same as the 5.5 models. LiteLLM tracks both on the Claude API and Bedrock."
card_title: "Claude Opus 5.6 and Sonnet 5.6"
card_summary: "Same prices as the 5.5 models and a 1M-token context, on the Claude API and Amazon Bedrock."
image: ./hero.png
tags: [anthropic, claude, opus 5.6, sonnet 5.6, bedrock, pricing, day 0 support]
hide_table_of_contents: false
---

import Head from '@docusaurus/Head';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import ClaudeHero from './Hero';
import {PricingCard} from './visuals';

<Head>
  <meta property="og:video" content="https://docs.litellm.ai/img/blog/claude-opus-sonnet-5-6/hero.mp4" />
  <meta property="og:video:secure_url" content="https://docs.litellm.ai/img/blog/claude-opus-sonnet-5-6/hero.mp4" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="1280" />
  <meta property="og:video:height" content="720" />
</Head>

export const Hero = ClaudeHero;

LiteLLM's live cost map now tracks [Claude Opus 5.6 and Claude Sonnet 5.6](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6) on the Claude API and Amazon Bedrock. Both keep the prices of the 5.5 models. Opus 5.6 is built for long-running agentic coding and knowledge work, and Sonnet 5.6 for well-scoped coding, agent and enterprise workloads. Restart a proxy that fetches the default remote map to pick up both models, or reload pricing as an admin on a proxy with a database. The map bundled in `v1.114.2` does not include them, and no stable release does yet.

{/* truncate */}

## Claude Opus 5.6 and Claude Sonnet 5.6 pricing

<PricingCard />

Bedrock `us.` profiles cost 10% more. See every rate for [Opus 5.6](https://models.litellm.ai/models/claude-opus-5-6) and [Sonnet 5.6](https://models.litellm.ai/models/claude-sonnet-5-6) on models.litellm.ai.

## What changes from the 5.5 models

Both models return a 400 for some requests that the 5.5 models accept. If you resend a thinking block, keep the preceding messages, system prompt and tools unchanged. With structured outputs or strict tool use, remove nonstandard schema keywords such as `nullable`. Both models use adaptive thinking, and Sonnet 5.6 no longer accepts the `between_tools` setting that turned thinking off on Sonnet 5.5. Anthropic lists every change for [Opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6) and [Sonnet 5.6](https://platform.claude.com/docs/en/models/sonnet-5-6/whats-new-sonnet-5-6).

## Use Claude Opus 5.6 and Claude Sonnet 5.6 with LiteLLM

A proxy reads the live cost map when it starts, so a restart picks up both models. To update a running proxy, open **Price Data** under **Models + Endpoints** in the UI and click **Reload Price Data** (or `POST /reload/model_cost_map`). Reload needs `v1.76.0` or later, a database and an admin key.

On `v1.110.0` and above, `bedrock/claude-opus-latest` and `bedrock/claude-sonnet-latest` move to the 5.6 models once the proxy loads the new map ([PR #60228](https://github.com/BerriAI/litellm/pull/60228)). With `LITELLM_LOCAL_MODEL_COST_MAP=true`, the proxy uses only the bundled map, so wait for a release that includes both pricing PRs.

<Tabs>
<TabItem value="anthropic" label="Claude API">

**1. Setup config.yaml**

```yaml
model_list:
  - model_name: claude-opus-5-6
    litellm_params:
      model: anthropic/claude-opus-5-6
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-sonnet-5-6
    litellm_params:
      model: anthropic/claude-sonnet-5-6
      api_key: os.environ/ANTHROPIC_API_KEY
```

**2. Start the proxy**

```bash
docker run -d \
  -p 4000:4000 \
  -e ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.114.2 \
  --config /app/config.yaml
```

</TabItem>
<TabItem value="bedrock" label="Amazon Bedrock">

**1. Setup config.yaml**

```yaml
model_list:
  - model_name: claude-opus-5-6
    litellm_params:
      model: bedrock/global.anthropic.claude-opus-5-6
      aws_region_name: us-east-1
  - model_name: claude-sonnet-5-6
    litellm_params:
      model: bedrock/global.anthropic.claude-sonnet-5-6
      aws_region_name: us-east-1
```

:::note
`global.` can serve a request from any commercial AWS region. To keep requests in the US, use `bedrock/us.anthropic.claude-opus-5-6` or `bedrock/us.anthropic.claude-sonnet-5-6`, which cost 10% more. LiteLLM tracks the cost of both.
:::

**2. Start the proxy**

```bash
docker run -d \
  -p 4000:4000 \
  -e AWS_ACCESS_KEY_ID=$AWS_ACCESS_KEY_ID \
  -e AWS_SECRET_ACCESS_KEY=$AWS_SECRET_ACCESS_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.114.2 \
  --config /app/config.yaml
```

</TabItem>
</Tabs>

**3. Test it**

Run this against either config. If your proxy requires authentication, set `LITELLM_KEY` and include the Authorization header:

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "model": "claude-sonnet-5-6",
    "messages": [{"role": "user", "content": "Find the bug in this function."}],
    "reasoning_effort": "medium"
  }'
```

## FAQ

### How much do Claude Opus 5.6 and Claude Sonnet 5.6 cost?

Claude Opus 5.6 costs $4 per 1M input tokens and $20 per 1M output tokens. Claude Sonnet 5.6 costs $2 and $10. Both match the 5.5 models, and the Claude Batch API halves input and output.

### What are the context window and max output?

Both models have a 1M-token context window and 128K max output tokens.

### Why does my request to Claude Opus 5.6 return a 400?

The common causes are a resent thinking block after the preceding messages, system prompt or tools changed, a nonstandard keyword such as `nullable` in a structured output or strict tool schema, and an MCP connector server name with a colon. On the Claude API, Opus 5.6 also requires 30-day data retention, except for organizations that are eligible to use it with zero data retention. On Bedrock, Opus 5.6 returns `data retention mode 'default' is not available for this model` until you set your AWS account's data retention mode to `aws_review`; see [Data retention mode for newer Claude models](/docs/providers/bedrock#data-retention-mode-for-newer-claude-models).

### Does claude-opus-latest point at Claude Opus 5.6?

Not yet on the Claude API, where `claude-opus-latest` and `claude-sonnet-latest` stay on the 5.5 models. On Bedrock, `bedrock/claude-opus-latest` and `bedrock/claude-sonnet-latest` move to the `global.` 5.6 ids on `v1.110.0` and above, once the proxy loads the new cost map.

### Do Claude Opus 5.6 and Claude Sonnet 5.6 support fast mode?

Not on the Claude API or Amazon Bedrock. Anthropic [lists Opus 5.6 fast mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode#feature-availability) only on Google Cloud, which this post does not cover, and does not list Sonnet 5.6. On the Claude API, Claude Opus 5.5 supports fast mode.

## Feedback

Running Claude Opus 5.6 or Claude Sonnet 5.6 through LiteLLM and hitting something unexpected? Share it on [GitHub discussion #60238](https://github.com/BerriAI/litellm/discussions/60238).

## References

- Anthropic: [announcement](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), [Opus 5.6 overview](https://platform.claude.com/docs/en/models/opus-5-6/overview), [Sonnet 5.6 overview](https://platform.claude.com/docs/en/models/sonnet-5-6/overview) and [pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- LiteLLM pricing for the Claude API rows: [PR #60229](https://github.com/BerriAI/litellm/pull/60229)
- LiteLLM pricing for the Bedrock rows and the `bedrock/claude-*-latest` aliases: [PR #60228](https://github.com/BerriAI/litellm/pull/60228)
