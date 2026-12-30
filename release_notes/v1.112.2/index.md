---
title: "LiteLLM v1.112.2 fixes key auth behind PgBouncer and startup on read-only pods"
description: "Key auth works again behind a self-managed PgBouncer, the proxy starts on pods with a read-only root filesystem, and /v1beta/agents now rejects a per-request Gemini endpoint."
slug: "v1-112-2"
date: 2026-12-04T22:26:26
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
docker.litellm.ai/berriai/litellm:1.112.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.2
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.112.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.2) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.112.2` is a patch release on top of [`v1.112.1`](/release_notes/v1.112.1/v1-112-1). There are no new database migrations. The `v1.112.2` tag points at [`9188ff7`](https://github.com/BerriAI/litellm/commit/9188ff7f8306f9be0ccf5f70fd6481d4c80c19ac).

### Action required

- **Vertex AI and Gemini:** Set `GEMINI_API_BASE` on the proxy instead of sending `api_base` per request on `/v1beta/agents` - [PR #56318](https://github.com/BerriAI/litellm/pull/56318)

### What's Changed

- **Vertex AI and Gemini:** Changed `/v1beta/agents` to answer 400 when a request sets the Gemini endpoint in `litellm_params_template` - [PR #56318](https://github.com/BerriAI/litellm/pull/56318)
- **Keys, teams and auth:** Fixed key auth failing behind a self-managed PgBouncer that rejects the `extra_float_digits` startup parameter, broken since v1.112.0 - [PR #56231](https://github.com/BerriAI/litellm/pull/56231)
- **Deployment:** Fixed startup crash on pods with a read-only root filesystem and no writable temp directory - [PR #55719](https://github.com/BerriAI/litellm/pull/55719)

Each change is a backport to the 1.112 stable line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.112.1...v1.112.2
