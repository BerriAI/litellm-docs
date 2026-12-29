---
title: "LiteLLM v1.113.2, v1.114.0rc2 and v1.108.30 fix Fireworks router spend logs"
description: "Fireworks router calls log the model that served them instead of auto, and their spend is the cost that Fireworks reports."
slug: "v1-113-2"
date: 2026-12-11T00:00:57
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
docker.litellm.ai/berriai/litellm:1.113.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.113.2
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.113.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.2) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.113.2` is a patch release on top of [`v1.113.1`](/release_notes/v1.113.1/v1-113-1). There are no new database migrations. The `v1.113.2` tag points at [`ef776b9`](https://github.com/BerriAI/litellm/commit/ef776b97d4c4ceca1b03216800cffe9f94bb18a3).

### What's Changed

- **Other providers:** Fixed Fireworks router spend logs: they now show the served model, not `auto`, and the cost Fireworks reports - [PR #57642](https://github.com/BerriAI/litellm/pull/57642)

The change is a backport to the 1.113 stable line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.1...v1.113.2
