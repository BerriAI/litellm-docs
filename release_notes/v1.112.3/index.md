---
title: "LiteLLM v1.112.3 fixes verify-ca database connections and spend writes"
description: "Keyed requests no longer return 503 when the database URL uses sslmode=verify-ca, and proxy fleets sharing one Postgres stop running out of connections."
slug: "v1-112-3"
date: 2026-12-07T21:02:44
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
docker.litellm.ai/berriai/litellm:1.112.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.3
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.112.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.3) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.112.3` is a patch release on top of [`v1.112.2`](/release_notes/v1.112.2/v1-112-2). There are no new database migrations. The `v1.112.3` tag points at [`33a09e3`](https://github.com/BerriAI/litellm/commit/33a09e37dae57e9d8e4ef9e709a4cfb31c41d333).

### What's Changed

- **Deployment:** Fixed 503 `no_db_connection` on keyed requests when the database URL uses `sslmode=verify-ca`, broken since v1.112.0 - [PR #56043](https://github.com/BerriAI/litellm/pull/56043), [PR #56307](https://github.com/BerriAI/litellm/pull/56307)
- **Deployment:** Fixed proxy fleets sharing one Postgres running out of connections while writing spend, broken since v1.111.0 - [PR #56621](https://github.com/BerriAI/litellm/pull/56621)

Each change is a backport to the 1.112 stable line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.112.2...v1.112.3
