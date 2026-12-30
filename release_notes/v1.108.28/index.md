---
title: "LiteLLM v1.108.28 (LTS) fixes Bedrock streaming, pass-through and tool calls"
description: "Bedrock Mistral streams return text and usage, Bedrock pass-through reaches the right model, and Perplexity, Cohere and Infinity calls stop failing."
slug: "v1-108-28"
date: 2026-12-08T21:49:27
authors:
  - name: Krrish Dholakia
    title: CEO, LiteLLM
    url: https://www.linkedin.com/in/krish-d/
    image_url: https://pbs.twimg.com/profile_images/1298587542745358340/DZv3Oj-h_400x400.jpg
  - name: Ishaan Jaff
    title: CTO, LiteLLM
    url: https://www.linkedin.com/in/reffajnaahsi/
    image_url: https://pbs.twimg.com/profile_images/1613813310264340481/lz54oEiB_400x400.jpg
  - name: Yuneng Jiang
    title: Senior Full Stack Engineer, LiteLLM
    url: https://www.linkedin.com/in/yuneng-david-jiang-455676139/
    image_url: https://avatars.githubusercontent.com/u/171294688?v=4
hide_table_of_contents: false
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

:::tip

`v1.108.28` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

:::

## Deploy this version

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.28
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.28
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.28`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.28) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.28` is a patch release on top of [`v1.108.27`](/release_notes/v1.108.27/v1-108-27). It adds no database migrations. The `v1.108.28` tag points at [`1c84145`](https://github.com/BerriAI/litellm/commit/1c84145878a550ad64fd81524cb2b09408bc975a).

### What's Changed

- **AWS Bedrock:** Fixed `bedrock/invoke` Mistral chat streams returning no text or usage, and 500s on chats with an earlier tool call - [PR #56962](https://github.com/BerriAI/litellm/pull/56962)
- **AWS Bedrock:** Fixed Amazon Ergo 400s on Converse for `temperature`, `top_p` and `stop`, and sent `reasoning_effort` as Ergo's effort - [PR #57022](https://github.com/BerriAI/litellm/pull/57022)
- **AWS Bedrock:** Fixed pass-through on invoke, converse, region-path and profile ARN models returning `UnknownOperationException` - [PR #57055](https://github.com/BerriAI/litellm/pull/57055)
- **AWS Bedrock:** Fixed Bedrock Mantle 400 `Invalid 'input'` on multi-turn tool calls by sending string tool results as strings - [PR #57119](https://github.com/BerriAI/litellm/pull/57119)
- **Vertex AI and Gemini:** Fixed 400s from lost Gemini thought signatures on tuned Vertex endpoints and `litellm_proxy` model names - [PR #56671](https://github.com/BerriAI/litellm/pull/56671)
- **Other providers:** Fixed Perplexity embeddings failing with 400 when `encoding_format` is `float` - [PR #56889](https://github.com/BerriAI/litellm/pull/56889)
- **Other providers:** Fixed Perplexity `base64_binary` embeddings coming back at the wrong size - [PR #56904](https://github.com/BerriAI/litellm/pull/56904)
- **Other providers:** Fixed Cohere v2 chat 422s when a request sets `strict` on tools or continues a tool turn - [PR #56963](https://github.com/BerriAI/litellm/pull/56963)
- **Other providers:** Fixed Infinity embeddings ignoring the requested `dimensions` - [PR #57211](https://github.com/BerriAI/litellm/pull/57211)
- **MCP:** Fixed `invalid_scope` when reconnecting a managed OAuth MCP server whose token reports prefixed scopes - [PR #57085](https://github.com/BerriAI/litellm/pull/57085)
- **Cost tracking and pricing:** Fixed blocked streamed `/v1/messages` and chat calls logging as successes or $0 failures instead of their tokens - [PR #54275](https://github.com/BerriAI/litellm/pull/54275)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.27...v1.108.28
