---
title: "LiteLLM v1.108.25 (LTS) fixes streamed SDK cost and GitHub Copilot logins"
description: "Streamed SDK calls report their cost again, GitHub Copilot custom-app and GHE.com logins work, and /v1beta/agents now rejects a per-request Gemini endpoint."
slug: "v1-108-25"
date: 2026-12-04T22:07:05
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

`v1.108.25` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.25
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.25
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.25`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.25) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.25` is a patch release on top of [`v1.108.24`](/release_notes/v1.108.24/v1-108-24). There are no new database migrations. The `v1.108.25` tag points at [`973f752`](https://github.com/BerriAI/litellm/commit/973f7521576e9476b78dc4fe4161f9a667042670).

### Action required

- **Vertex AI and Gemini:** Set `GEMINI_API_BASE` on the proxy instead of sending `api_base` per request on `/v1beta/agents` - [PR #56322](https://github.com/BerriAI/litellm/pull/56322)

### What's Changed

- **Vertex AI and Gemini:** Changed `/v1beta/agents` to answer 400 when a request sets the Gemini endpoint in `litellm_params_template` - [PR #56322](https://github.com/BerriAI/litellm/pull/56322)
- **Other providers:** Added `lite credentials connect` so developers can link their own GitHub Copilot account from the CLI - [PR #51757](https://github.com/BerriAI/litellm/pull/51757)
- **Other providers:** Fixed GitHub Copilot shared login with a custom GitHub App failing every request with 403 - [PR #50126](https://github.com/BerriAI/litellm/pull/50126)
- **Other providers:** Fixed GitHub Copilot per-user connections failing when a custom GitHub client ID is configured - [PR #50116](https://github.com/BerriAI/litellm/pull/50116)
- **Other providers:** Fixed GitHub Copilot shared logins on a GHE.com tenant so requests reach that tenant's Copilot API - [PR #54366](https://github.com/BerriAI/litellm/pull/54366)
- **Other providers:** Fixed `ollama_chat` errors when replaying a tool call whose arguments hold several glued JSON objects - [PR #56086](https://github.com/BerriAI/litellm/pull/56086)
- **Responses API:** Fixed 500 `got multiple values for keyword argument` on bridged `/v1/responses` with some extra body fields - [PR #56085](https://github.com/BerriAI/litellm/pull/56085)
- **Cost tracking and pricing:** Fixed streamed SDK calls reporting a `response_cost` of 0.0 after the stream ends - [PR #56110](https://github.com/BerriAI/litellm/pull/56110)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.24...v1.108.25
