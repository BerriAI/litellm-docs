---
title: "LiteLLM v1.108.22 (LTS) fixes Bedrock Converse extra_body, SDK fallbacks and cancelled request billing"
description: "Bedrock Converse accepts extra_body again, SDK fallbacks stop returning 400, and cancelled requests are billed."
slug: "v1-108-22"
date: 2026-12-02T00:12:35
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

`v1.108.22` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.22
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.22
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.22`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.22) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.22` is a patch release on top of [`v1.108.21`](/release_notes/v1.108.21/v1-108-21). There are no new database migrations. The `v1.108.22` tag points at [`58fc2f4`](https://github.com/BerriAI/litellm/commit/58fc2f4740dfcacd3d24cd542d628e86b75ddcdd).

### What's Changed

- **OpenAI:** Added `prompt_cache_key`, `prompt_cache_options` and cache breakpoints on Decisions requests to OpenAI - [PR #55264](https://github.com/BerriAI/litellm/pull/55264)
- **AWS Bedrock:** Fixed S3 Vectors knowledge base search hits all carrying the same filename instead of their source document - [PR #55265](https://github.com/BerriAI/litellm/pull/55265)
- **AWS Bedrock:** Fixed Converse returning 400 for any request with `extra_body` - [PR #55542](https://github.com/BerriAI/litellm/pull/55542)
- **Vertex AI and Gemini:** Fixed `/v1/messages` requests with `cache_control` failing with 400 on Gemini 4 models - [PR #55342](https://github.com/BerriAI/litellm/pull/55342)
- **Vertex AI and Gemini:** Fixed Vertex `gemini-3.5-transcribe-live` realtime sessions closing with 1007 and failing `/health` checks - [PR #55229](https://github.com/BerriAI/litellm/pull/55229)
- **Other providers:** Added deprecation dates for 5 Together models that are served only on dedicated endpoints - [PR #54624](https://github.com/BerriAI/litellm/pull/54624)
- **Other providers:** Fixed ElevenLabs transcription returning 400 with `keyterms` and other list, dict or bool params - [PR #54670](https://github.com/BerriAI/litellm/pull/54670)
- **Responses API:** Fixed `background: true` on bridged chat models starting billed runs that returned 500, now rejected up front - [PR #54363](https://github.com/BerriAI/litellm/pull/54363)
- **Responses API:** Changed `previous_response_id` follow-ups on redacted sessions to return 400 instead of dropping earlier turns - [PR #55239](https://github.com/BerriAI/litellm/pull/55239)
- **MCP:** Fixed catalog pagination failing after the client IP changes - [PR #55384](https://github.com/BerriAI/litellm/pull/55384)
- **MCP:** Fixed OAuth servers missing refresh tokens, looping on consent and losing newer sign-ins on refresh - [PR #55435](https://github.com/BerriAI/litellm/pull/55435)
- **Cost tracking and pricing:** Fixed vLLM rerank requests always costing $0 when the deployment sets per-query or per-token prices - [PR #55541](https://github.com/BerriAI/litellm/pull/55541)
- **Cost tracking and pricing:** Fixed cancelled (499) and timed-out requests billing $0 on deployments priced from the cost map - [PR #55584](https://github.com/BerriAI/litellm/pull/55584)
- **SDK:** Fixed `fallbacks=` returning 400 `Unknown parameter: 'drops_unsupported'` and `model_list=` returning `None`, broken since v1.108.6 - [PR #55231](https://github.com/BerriAI/litellm/pull/55231)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.21...v1.108.22
