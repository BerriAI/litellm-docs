---
slug: gpt-6-3-astra
title: "GPT-6.3 Astra API Pricing and Day 0 Support on LiteLLM"
date: 2026-12-11T10:00:00
authors:
  - misbah
  - mateo
  - kerry
description: "GPT-6.3 Astra costs $8 per 1M input tokens and $40 per 1M output tokens, the same as GPT-6.2 Astra, and drops Pro mode and Ultrafast. LiteLLM supports it on day 0."
card_title: "GPT-6.3 Astra"
card_summary: "$8 / $40 per 1M tokens, native audio input, video_read and 24h reasoning. Pro mode and Ultrafast now return a 400."
image: ./hero.png
tags: [openai, gpt-6.3, gpt-6.3-astra, pricing, day 0 support]
hide_table_of_contents: false
---

import Head from '@docusaurus/Head';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import GptAstraHero from './Hero';
import {PricingCard, ChangeTable, AliasDiagram} from './visuals';

<Head>
  <meta property="og:video" content="https://docs.litellm.ai/img/blog/gpt-6-3-astra/hero.mp4" />
  <meta property="og:video:secure_url" content="https://docs.litellm.ai/img/blog/gpt-6-3-astra/hero.mp4" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="1280" />
  <meta property="og:video:height" content="720" />
</Head>

export const Hero = GptAstraHero;

LiteLLM now supports [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) on Day 0. It keeps GPT-6.2 Astra's prices and adds native audio input, video understanding and persistent reasoning that can run for up to 24 hours per turn. It also drops Pro mode and Ultrafast, so check those two settings before you switch traffic.

{/* truncate */}

## GPT-6.3 Astra pricing

<PricingCard />

Details on pricing: https://models.litellm.ai/models/gpt-6.3-astra

## What changes from GPT-6.2 Astra

<ChangeTable />

Before you switch, remove `reasoning.mode: "pro"` and swap `service_tier: "ultrafast"` for `"fast"` or the default tier. Budgets and rate limits set on `gpt-6.2-astra` stop covering `gpt-astra-latest` traffic once it points at 6.3, which happens when you reload prices on `v1.110.0` and above. Hosted provider aliases (`azure/`, `azure_ai/`, `bedrock/`, `bedrock_mantle/`, `github_copilot/`) still point at GPT-6.2 Astra.

<AliasDiagram />

## Use GPT-6.3 Astra with LiteLLM

No upgrade needed: open **Price Data** under **Models + Endpoints** in the UI and click **Reload Price Data** (or `POST /reload/model_cost_map`), on `v1.76.0` and above. The `gpt-astra-latest` alias moves to GPT-6.3 Astra only on `v1.110.0` and above.

<Tabs>
<TabItem value="proxy" label="LiteLLM Proxy">

**1. Setup config.yaml**

```yaml
model_list:
  - model_name: gpt-6.3-astra
    litellm_params:
      model: openai/gpt-6.3-astra
      api_key: os.environ/OPENAI_API_KEY
```

**2. Start the proxy**

```bash
docker run -d \
  -p 4000:4000 \
  -e OPENAI_API_KEY=$OPENAI_API_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.113.2 \
  --config /app/config.yaml
```

**3. Test it**

```bash
curl -X POST "http://0.0.0.0:4000/v1/responses" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "model": "gpt-6.3-astra",
    "input": "Plan the migration of this service to a new database.",
    "reasoning": {"effort": "medium"}
  }'
```

</TabItem>
<TabItem value="sdk" label="LiteLLM Python SDK">

```python
from litellm import completion

response = completion(
    model="openai/gpt-6.3-astra",
    messages=[
        {"role": "user", "content": "Plan the migration of this service to a new database."}
    ],
    reasoning_effort="medium",
)

print(response.choices[0].message.content)
```

</TabItem>
</Tabs>

If you sign in to ChatGPT instead of using an API key, use `chatgpt/gpt-6.3-astra`. That route has no per-token price.

## FAQ

### How much does GPT-6.3 Astra cost?

$8.00 per 1M input tokens and $40.00 per 1M output tokens, the same as GPT-6.2 Astra. Cached input costs $0.40 per 1M tokens. Above 272K input tokens, the prices are $16.00, $60.00 and $0.80.

### What is the context window of GPT-6.3 Astra?

1.05M tokens, with up to 922,000 input tokens and 128,000 output tokens.

### Why does my request to gpt-astra-latest return a 400?

The alias now points at GPT-6.3 Astra, which does not support Pro mode or Ultrafast. Remove `reasoning.mode: "pro"`, or change `service_tier` from `"ultrafast"` to `"fast"`. To stay on the old model, call `gpt-6.2-astra` by name.

### Which reasoning effort values does GPT-6.3 Astra accept?

`low`, `medium`, `high`, `xhigh` and `max`. It does not accept `none` or `minimal`.

### Which endpoints does GPT-6.3 Astra support?

`/v1/chat/completions`, `/v1/responses` and `/v1/batch`. Audio input, the `video_read` tool and persistent reasoning are in the Responses API.

## Feedback

Questions and feedback go in [GitHub discussion #58200](https://github.com/BerriAI/litellm/discussions/58200).

## References

- LiteLLM pricing for `gpt-6.3-astra` and `chatgpt/gpt-6.3-astra`: [PR #58143](https://github.com/BerriAI/litellm/pull/58143)
- Bedrock rows `global.openai.gpt-6.3-astra` and `us.openai.gpt-6.3-astra`: [PR #58146](https://github.com/BerriAI/litellm/pull/58146)
- OpenAI: [GPT-6.3 Astra model page](https://developers.openai.com/api/docs/models/gpt-6.3-astra), [migration guide](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra) and [pricing](https://developers.openai.com/api/docs/pricing)
