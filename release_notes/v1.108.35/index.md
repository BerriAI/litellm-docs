---
title: "LiteLLM v1.108.35 (LTS) fixes guardrails and updates PgBouncer to 1.26.2"
description: "Guardrails stop returning 400 for Claude Code requests on /v1/messages, and the bundled PgBouncer moves from 1.26.0 to 1.26.2."
slug: "v1-108-35"
date: 2026-12-23T23:06:11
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

`v1.108.35` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See [Long-term support](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.35
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.35'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.35`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.35) and the full [releases page](https://github.com/BerriAI/litellm/releases).

:::danger Breaking Changes

Changes from [`v1.108.34`](/release_notes/v1.108.34/v1-108-34) that need action when upgrading.

**Deployments with the spend-log collector sidecar and built-in PgBouncer:** Default deployments without this feature turned on are not affected. Make sure the database `DATABASE_URL` points to has a password and the URL includes it. This is an upstream change, since [PgBouncer 1.26.2](https://github.com/pgbouncer/pgbouncer/releases/tag/pgbouncer_1_26_2) now refuses empty passwords. See [PR #51470](https://github.com/BerriAI/litellm/pull/51470), [PR #61154](https://github.com/BerriAI/litellm/pull/61154).

:::

`v1.108.35` is a patch release on top of [`v1.108.34`](/release_notes/v1.108.34/v1-108-34). It adds no new settings and no database migrations. The `v1.108.35` tag points at [`dd0360a`](https://github.com/BerriAI/litellm/commit/dd0360afcf918fab09030265685bdd321617f3a7).

### What's Changed

- **Embeddings, images and audio:** Fixed image edits with a pre-call guardrail keeping a second copy of each uploaded image in memory, broken since v1.104.0 - [PR #61120](https://github.com/BerriAI/litellm/pull/61120)
- **Guardrails:** Fixed guardrails returning 400 for Claude Code requests on `/v1/messages` because of its billing header, broken since v1.108.34 - [PR #60966](https://github.com/BerriAI/litellm/pull/60966), [PR #60979](https://github.com/BerriAI/litellm/pull/60979)
- **Logging and observability:** Fixed some pass-through requests missing from spend logs and key spend when prompts are stored in spend logs, broken since v1.108.34 - [PR #60865](https://github.com/BerriAI/litellm/pull/60865)
- **Deployment:** Changed the bundled PgBouncer from 1.26.0 to 1.26.2, which refuses logins with an empty password - [PR #51470](https://github.com/BerriAI/litellm/pull/51470), [PR #61154](https://github.com/BerriAI/litellm/pull/61154)
- **Deployment:** Improved the `litellm-ui` image by updating nginx to 1.31.11 and busybox to 1.37.0-r35 - [PR #61177](https://github.com/BerriAI/litellm/pull/61177)

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.34...v1.108.35
