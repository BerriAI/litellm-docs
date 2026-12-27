---
title: "LiteLLM v1.108.29 (LTS) pages the customer lists so the Usage page stops spiking memory"
description: "/customer/list and /end_user/list return 50 customers per page, so opening the Usage page no longer loads every customer at once."
slug: "v1-108-29"
date: 2026-12-09T20:59:52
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

`v1.108.29` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

:::

:::danger Breaking Changes

Changes from [`v1.108.28`](/release_notes/v1.108.28/v1-108-28) that need action when upgrading.

**`/customer/list` and `/end_user/list` now return 50 customers per page.** Before, one request returned every customer, and opening the Usage page made that request. Pass `page` and `page_size` (1 to 100) and page through the results to list every customer. The JSON array and admin permissions are unchanged. See [PR #57511](https://github.com/BerriAI/litellm/pull/57511).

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
docker.litellm.ai/berriai/litellm:1.108.29
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.29
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.29`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.29) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.29` is a patch release on top of [`v1.108.28`](/release_notes/v1.108.28/v1-108-28). It adds no database migrations. The `v1.108.29` tag points at [`a866eb6`](https://github.com/BerriAI/litellm/commit/a866eb6cbd51fee57e8cd4453688fa533fd8cd7c).

### What's Changed

- **Keys, teams and auth:** Changed `/customer/list` and `/end_user/list` to return 50 customers per page so the Usage page no longer spikes memory - [PR #57511](https://github.com/BerriAI/litellm/pull/57511)

The change was made on the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.28...v1.108.29
