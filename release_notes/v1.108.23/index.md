---
title: "LiteLLM v1.108.23 (LTS) fixes slow first byte on /v1/messages and stuck MCP OAuth tokens"
description: "Streamed /v1/messages sends message_start right away again, MCP OAuth refreshes stop leaving users stuck, and Gnani Timbre text to speech is added."
slug: "v1-108-23"
date: 2026-12-02T19:37:05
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

`v1.108.23` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.23
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.23
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.23`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.23) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.23` is a patch release on top of [`v1.108.22`](/release_notes/v1.108.22/v1-108-22). There are no new database migrations. The `v1.108.23` tag points at [`7620980`](https://github.com/BerriAI/litellm/commit/7620980c64cfd544eb777218c1b5bd4909aa1150).

### Action required

- **Messages API:** Set a default `reasoning_effort` on non-Claude deployments to keep adaptive thinking at `medium` and avoid more output tokens - [PR #55708](https://github.com/BerriAI/litellm/pull/55708)

### What's Changed

- **Messages API:** Fixed slow first byte on streamed `/v1/messages` with retries on, `message_start` now arrives while the model thinks, broken since v1.106.0 - [PR #55603](https://github.com/BerriAI/litellm/pull/55603)
- **Messages API:** Changed `/v1/messages` to send the client's effort beside a thinking budget and default adaptive thinking to `high` - [PR #55708](https://github.com/BerriAI/litellm/pull/55708)
- **Embeddings, images and audio:** Added Gnani Timbre text to speech (`gnani/timbre-v3.0`, `gnani/timbre-v2.5`) on `/v1/audio/speech` - [PR #55589](https://github.com/BerriAI/litellm/pull/55589)
- **MCP:** Fixed MCP OAuth users getting stuck after concurrent token refreshes, provider outages or a dead refresh grant - [PR #55731](https://github.com/BerriAI/litellm/pull/55731)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.22...v1.108.23
