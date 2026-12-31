---
title: "LiteLLM v1.108.36 (LTS) fixes Claude tool calls and CLI sign-in"
description: "Claude Opus 5.6 and Sonnet 5.6 tool calls on /v1/responses stop returning 400, and lite login works with password login and custom UI SSO handlers."
slug: "v1-108-36"
date: 2026-12-30T01:19:27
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

`v1.108.36` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See [Long-term support](/docs/enterprise/lts_pilot).

:::

## Deploy this version

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
-e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>" \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.36
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.36'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.36`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.36) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.36` is a patch release on top of [`v1.108.35`](/release_notes/v1.108.35/v1-108-35). It adds no new settings and no database migrations. The `v1.108.36` tag points at [`643b9d4`](https://github.com/BerriAI/litellm/commit/643b9d4c9c033f2130da43278fd579b7d2bf6a95).

### What's Changed

- **Responses API:** Fixed 400s on `/v1/responses` tool calls with Claude Opus 5.6 and Sonnet 5.6 after two thinking blocks in one step - [PR #60872](https://github.com/BerriAI/litellm/pull/60872)
- **Keys, teams and auth:** Fixed `lite login` and Claude Code sign-in timing out on proxies with password login or a custom UI SSO handler - [PR #55334](https://github.com/BerriAI/litellm/pull/55334)
- **Deployment:** Fixed the spend-log collector sidecar not starting with PgBouncer on when the database user has no password, broken since v1.108.35 - [PR #61441](https://github.com/BerriAI/litellm/pull/61441)

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.35...v1.108.36
