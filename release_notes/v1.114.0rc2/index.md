---
title: "LiteLLM v1.114.0rc2 runs destructive migrations only after a rolling upgrade finishes"
description: "Migrations that drop or swap keys wait until every pod has been on the new version for an hour, and Fireworks router calls log the model that served them."
slug: "v1-114-0-rc-2"
date: 2026-12-11T00:07:28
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
docker.litellm.ai/berriai/litellm:1.114.0-rc.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.114.0rc2
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.114.0-rc.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.0-rc.2) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.114.0-rc.2` is the second release candidate for 1.114.0, on top of [`v1.114.0-rc.1`](/release_notes/v1.114.0rc1/v1-114-0-rc-1). The `v1.114.0-rc.2` tag points at [`11edd59`](https://github.com/BerriAI/litellm/commit/11edd598963ac9da83cb17fcad53860a4f486990).

This release adds database migrations. A new column records the newest migration each pod has shipped, and one destructive migration puts the daily team spend unique key back to seven columns. The destructive migration waits until every pod has been on this version for an hour, then locks `LiteLLM_DailyTeamSpend` while it merges and reindexes, so spend writes wait behind it for a short time. On a database that never ran `v1.114.0-dev.2` it changes nothing.

### What's Changed

- **Deployment:** Added safer rolling upgrades: migrations that drop or swap keys wait until every pod has been on the new version an hour - [PR #57621](https://github.com/BerriAI/litellm/pull/57621)
- **Deployment:** Fixed the daily team spend key widened in v1.114.0-dev.2, which now returns to seven columns on its own after upgrade - [PR #57678](https://github.com/BerriAI/litellm/pull/57678)
- **Other providers:** Fixed Fireworks router spend logs: they now show the served model, not `auto`, and the cost Fireworks reports - [PR #57642](https://github.com/BerriAI/litellm/pull/57642)

Each change is a backport to the 1.114 release candidate line, linked above. The Fireworks change also ships in [`v1.113.2`](/release_notes/v1.113.2/v1-113-2).

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.114.0-rc.1...v1.114.0-rc.2
