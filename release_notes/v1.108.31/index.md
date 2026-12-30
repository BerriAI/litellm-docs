---
title: "LiteLLM v1.113.4, v1.112.6 and v1.108.31 fix Bedrock caching and spend delivery"
description: "Bedrock-hosted OpenAI chat models keep `prompt_cache_breakpoint` markers when `drop_params` is on, so cached prompts bill at the cached rate."
slug: "v1-108-31"
date: 2026-12-13T02:49:38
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

`v1.108.31` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.31
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.31'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.31`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.31) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.31` is a patch release on top of [`v1.108.30`](/release_notes/v1.108.30/v1-108-30). It adds no database migrations. The `v1.108.31` tag points at [`e5cc8dd`](https://github.com/BerriAI/litellm/commit/e5cc8dde2b145050fac160509aa610bd740c22e9).

### What's Changed

- **AWS Bedrock:** Fixed Bedrock-hosted OpenAI chat models dropping `prompt_cache_breakpoint` markers when `drop_params` is on - [PR #58183](https://github.com/BerriAI/litellm/pull/58183)

The change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.30...v1.108.31
