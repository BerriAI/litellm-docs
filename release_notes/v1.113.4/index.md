---
title: "LiteLLM v1.113.4, v1.112.6 and v1.108.31 fix Bedrock caching and spend delivery"
description: "Spend ledger deliveries apply from one pod at a time, and the FIPS image turns on `fips_mode` by itself and seals session tokens in the FIPS module."
slug: "v1-113-4"
date: 2026-12-13T04:21:57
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
docker.litellm.ai/berriai/litellm:1.113.4
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.4'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.113.4`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.4) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.113.4` is a patch release on top of [`v1.113.3`](/release_notes/v1.113.3/v1-113-3). It adds no database migrations. The migration job, or the proxy at startup, builds two new indexes on `LiteLLM_SpendLogDelivery` concurrently, without a table lock. The `v1.113.4` tag points at [`029fbcb`](https://github.com/BerriAI/litellm/commit/029fbcb9e55a50836e76e03880594522aabe6359).

### What's Changed

- **Cost tracking and pricing:** Changed spend ledger delivery to run on one pod at once, and `LITELLM_ACCOUNTING_DELIVERY_ENABLED=false` opts out a pod - [PR #58028](https://github.com/BerriAI/litellm/pull/58028), [PR #58244](https://github.com/BerriAI/litellm/pull/58244)
- **Deployment:** Changed `fips_mode` to follow the build, so the FIPS image always runs it and the `fips_mode` settings are ignored - [PR #58287](https://github.com/BerriAI/litellm/pull/58287)
- **Deployment:** Improved the FIPS image so session and MCP state tokens are sealed inside the FIPS module - [PR #58189](https://github.com/BerriAI/litellm/pull/58189)

Each change is a backport to the 1.113 stable line, linked above. The spend change also ships in [`v1.112.6`](/release_notes/v1.112.6/v1-112-6). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.3...v1.113.4
