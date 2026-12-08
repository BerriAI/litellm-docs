---
title: "LiteLLM v1.108.24 (LTS) turns thinking off for reasoning_effort none on Claude 5 and adds Zoom Scribe"
description: "reasoning_effort none now turns thinking off on Claude 5, Bedrock Converse keeps null in tool schemas, and Zoom Scribe speech to text is added."
slug: "v1-108-24"
date: 2026-12-03T20:30:00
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

`v1.108.24` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.24
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.24
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.24`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.24) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.24` is a patch release on top of [`v1.108.23`](/release_notes/v1.108.23/v1-108-23). There are no new database migrations. The `v1.108.24` tag points at [`f9a22c3`](https://github.com/BerriAI/litellm/commit/f9a22c3948627df7bd010a6687ced8e4e78ca948).

### Action required

- **Anthropic:** Set `drop_params: true` on Opus 5.5, Fable and Mythos deployments that receive `reasoning_effort: "none"`, or those requests return 400 - [PR #55852](https://github.com/BerriAI/litellm/pull/55852)

### What's Changed

- **Anthropic:** Fixed `reasoning_effort="xhigh"` being rejected on Claude 5+ models newer than the model list - [PR #55917](https://github.com/BerriAI/litellm/pull/55917)
- **Anthropic:** Changed `reasoning_effort: "none"` on Claude 5 to turn thinking off instead of leaving it on and billed - [PR #55852](https://github.com/BerriAI/litellm/pull/55852)
- **AWS Bedrock:** Fixed Converse stripping `null` from tool schemas, so models can answer `null` for nullable fields, broken since v1.80.10 - [PR #55777](https://github.com/BerriAI/litellm/pull/55777)
- **Other providers:** Added `mistral/zai-glm-5-4` with pricing and `reasoning_effort` support - [PR #55797](https://github.com/BerriAI/litellm/pull/55797)
- **Other providers:** Fixed 400 when sending chat tools to Perplexity's own agent models - [PR #55872](https://github.com/BerriAI/litellm/pull/55872)
- **Responses API:** Fixed 400 when replaying Gemini tool calls with thought signatures to OpenAI, Azure or Bedrock Mantle - [PR #55822](https://github.com/BerriAI/litellm/pull/55822)
- **Responses API:** Fixed 400 on Claude when Codex sends a heartbeat tool result with no call id - [PR #55824](https://github.com/BerriAI/litellm/pull/55824)
- **Realtime:** Added ElevenLabs `scribe_v3_live` transcription on `/v1/realtime` - [PR #56039](https://github.com/BerriAI/litellm/pull/56039)
- **Embeddings, images and audio:** Added Zoom Scribe speech-to-text on `/v1/audio/transcriptions` - [PR #55885](https://github.com/BerriAI/litellm/pull/55885)
- **Cost tracking and pricing:** Fixed `ExceededBudget` for customers under budget when requests arrive right after a spend counter resets - [PR #52806](https://github.com/BerriAI/litellm/pull/52806), [PR #55907](https://github.com/BerriAI/litellm/pull/55907)
- **Admin UI:** Fixed `/ui` redirects pointing at the internal hostname behind a proxy that rewrites the Host header - [PR #55827](https://github.com/BerriAI/litellm/pull/55827)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.23...v1.108.24
