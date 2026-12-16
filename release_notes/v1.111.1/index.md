---
title: "LiteLLM v1.111.1 stops recording failed requests as zero-cost spend rows"
description: "Failed requests stop being recorded as zero-cost rows in spend logs and daily usage."
slug: "v1-111-1"
date: 2026-11-29T00:03:16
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
docker.litellm.ai/berriai/litellm:1.111.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.111.1
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.111.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.111.1) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.111.1` is a patch release on top of [`v1.111.0`](/release_notes/v1.111.0/v1-111-0). There are no new database migrations. The `v1.111.1` tag points at [`5da7b23`](https://github.com/BerriAI/litellm/commit/5da7b2353e560e137bfff716fa7247692fed7883).

### What's Changed

- **Cost tracking and pricing:** Fixed failed requests being recorded as zero-cost rows in spend logs and daily usage - [PR #54608](https://github.com/BerriAI/litellm/pull/54608)

The change is backported in [PR #54993](https://github.com/BerriAI/litellm/pull/54993).

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.111.0...v1.111.1
