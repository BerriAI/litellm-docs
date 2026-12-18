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

:::danger Breaking Changes

Changes from [`v1.112.7`](/release_notes/v1.112.7/v1-112-7) that need action when upgrading.

**Team-submitted guardrails run only on requests from the team that submitted them.** Before, a guardrail that one team registered ran on every team's requests. After you upgrade, requests from other teams skip that guardrail. Set `general_settings.team_guardrails_apply_to_all_teams: true` to keep the guardrail on every team. Loaded guardrails pick up the setting at their next sync from the database. See [PR #59270](https://github.com/BerriAI/litellm/pull/59270).

**`os.environ/` references in a team-submitted guardrail's `api_key` and `api_base` stay as written.** Before, the proxy replaced them with values from its own environment, as it does for guardrails in `config.yaml`. A team guardrail that depends on such a reference now sends the literal text and its calls fail. Store the real value on the guardrail, or set `general_settings.team_guardrails_resolve_os_environ: true`. See [PR #59270](https://github.com/BerriAI/litellm/pull/59270).

**`/audit` endpoints require the proxy admin or proxy admin viewer role.** Every other role gets a 403 with `Only proxy admins can access audit logs.` Give one of the two roles to the users and keys that read audit logs. See [PR #57202](https://github.com/BerriAI/litellm/pull/57202).

**Only proxy admins can add `opted_out_global_guardrails` to a key or team.** A team admin or internal user who adds it through key or team metadata is refused. Opt-outs that already exist stay in place. Set `general_settings.allow_non_admin_guardrail_opt_outs: true` to let other roles add them again. See [PR #57158](https://github.com/BerriAI/litellm/pull/57158).

**Exact response cache entries are kept per caller.** Before, two keys that sent the same request shared one cached response. Now each key reads and writes its own entries, so expect fewer cache hits and more provider calls where many keys send identical requests. Set `exact_cache_scope: team` under `cache_params` to share entries among the keys of one team. Semantic caches do not change. See [PR #57168](https://github.com/BerriAI/litellm/pull/57168).

**Key model allowlists apply to custom auth keys when `custom_auth_run_common_checks` is on.** A custom auth key whose `models` list leaves out the requested model is refused. Add the models the key needs, or set `general_settings.custom_auth_enforce_key_models: false`. See [PR #57144](https://github.com/BerriAI/litellm/pull/57144).

**Key model allowlists and fallback checks apply to keys with a stored `config`.** Before, such a key skipped both checks. Add every model and fallback model the key calls to the key's `models` list. See [PR #57149](https://github.com/BerriAI/litellm/pull/57149).

**Project vector store allowlists apply to `/v1/rag/query` and the other vector store routes.** A project key that queries a vector store outside its project's allowlist is refused. Add the vector store to the project. See [PR #57446](https://github.com/BerriAI/litellm/pull/57446).

**stdio MCP servers with `true_passthrough` auth require a LiteLLM key.** Before, a caller reached them with no LiteLLM sign-in. A stdio server has no upstream that checks the caller, so send a LiteLLM key, or set `general_settings.mcp_stdio_true_passthrough_key_sign_in: false`. See [PR #59270](https://github.com/BerriAI/litellm/pull/59270).

**A JSON credential document sent as `api_key` needs `allow_client_side_credentials`.** A request that sends a JSON object as `api_key` in the body or in a forwarded `x-api-key` header is refused. Set `general_settings.allow_client_side_credentials: true` to accept these documents. The setting is proxy-wide and also permits other credential and endpoint overrides from clients. See [PR #59270](https://github.com/BerriAI/litellm/pull/59270).

**Pass-through endpoints honor every `auth` value the management API accepts.** Before, only the boolean `auth: true` turned on the LiteLLM key check. An endpoint stored with a value such as `auth: "true"` or `auth: 1` now requires a key. Send a LiteLLM key, or set `auth: false` on endpoints that must stay open. See [PR #59270](https://github.com/BerriAI/litellm/pull/59270).

**MCP servers named next to a toolset on `/v1/responses` are limited to servers the key already holds.** Before, a server named in the request was added even when the key had no grant for it. Grant the server or its access group to the key. See [PR #59270](https://github.com/BerriAI/litellm/pull/59270).

**Team guardrail registration refuses an `api_base` that resolves to a private, loopback or link-local address.** Before, the proxy accepted any `api_base`. Now registration returns 400 for these hosts. To allow a trusted internal host, add it to `general_settings.user_url_allowed_hosts`. See [PR #59270](https://github.com/BerriAI/litellm/pull/59270).

**`x-mcp-debug-outbound-url` shows only the upstream scheme, host and port.** Stop reading the path, query or credentials from this header. See [PR #56446](https://github.com/BerriAI/litellm/pull/56446).

:::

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
- **Guardrails:** Changed team-submitted guardrails to run only on their own team's requests, set `team_guardrails_apply_to_all_teams: true` for every team - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **Guardrails:** Changed team-submitted guardrails to keep `os.environ/` references as written, set `team_guardrails_resolve_os_environ: true` to resolve them - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **Guardrails:** Changed team guardrail registration to refuse an `api_base` that resolves to a private, loopback or link-local address - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **MCP:** Changed stdio MCP servers with `true_passthrough` auth to require a LiteLLM key - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **MCP:** Fixed `/v1/responses` adding MCP servers the key does not hold when the request names them next to a toolset - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **Pass-through:** Fixed pass-through endpoints stored with `auth: "true"` or `auth: 1` being served without a LiteLLM key - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **Pass-through:** Fixed Langfuse pass-through following redirects to hosts the outbound URL check refuses, when the caller selects the Langfuse host - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **Keys, teams and auth:** Changed JSON credential documents sent as `api_key` to require `allow_client_side_credentials: true` - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **Keys, teams and auth:** Fixed users creating keys for other users when Python runs in optimized mode (`python -O`) - [PR #59270](https://github.com/BerriAI/litellm/pull/59270)
- **Keys, teams and auth:** Changed `/audit` endpoints to require the proxy admin or proxy admin viewer role - [PR #57202](https://github.com/BerriAI/litellm/pull/57202)

Each change is a backport to the 1.112 stable line, linked above. The scheduled pricing, `model_map_information` spend fix, and key, team and access fixes also ship in [`v1.113.6`](/release_notes/v1.113.6/v1-113-6). {/* keep-version-note */}

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.112.7...v1.112.8
