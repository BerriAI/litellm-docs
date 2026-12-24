---
title: "LiteLLM v1.108.21 (LTS) stops recording failed requests as zero-cost spend rows"
description: "Failed requests stop being recorded as zero-cost rows in spend logs and daily usage."
slug: "v1-108-21"
date: 2026-11-28T22:09:13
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

`v1.108.21` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.21
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.21
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.21`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.21) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.21` is a patch release on top of [`v1.108.20`](/release_notes/v1.108.20/v1-108-20). There are no new database migrations. The `v1.108.21` tag points at [`230d42e`](https://github.com/BerriAI/litellm/commit/230d42e3a5b81f02dd4d703616b7f69070718a01).

### What's Changed

- **Cost tracking and pricing:** Fixed failed requests being recorded as zero-cost rows in spend logs and daily usage - [PR #54608](https://github.com/BerriAI/litellm/pull/54608)

The change is backported in [PR #54986](https://github.com/BerriAI/litellm/pull/54986).

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.20...v1.108.21
