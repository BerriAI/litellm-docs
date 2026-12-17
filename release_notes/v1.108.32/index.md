---
title: "LiteLLM v1.108.32 (LTS) adds salt key rotation and fixes access checks"
description: "Adds `LITELLM_MIGRATE_FROM_SALT_KEY` to rotate the salt key at startup, and fixes key, team and MCP access checks and guarded `/v1/responses` streams."
slug: "v1-108-32"
date: 2026-12-16T20:19:56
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

`v1.108.32` is a patch release on the 1.108 LTS line. The `lts` image tag always points to the latest LTS release, so pull `docker.litellm.ai/berriai/litellm:lts` to stay on the newest LTS patch. See the [LTS pilot](/docs/enterprise/lts_pilot).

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
docker.litellm.ai/berriai/litellm:1.108.32
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.32'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.108.32`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.32) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.108.32` is a patch release on top of [`v1.108.31`](/release_notes/v1.108.31/v1-108-31). It adds the `LITELLM_MIGRATE_FROM_SALT_KEY` setting and no database migrations. The `v1.108.32` tag points at [`c549f3a`](https://github.com/BerriAI/litellm/commit/c549f3aefedec558535eadecf1576bb17472bb26).

### What's Changed

- **Responses API:** Fixed guarded `/v1/responses` streams failing on null usage counts and blocked streams ignoring `usage.cost`, broken since v1.108.27 - [PR #59066](https://github.com/BerriAI/litellm/pull/59066)
- **Messages API:** Fixed `/v1/messages` returning 400 for OpenAI models that do not reason, such as `gpt-4o-mini`, broken since v1.102.0 - [PR #58891](https://github.com/BerriAI/litellm/pull/58891)
- **Vector stores:** Fixed project vector store allowlists not applying to `/v1/rag/query` and other vector store routes - [PR #57446](https://github.com/BerriAI/litellm/pull/57446)
- **MCP:** Changed `x-mcp-debug-outbound-url` to show only the upstream scheme, host and port - [PR #56446](https://github.com/BerriAI/litellm/pull/56446)
- **Guardrails:** Fixed Lakera `flagged` verdicts being ignored for categories that `category_thresholds` does not cover - [PR #56108](https://github.com/BerriAI/litellm/pull/56108)
- **Guardrails:** Changed adding `opted_out_global_guardrails` to keys and teams to proxy admins only - [PR #57158](https://github.com/BerriAI/litellm/pull/57158)
- **Caching:** Changed exact response cache entries to be kept per caller instead of shared across callers - [PR #57168](https://github.com/BerriAI/litellm/pull/57168)
- **Keys, teams and auth:** Added a team choice to Claude Code gateway sign-in for developers who belong to several teams - [PR #58598](https://github.com/BerriAI/litellm/pull/58598)
- **Keys, teams and auth:** Fixed invite links staying usable after `expires_at` until UTC midnight - [PR #56445](https://github.com/BerriAI/litellm/pull/56445)
- **Keys, teams and auth:** Fixed team admins seeing every team of a user on `GET /v2/user/info` instead of only shared teams - [PR #56447](https://github.com/BerriAI/litellm/pull/56447)
- **Keys, teams and auth:** Fixed key model allowlists not applying to custom auth keys when `custom_auth_run_common_checks` is on - [PR #57144](https://github.com/BerriAI/litellm/pull/57144)
- **Keys, teams and auth:** Fixed internal users who sign in through OAuth2 Proxy getting no role on role-scoped routes - [PR #57147](https://github.com/BerriAI/litellm/pull/57147)
- **Keys, teams and auth:** Fixed keys with a stored `config` skipping key model and fallback checks - [PR #57149](https://github.com/BerriAI/litellm/pull/57149)
- **Keys, teams and auth:** Fixed org admins being able to delete proxy admin accounts through `/user/delete` and bulk delete - [PR #57155](https://github.com/BerriAI/litellm/pull/57155)
- **Keys, teams and auth:** Fixed `/token` accepting gateway authorization codes that were minted for another purpose - [PR #57187](https://github.com/BerriAI/litellm/pull/57187)
- **Keys, teams and auth:** Fixed `/user/info` returning stored team callback settings in its team rows - [PR #57445](https://github.com/BerriAI/litellm/pull/57445)
- **Keys, teams and auth:** Fixed personal keys with no model list showing the whole model catalog instead of the owner's models - [PR #57447](https://github.com/BerriAI/litellm/pull/57447)
- **Keys, teams and auth:** Fixed key and team access settings applying unevenly to MCP tool selection, pass-through and team guardrails - [PR #58930](https://github.com/BerriAI/litellm/pull/58930)
- **Keys, teams and auth:** Changed `/audit` endpoints to require the proxy admin or proxy admin viewer role - [PR #57202](https://github.com/BerriAI/litellm/pull/57202)
- **Deployment:** Added `LITELLM_MIGRATE_FROM_SALT_KEY` to rotate `LITELLM_SALT_KEY` at startup without losing stored credentials - [PR #58756](https://github.com/BerriAI/litellm/pull/58756)
- **Deployment:** Fixed master key rotation leaving stored credentials unreadable when `LITELLM_SALT_KEY` is set - [PR #52413](https://github.com/BerriAI/litellm/pull/52413), [PR #52998](https://github.com/BerriAI/litellm/pull/52998)

Each change is a backport to the 1.108 LTS line, linked above.

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.108.31...v1.108.32
