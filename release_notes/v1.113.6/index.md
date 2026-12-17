---
title: "LiteLLM v1.113.6 fixes stored model edits and key and team access checks"
description: "Stored models with provider_affinity_header or daily_reset_time can be edited and deleted again, and cost map prices can switch on a set date."
slug: "v1-113-6"
date: 2026-12-17T04:00:00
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
docker.litellm.ai/berriai/litellm:1.113.6
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.6'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.113.6`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.6) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.113.6` is a patch release on top of [`v1.113.5`](/release_notes/v1.113.5/v1-113-5). It adds no database migrations. The `v1.113.6` tag points at [`f9258a0`](https://github.com/BerriAI/litellm/commit/f9258a05f27a345f7adbe33398af236babb1e221).

### What's Changed

- **Vector stores:** Fixed project vector store allowlists not applying to `/v1/rag/query` and other vector store routes - [PR #57446](https://github.com/BerriAI/litellm/pull/57446)
- **MCP:** Changed `x-mcp-debug-outbound-url` to show only the upstream scheme, host and port - [PR #56446](https://github.com/BerriAI/litellm/pull/56446)
- **Guardrails:** Fixed Lakera `flagged` verdicts being ignored for categories that `category_thresholds` does not cover - [PR #56108](https://github.com/BerriAI/litellm/pull/56108)
- **Guardrails:** Changed adding `opted_out_global_guardrails` to keys and teams to proxy admins only - [PR #57158](https://github.com/BerriAI/litellm/pull/57158)
- **Caching:** Changed exact response cache entries to be kept per caller instead of shared across callers - [PR #57168](https://github.com/BerriAI/litellm/pull/57168)
- **Cost tracking and pricing:** Added `scheduled_pricing` so cost map prices switch on a set date without a reload - [PR #55376](https://github.com/BerriAI/litellm/pull/55376), [PR #56321](https://github.com/BerriAI/litellm/pull/56321), [PR #56688](https://github.com/BerriAI/litellm/pull/56688)
- **Cost tracking and pricing:** Fixed spend not logged when `model_map_information` is excluded and `use_spend_logs_ledger` is off - [PR #55313](https://github.com/BerriAI/litellm/pull/55313)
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
- **Other:** Fixed stored models with `provider_affinity_header` or `daily_reset_time` failing to update, block or delete - [PR #58749](https://github.com/BerriAI/litellm/pull/58749)

Each change is a backport to the 1.113 stable line, linked above. Every change except the stored model fix also ships in [`v1.112.8`](/release_notes/v1.112.8/v1-112-8). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.5...v1.113.6
