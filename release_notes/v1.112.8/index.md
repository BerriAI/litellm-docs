---
title: "LiteLLM v1.112.8 stops MCP catalog reloads and adds Azure log folders"
description: "MCP gateways set up in config.yaml stop reloading the catalog on every request, and Azure Data Lake logs get team and key folders."
slug: "v1-112-8"
date: 2026-12-17T02:24:46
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
docker.litellm.ai/berriai/litellm:1.112.8
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.112.8'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.112.8`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.8) and the full [releases page](https://github.com/BerriAI/litellm/releases).

`v1.112.8` is a patch release on top of [`v1.112.7`](/release_notes/v1.112.7/v1-112-7). It adds one database migration, which seeds the MCP catalog revision so gateways with no database-stored MCP servers stop reloading the catalog on every request. The `v1.112.8` tag points at [`49d5921`](https://github.com/BerriAI/litellm/commit/49d5921e53f81e0707640680b6f8156b20169a7f).

### What's Changed

- **Vector stores:** Fixed project vector store allowlists not applying to `/v1/rag/query` and other vector store routes - [PR #57446](https://github.com/BerriAI/litellm/pull/57446)
- **MCP:** Fixed YAML-only MCP gateways reloading the catalog on every request, broken since v1.106.0 - [PR #53989](https://github.com/BerriAI/litellm/pull/53989)
- **MCP:** Changed `x-mcp-debug-outbound-url` to show only the upstream scheme, host and port - [PR #56446](https://github.com/BerriAI/litellm/pull/56446)
- **Guardrails:** Fixed Lakera `flagged` verdicts being ignored for categories that `category_thresholds` does not cover - [PR #56108](https://github.com/BerriAI/litellm/pull/56108)
- **Guardrails:** Changed adding `opted_out_global_guardrails` to keys and teams to proxy admins only - [PR #57158](https://github.com/BerriAI/litellm/pull/57158)
- **Caching:** Changed exact response cache entries to be kept per caller instead of shared across callers - [PR #57168](https://github.com/BerriAI/litellm/pull/57168)
- **Cost tracking and pricing:** Added `scheduled_pricing` so cost map prices switch on a set date without a reload - [PR #55376](https://github.com/BerriAI/litellm/pull/55376), [PR #56321](https://github.com/BerriAI/litellm/pull/56321), [PR #56688](https://github.com/BerriAI/litellm/pull/56688)
- **Cost tracking and pricing:** Fixed `no-log` requests not counting toward key and team spend when `use_spend_logs_ledger` is off - [PR #54309](https://github.com/BerriAI/litellm/pull/54309)
- **Cost tracking and pricing:** Fixed spend not logged when `model_map_information` is excluded and `use_spend_logs_ledger` is off - [PR #55313](https://github.com/BerriAI/litellm/pull/55313)
- **Logging and observability:** Added loading of request and response bodies from Azure Blob Storage on the Logs page - [PR #55502](https://github.com/BerriAI/litellm/pull/55502)
- **Logging and observability:** Added team and key folders for Azure Data Lake logs - [PR #58748](https://github.com/BerriAI/litellm/pull/58748)
- **Logging and observability:** Fixed missing Prometheus histograms and metrics with `PROMETHEUS_MULTIPROC_DIR` or a separate metrics port, broken since v1.110.0 - [PR #54393](https://github.com/BerriAI/litellm/pull/54393)
- **Logging and observability:** Fixed `disable_spend_logs` being ignored when set from the Admin UI or database, or on Redis replay - [PR #54526](https://github.com/BerriAI/litellm/pull/54526)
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

Each change is a backport to the 1.112 stable line, linked above. The scheduled pricing, `model_map_information` spend fix, and key, team and access fixes also ship in [`v1.113.6`](/release_notes/v1.113.6/v1-113-6). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.112.7...v1.112.8
