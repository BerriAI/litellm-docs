---
title: "LiteLLM v1.113.0rc2 moves the Gemini endpoint for /v1beta/agents to proxy config"
description: "/v1beta/agents now rejects a per-request Gemini endpoint. Set GEMINI_API_BASE on the proxy instead."
slug: "v1-113-0-rc-2"
date: 2026-12-05T00:43:05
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

## Deploy this version

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.113.0-rc.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.113.0rc2
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.113.0-rc.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.0-rc.2) and the full [releases page](https://github.com/BerriAI/litellm/releases).

The published GitHub tag is `v1.113.0-rc.2`. It is the current release candidate for 1.113.0 and adds one change on top of [`v1.113.0-rc.1`](/release_notes/v1.113.0rc1/v1-113-0-rc-1). There are no new database migrations. The `v1.113.0-rc.2` tag points at [`40b7396`](https://github.com/BerriAI/litellm/commit/40b7396a3052c6c5c03ecf43cea6de076808b46f).

### Action required

- **Vertex AI and Gemini:** Set `GEMINI_API_BASE` on the proxy instead of sending `api_base` per request on `/v1beta/agents` - [PR #56319](https://github.com/BerriAI/litellm/pull/56319)

### What's Changed

- **Vertex AI and Gemini:** Changed `/v1beta/agents` to answer 400 when a request sets the Gemini endpoint in `litellm_params_template` - [PR #56319](https://github.com/BerriAI/litellm/pull/56319)

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.0-rc.1...v1.113.0-rc.2
