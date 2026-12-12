---
title: "LiteLLM v1.113.3 and v1.112.5 fix spend delivery retry backlogs"
description: "Key, team and user spend totals keep up when many spend deliveries wait on retry, and `use_spend_logs_ledger: false` stops the delivery drain."
slug: "v1-112-5"
date: 2026-12-12T04:17:52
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
docker.litellm.ai/berriai/litellm:1.112.5
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.112.5'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.112.5`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.5) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.112.4`](/release_notes/v1.112.4/v1-112-4) that need action when upgrading.

**The `proxy` extra now installs `meteorjson` in place of `orjson`, and the proxy imports `meteorjson` at startup.** A pip upgrade that leaves out the extra, such as `pip install litellm==1.112.5`, does not install `meteorjson`, so the proxy fails to start with `ModuleNotFoundError: No module named 'meteorjson'`. Upgrade with `pip install 'litellm[proxy]==1.112.5'`. Docker images already include it. See [PR #57973](https://github.com/BerriAI/litellm/pull/57973).

**`use_spend_logs_ledger: false` now also stops the spend delivery drain, retry scan and cleanup.** Before, spend already queued in the ledger was still applied to key, team, user and daily totals in the background. Now that spend stays out of those totals until you set `use_spend_logs_ledger` back to `true`. See [PR #58203](https://github.com/BerriAI/litellm/pull/58203).

:::

`v1.112.5` is a patch release on top of [`v1.112.4`](/release_notes/v1.112.4/v1-112-4). It adds no database migrations. The migration job, or the proxy at startup, builds one new index on `LiteLLM_SpendLogDelivery` concurrently, without a table lock. The `v1.112.5` tag points at [`8b60bd1`](https://github.com/BerriAI/litellm/commit/8b60bd132a6c801d5873fa2b2a6d1803286d7319).

### What's Changed

- **Cost tracking and pricing:** Fixed key, team and user spend falling behind when a large backlog of spend deliveries waits on retry, broken since v1.111.0 - [PR #53925](https://github.com/BerriAI/litellm/pull/53925), [PR #54530](https://github.com/BerriAI/litellm/pull/54530), [PR #55601](https://github.com/BerriAI/litellm/pull/55601), [PR #56057](https://github.com/BerriAI/litellm/pull/56057), [PR #56232](https://github.com/BerriAI/litellm/pull/56232)
- **Cost tracking and pricing:** Changed `use_spend_logs_ledger: false` to also stop the delivery drain, retry scan and cleanup - [PR #58203](https://github.com/BerriAI/litellm/pull/58203)
- **Deployment:** Changed the `proxy` extra to install `meteorjson` in place of `orjson` - [PR #57973](https://github.com/BerriAI/litellm/pull/57973)

Each change is a backport to the 1.112 stable line, linked above. The spend changes also ship in [`v1.113.3`](/release_notes/v1.113.3/v1-113-3). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.112.4...v1.112.5
