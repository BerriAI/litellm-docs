---
slug: claude-opus-sonnet-5-6
title: "Claude Opus 5.6 and Claude Sonnet 5.6 Pricing and Day 0 Support on LiteLLM"
date: 2026-12-21T21:00:00
authors:
  - misbah
  - kerry
description: "Claude Opus 5.6 costs $4 / $20 per 1M tokens and Claude Sonnet 5.6 costs $2 / $10, the same as the 5.5 models. LiteLLM tracks both on the Claude API and Bedrock."
card_title: "Claude Opus 5.6 and Sonnet 5.6"
card_summary: "Same prices as 5.5, 1M context, 256 strict tools. Edited history and nullable schemas now return a 400."
image: ./hero.png
tags: [anthropic, claude, opus 5.6, sonnet 5.6, bedrock, pricing, day 0 support]
hide_table_of_contents: false
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import {PricingCard} from './visuals';

![LiteLLM x Claude Opus 5.6 and Claude Sonnet 5.6](./hero.png)

LiteLLM now supports [Claude Opus 5.6 and Claude Sonnet 5.6](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6) on Day 0, on the Claude API and on Amazon Bedrock. Both keep the prices of the 5.5 models they replace. Opus 5.6 is built for long-running agentic coding and knowledge work, and Sonnet 5.6 for well-scoped coding, agent and enterprise workloads. Both reject a few requests that the 5.5 models accept, so check the changes below before you move traffic. No LiteLLM upgrade is needed: reload prices on `v1.76.0` or later to start tracking cost for both models.

{/* truncate */}

## Claude Opus 5.6 and Claude Sonnet 5.6 pricing

<PricingCard />

Bedrock `us.` profiles cost 10% more. See every rate on [models.litellm.ai](https://models.litellm.ai/models/claude-opus-5-6).

## What changes from the 5.5 models

Both models return a 400 for some requests that the 5.5 models accept, such as an edited conversation history or a `nullable` schema keyword, and Sonnet 5.6 can no longer turn thinking off. Read Anthropic's what's new pages for [Opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6) and [Sonnet 5.6](https://platform.claude.com/docs/en/models/sonnet-5-6/whats-new-sonnet-5-6) before you move traffic. On Bedrock, `bedrock/claude-opus-latest` and `bedrock/claude-sonnet-latest` now point at the 5.6 models ([PR #60228](https://github.com/BerriAI/litellm/pull/60228)).

## Use Claude Opus 5.6 and Claude Sonnet 5.6 with LiteLLM

No upgrade needed: open **Price Data** under **Models + Endpoints** in the UI and click **Reload Price Data** (or `POST /reload/model_cost_map`), on `v1.76.0` and above. The `bedrock/claude-*-latest` aliases move to 5.6 only on `v1.110.0` and above. With `LITELLM_LOCAL_MODEL_COST_MAP=true` the cost map is baked into the image, so you need an image built after both pricing PRs merged.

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

The request is the same for both providers:

```bash
curl -X POST "http://0.0.0.0:4000/v1/chat/completions" \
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

Claude Opus 5.6 costs $4 per 1M input tokens and $20 per 1M output tokens. Claude Sonnet 5.6 costs $2 and $10. Both match the 5.5 models, and the Batch API halves input and output.

### What are the context window and max output?

Both models have a 1M-token context window and 128K max output tokens.

### Why does my request to Claude Opus 5.6 return a 400?

The common causes are an edited or trimmed conversation history, a `nullable` or other nonstandard schema keyword, an MCP server name with a colon, and, on the Claude API, an organization that has not turned on 30-day data retention.

### Does claude-opus-latest point at Claude Opus 5.6?

Not yet on the Claude API, where `claude-opus-latest` and `claude-sonnet-latest` stay on the 5.5 models. On Bedrock, `bedrock/claude-opus-latest` and `bedrock/claude-sonnet-latest` move to the `global.` 5.6 ids after a price reload on `v1.110.0` and above.

### Do Claude Opus 5.6 and Claude Sonnet 5.6 support fast mode?

Anthropic does not list Opus 5.6 for fast mode yet, so `speed: "fast"` can return an error. Keep fast mode traffic on Claude Opus 5.5.

## Feedback

Running Claude Opus 5.6 or Claude Sonnet 5.6 through LiteLLM and hitting something unexpected? Share it on [GitHub discussion #60238](https://github.com/BerriAI/litellm/discussions/60238).

## References

- Anthropic: [announcement](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6), [Opus 5.6 overview](https://platform.claude.com/docs/en/models/opus-5-6/overview), [Sonnet 5.6 overview](https://platform.claude.com/docs/en/models/sonnet-5-6/overview) and [pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- LiteLLM pricing for the Claude API rows: [PR #60229](https://github.com/BerriAI/litellm/pull/60229)
- LiteLLM pricing for the Bedrock rows and the `bedrock/claude-*-latest` aliases: [PR #60228](https://github.com/BerriAI/litellm/pull/60228)
