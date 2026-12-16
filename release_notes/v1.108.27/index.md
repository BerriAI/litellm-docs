---
title: "LiteLLM v1.108.27 (LTS) adds scheduled pricing and fixes Vertex batch errors"
description: "Scheduled catalog prices apply without a restart, Codex can use tool search on Claude routes, and failed Vertex batches report the real error."
slug: "v1-108-27"
date: 2026-12-07T21:03:09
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

`v1.108.27` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.27
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.27
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.27`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.27) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.27` is a patch release on top of [`v1.108.26`](/release_notes/v1.108.26/v1-108-26). It adds two database migrations that create the new `LiteLLM_BackgroundResponseSettlement` and `LiteLLM_BackgroundResponseCreator` tables at startup. The `v1.108.27` tag points at [`c11928c`](https://github.com/BerriAI/litellm/commit/c11928cd790b4e925105adabad4c6ec446e6ce7d).

### What's Changed

- **Anthropic:** Fixed streamed structured output swapping number-like values for `Infinity` in tool-based JSON mode - [PR #56603](https://github.com/BerriAI/litellm/pull/56603)
- **Anthropic:** Fixed 400 when LiteLLM drops `thinking` but keeps a `clear_thinking_20251015` edit - [PR #56650](https://github.com/BerriAI/litellm/pull/56650)
- **AWS Bedrock:** Fixed 400 `missing field messages` for Qwen3 and the new Mistral models on Invoke - [PR #56667](https://github.com/BerriAI/litellm/pull/56667)
- **Vertex AI and Gemini:** Added gemini-4-live pricing and passed `session.reasoning.effort` on `/v1/realtime` to Gemini Live - [PR #56601](https://github.com/BerriAI/litellm/pull/56601)
- **Vertex AI and Gemini:** Fixed failed Vertex batches returning `errors: null` instead of the job's error - [PR #56593](https://github.com/BerriAI/litellm/pull/56593)
- **Vertex AI and Gemini:** Fixed whole Vertex batches failing on keys or nesting BigQuery cannot load, now listed in one 400 - [PR #56598](https://github.com/BerriAI/litellm/pull/56598)
- **Other providers:** Added Fal RIFE EXR, Unlimited SVG and Kandinsky upscaling prices, charged once from Fal's result units - [PR #56684](https://github.com/BerriAI/litellm/pull/56684)
- **Other providers:** Added Runway Kling 4 fallback prices, including 4K, for when Runway omits its cost estimate - [PR #56871](https://github.com/BerriAI/litellm/pull/56871)
- **Other providers:** Fixed GitHub Copilot per-user models in responses mode always returning 400 - [PR #54093](https://github.com/BerriAI/litellm/pull/54093)
- **Responses API:** Added Codex client `tool_search` on Claude routes, and on Gemini routes that set `supports_search_tool` - [PR #56591](https://github.com/BerriAI/litellm/pull/56591)
- **Responses API:** Fixed native streams rejected by a guardrail logging the failure without its spend - [PR #50286](https://github.com/BerriAI/litellm/pull/50286)
- **Responses API:** Fixed 400 on Claude follow-ups after a web search turn when the client resends the history - [PR #56651](https://github.com/BerriAI/litellm/pull/56651)
- **Messages API:** Fixed 500 `'role'` on bridged models for a message without a valid role, which now gets a 400 - [PR #56589](https://github.com/BerriAI/litellm/pull/56589)
- **Token counting:** Fixed `enable_pre_call_checks` rejecting valid Gemini tool conversations as too long - [PR #56507](https://github.com/BerriAI/litellm/pull/56507)
- **Cost tracking and pricing:** Added scheduled pricing, so new catalog rates apply at their effective time without a restart - [PR #56686](https://github.com/BerriAI/litellm/pull/56686), [PR #56876](https://github.com/BerriAI/litellm/pull/56876)
- **Cost tracking and pricing:** Fixed $0 spend for deployments with custom prices when another provider's API serves the call - [PR #56184](https://github.com/BerriAI/litellm/pull/56184)
- **Keys, teams and auth:** Fixed exhausted key or team member budgets blocking model discovery and key and user info - [PR #49463](https://github.com/BerriAI/litellm/pull/49463)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.26...v1.108.27
