---
title: "LiteLLM v1.114.0 adds spend reconciliation against provider bills and a first-token timeout"
description: "Adds reconciliation of recorded spend against OpenAI, Bedrock, Azure and Vertex AI bills, stream_ttft_timeout with fallbacks, Okta agent bindings and the Lyceum provider."
slug: "v1-114-0"
date: 2026-12-16T19:31:19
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

:::danger[Known Issue - Admin UI on pip install]

The Admin UI returns a 404 on `pip install`. Docker is not affected, and the API still works.

Fixed in [`v1.114.3`](/release_notes/v1.114.3/v1-114-3). Upgrade with `pip install 'litellm[proxy]==1.114.3'`.

Affected versions: 1.114.0, 1.114.1, 1.114.2, and 1.115.0. {/* keep-version-note */}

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
docker.litellm.ai/berriai/litellm:1.114.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.0'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.114.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.0) and the full [releases page](https://github.com/BerriAI/litellm/releases).

These notes compare `v1.114.0` with `v1.113.0`, the previous stable release. Fixes that [`v1.113.1`](/release_notes/v1.113.1/v1-113-1) already shipped are listed on that page. Changes added to the release line after rc.1, through rc.3 and the fixes backported before the stable tag, are under [Included after the v1.114.0-rc.1 cut](#included-after-the-v11140-rc1-cut). The `v1.114.0` tag points at [`e21b548`](https://github.com/BerriAI/litellm/commit/e21b5480b762fceb9caad1ff14c109a17fc7e1e2).

:::danger Breaking Changes

Changes from [`v1.113.0`](/release_notes/v1.113.0/v1-113-0), the previous stable release, that need action when upgrading.

**Changed `gpt-sol-latest` and `gpt-astra-latest` to resolve to GPT-6.2 and bill at its rates.** Call the previous model by its own name if `gpt-sol-latest` or `gpt-astra-latest` must keep its old version. See [PR #56158](https://github.com/BerriAI/litellm/pull/56158).

**Fixed Claude Code effort being capped by the thinking budget and made adaptive thinking with no effort use `high`.** Set a default effort to keep `medium`, since adaptive thinking with no effort now uses `high` and bills more output. See [PR #55707](https://github.com/BerriAI/litellm/pull/55707).

**Changed provider `latest` aliases to resolve to the versioned config model before auth, spend and limits.** Set key, team and JWT access, limits and budgets on the versioned model instead of its `latest` alias. See [PR #55226](https://github.com/BerriAI/litellm/pull/55226), [PR #55762](https://github.com/BerriAI/litellm/pull/55762).

**Changed `/fal_ai` pass-through to require `allowed_passthrough_routes` on the key or team.** Add `/fal_ai` to `allowed_passthrough_routes` on keys or teams that use it. See [PR #56050](https://github.com/BerriAI/litellm/pull/56050).

**Changed `model_max_budget` on `/user/update`, `/user/bulk_update` and `/customer/new` to require an enterprise license.** Add an enterprise license or stop sending `model_max_budget` to `/user/update`, `/user/bulk_update` and `/customer/new`. See [PR #56058](https://github.com/BerriAI/litellm/pull/56058).

**Fixed `reasoning_effort` none not disabling thinking on Claude 5 models that think by default.** Set `drop_params` on Opus 5.5, Fable and Mythos deployments if clients send `reasoning_effort: none`. See [PR #55848](https://github.com/BerriAI/litellm/pull/55848).

**Changed Azure chat to refuse unsupported reasoning `mode` objects unless `drop_params` drops them.** Remove unsupported reasoning `mode` values from Azure requests or set `drop_params`. See [PR #56418](https://github.com/BerriAI/litellm/pull/56418).

**The `proxy` extra now installs `meteorjson` in place of `orjson`, and the proxy imports `meteorjson` at startup.** A pip upgrade that leaves out the extra, such as `pip install litellm==1.114.0`, does not install `meteorjson`, so the proxy fails to start with `ModuleNotFoundError: No module named 'meteorjson'`. Upgrade with `pip install 'litellm[proxy]==1.114.0'`. Docker images already include it. See [PR #57948](https://github.com/BerriAI/litellm/pull/57948).

**Changed spend tracking back to the spend queues for Python-served requests, unless `use_spend_logs_ledger: true`.** Set `use_spend_logs_ledger: true` to keep every request on the SpendLogs ledger. See [PR #58604](https://github.com/BerriAI/litellm/pull/58604).

**Team-submitted guardrails run only on requests from the team that submitted them.** Before, a guardrail that one team registered ran on every team's requests. After you upgrade, requests from other teams skip that guardrail. Set `general_settings.team_guardrails_apply_to_all_teams: true` to keep the guardrail on every team. Loaded guardrails pick up the setting at their next sync from the database. See [PR #58928](https://github.com/BerriAI/litellm/pull/58928).

**`os.environ/` references in a team-submitted guardrail's `api_key` and `api_base` stay as written.** Before, the proxy replaced them with values from its own environment, as it does for guardrails in `config.yaml`. A team guardrail that depends on such a reference now sends the literal text and its calls fail. Store the real value on the guardrail, or set `general_settings.team_guardrails_resolve_os_environ: true`. See [PR #58928](https://github.com/BerriAI/litellm/pull/58928).

**`/audit` endpoints require the proxy admin or proxy admin viewer role.** Every other role gets a 403 with `Only proxy admins can access audit logs.` Give one of the two roles to the users and keys that read audit logs. See [PR #57202](https://github.com/BerriAI/litellm/pull/57202).

**Only proxy admins can add `opted_out_global_guardrails` to a key or team.** A team admin or internal user who adds it through key or team metadata is refused. Opt-outs that already exist stay in place. Set `general_settings.allow_non_admin_guardrail_opt_outs: true` to let other roles add them again. See [PR #57158](https://github.com/BerriAI/litellm/pull/57158).

**Exact response cache entries are kept per caller.** Before, two keys that sent the same request shared one cached response. Now each key reads and writes its own entries, so expect fewer cache hits and more provider calls where many keys send identical requests. Set `exact_cache_scope: team` under `cache_params` to share entries among the keys of one team. Semantic caches do not change. See [PR #57168](https://github.com/BerriAI/litellm/pull/57168).

**Key model allowlists apply to custom auth keys when `custom_auth_run_common_checks` is on.** A custom auth key whose `models` list leaves out the requested model is refused. Add the models the key needs, or set `general_settings.custom_auth_enforce_key_models: false`. See [PR #57144](https://github.com/BerriAI/litellm/pull/57144).

**Key model allowlists and fallback checks apply to keys with a stored `config`.** Before, such a key skipped both checks. Add every model and fallback model the key calls to the key's `models` list. See [PR #57149](https://github.com/BerriAI/litellm/pull/57149).

**Project vector store allowlists apply to `/v1/rag/query` and the other vector store routes.** A project key that queries a vector store outside its project's allowlist is refused. Add the vector store to the project. See [PR #57446](https://github.com/BerriAI/litellm/pull/57446).

**stdio MCP servers with `true_passthrough` auth require a LiteLLM key.** Before, a caller reached them with no LiteLLM sign-in. A stdio server has no upstream that checks the caller, so send a LiteLLM key, or set `general_settings.mcp_stdio_true_passthrough_key_sign_in: false`. See [PR #58928](https://github.com/BerriAI/litellm/pull/58928).

**A JSON credential document sent as `api_key` needs `allow_client_side_credentials`.** A request that sends a JSON object as `api_key` in the body or in a forwarded `x-api-key` header is refused. Set `general_settings.allow_client_side_credentials: true` to accept these documents. The setting is proxy-wide and also permits other credential and endpoint overrides from clients. See [PR #58928](https://github.com/BerriAI/litellm/pull/58928).

**Pass-through endpoints honor every `auth` value the management API accepts.** Before, only the boolean `auth: true` turned on the LiteLLM key check. An endpoint stored with a value such as `auth: "true"` or `auth: 1` now requires a key. Send a LiteLLM key, or set `auth: false` on endpoints that must stay open. See [PR #58928](https://github.com/BerriAI/litellm/pull/58928).

**MCP servers named next to a toolset on `/v1/responses` are limited to servers the key already holds.** Before, a server named in the request was added even when the key had no grant for it. Grant the server or its access group to the key. See [PR #58928](https://github.com/BerriAI/litellm/pull/58928).

**Team guardrail registration refuses an `api_base` that resolves to a private, loopback or link-local address.** Before, the proxy accepted any `api_base`. Now registration returns 400 for these hosts. To allow a trusted internal host, add it to `general_settings.user_url_allowed_hosts`. See [PR #58928](https://github.com/BerriAI/litellm/pull/58928).

**`x-mcp-debug-outbound-url` shows only the upstream scheme, host and port.** Stop reading the path, query or credentials from this header. See [PR #56446](https://github.com/BerriAI/litellm/pull/56446).

:::

## Key Highlights

- **Cost tracking and pricing**: added reconciliation of recorded spend against provider bills for OpenAI, Bedrock, Azure and Vertex AI - [PR #55259](https://github.com/BerriAI/litellm/pull/55259)
- **Routing and fallbacks**: added `stream_ttft_timeout` to bound time to first streamed output and trigger fallbacks - [PR #55735](https://github.com/BerriAI/litellm/pull/55735)
- **Agents**: added Okta application bindings to the dashboard agent detail view - [PR #53606](https://github.com/BerriAI/litellm/pull/53606), [PR #53607](https://github.com/BerriAI/litellm/pull/53607), [PR #53609](https://github.com/BerriAI/litellm/pull/53609), [PR #53613](https://github.com/BerriAI/litellm/pull/53613), [PR #53615](https://github.com/BerriAI/litellm/pull/53615)
- **Other providers**: added Lyceum as a built-in OpenAI-compatible provider with cost logging - [PR #55796](https://github.com/BerriAI/litellm/pull/55796)
- **Performance**: fixed proxy pods exhausting Postgres connections by draining spend deliveries all at once, broken since v1.111.0 - [PR #56511](https://github.com/BerriAI/litellm/pull/56511)
- **Other**: fixed `Bad file descriptor` 500 `Connection error` on healthy requests under timeout load by requiring uvloop 0.23.0 - [PR #54887](https://github.com/BerriAI/litellm/pull/54887)
- **Routing and fallbacks**: fixed fallbacks not being tried for requests that use a `model_group_alias` - [PR #55818](https://github.com/BerriAI/litellm/pull/55818)
- **Logging and observability**: fixed Langfuse OTel v2 root observations logging raw prompts and replies despite redaction and `mask_input`, broken since v1.101.0 - [PR #55716](https://github.com/BerriAI/litellm/pull/55716)
- **Keys, teams and auth**: fixed the cached master key carrying one end user's budget and rate limits to later end users - [PR #56015](https://github.com/BerriAI/litellm/pull/56015)

## Included after the v1.114.0-rc.1 cut

- **Deployment:** Added safer rolling upgrades: migrations that drop or swap keys wait until every pod has been on the new version an hour (rc.2) - [PR #57621](https://github.com/BerriAI/litellm/pull/57621)
- **Deployment:** Fixed the daily team spend key widened in v1.114.0-dev.2, which now returns to seven columns on its own after upgrade (rc.2) - [PR #57678](https://github.com/BerriAI/litellm/pull/57678)
- **Other providers:** Fixed Fireworks router spend logs: they now show the served model, not `auto`, and the cost Fireworks reports (rc.2) - [PR #57642](https://github.com/BerriAI/litellm/pull/57642)
- **Messages API:** Fixed `/v1/messages` streams billing only output tokens when the final usage sends input and cache counts as null or 0, broken since v1.113.0-rc.1 (rc.3) - [PR #57279](https://github.com/BerriAI/litellm/pull/57279)
- **MCP:** Improved `tools/list` speed, which added up to about a second per listing with many servers and tools (rc.3) - [PR #56880](https://github.com/BerriAI/litellm/pull/56880)
- **Deployment:** Changed the `proxy` extra to install `meteorjson` in place of `orjson` (rc.3) - [PR #57948](https://github.com/BerriAI/litellm/pull/57948)
- **Vector stores:** Fixed project vector store allowlists not applying to `/v1/rag/query` and other vector store routes - [PR #57446](https://github.com/BerriAI/litellm/pull/57446)
- **MCP:** Fixed MCP bridge grants being sealed outside the FIPS provider when `fips_mode` is on - [PR #57979](https://github.com/BerriAI/litellm/pull/57979)
- **Guardrails:** Changed adding `opted_out_global_guardrails` to keys and teams to proxy admins only - [PR #57158](https://github.com/BerriAI/litellm/pull/57158)
- **Caching:** Fixed Azure Redis with a client ID not using AKS Workload Identity, so workers missed each other's keys - [PR #58394](https://github.com/BerriAI/litellm/pull/58394)
- **Caching:** Changed exact response cache entries to be kept per caller instead of shared across callers - [PR #57168](https://github.com/BerriAI/litellm/pull/57168)
- **Cost tracking and pricing:** Fixed `use_spend_logs_ledger: false` still running the spend delivery drain and retries on every flush - [PR #58203](https://github.com/BerriAI/litellm/pull/58203)
- **Cost tracking and pricing:** Changed spend tracking back to the spend queues for Python-served requests, unless `use_spend_logs_ledger: true` - [PR #58604](https://github.com/BerriAI/litellm/pull/58604)
- **Cost tracking and pricing:** Changed spend ledger deliveries to drain from one leader pod, with `LITELLM_ACCOUNTING_DELIVERY_ENABLED` to opt out - [PR #58244](https://github.com/BerriAI/litellm/pull/58244)
- **Keys, teams and auth:** Fixed invite links staying usable after `expires_at` until UTC midnight - [PR #56445](https://github.com/BerriAI/litellm/pull/56445)
- **Keys, teams and auth:** Fixed team admins seeing every team of a user on `GET /v2/user/info` instead of only shared teams - [PR #56447](https://github.com/BerriAI/litellm/pull/56447)
- **Keys, teams and auth:** Fixed 401 on new virtual keys and startup failures behind transaction poolers like PgBouncer, broken since v1.112.0 - [PR #56466](https://github.com/BerriAI/litellm/pull/56466), [PR #58069](https://github.com/BerriAI/litellm/pull/58069)
- **Keys, teams and auth:** Fixed key model allowlists not applying to custom auth keys when `custom_auth_run_common_checks` is on - [PR #57144](https://github.com/BerriAI/litellm/pull/57144)
- **Keys, teams and auth:** Fixed internal users who sign in through OAuth2 Proxy getting no role on role-scoped routes - [PR #57147](https://github.com/BerriAI/litellm/pull/57147)
- **Keys, teams and auth:** Fixed keys with a stored `config` skipping key model and fallback checks - [PR #57149](https://github.com/BerriAI/litellm/pull/57149)
- **Keys, teams and auth:** Fixed org admins being able to delete proxy admin accounts through `/user/delete` and bulk delete - [PR #57155](https://github.com/BerriAI/litellm/pull/57155)
- **Keys, teams and auth:** Fixed `/token` accepting gateway authorization codes that were minted for another purpose - [PR #57187](https://github.com/BerriAI/litellm/pull/57187)
- **Keys, teams and auth:** Fixed `/user/info` returning stored team callback settings in its team rows - [PR #57445](https://github.com/BerriAI/litellm/pull/57445)
- **Keys, teams and auth:** Fixed personal keys with no model list showing the whole model catalog instead of the owner's models - [PR #57447](https://github.com/BerriAI/litellm/pull/57447)
- **Keys, teams and auth:** Fixed key and team access settings applying unevenly to MCP tool selection, pass-through and team guardrails - [PR #58930](https://github.com/BerriAI/litellm/pull/58930)
- **Keys, teams and auth:** Changed `/audit` endpoints to require the proxy admin or proxy admin viewer role - [PR #57202](https://github.com/BerriAI/litellm/pull/57202)
- **Guardrails:** Changed team-submitted guardrails to run only on their own team's requests, set `team_guardrails_apply_to_all_teams: true` for every team - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **Guardrails:** Changed team-submitted guardrails to keep `os.environ/` references as written, set `team_guardrails_resolve_os_environ: true` to resolve them - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **Guardrails:** Changed team guardrail registration to refuse an `api_base` that resolves to a private, loopback or link-local address - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **MCP:** Changed stdio MCP servers with `true_passthrough` auth to require a LiteLLM key - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **MCP:** Fixed `/v1/responses` adding MCP servers the key does not hold when the request names them next to a toolset - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **Pass-through:** Fixed pass-through endpoints stored with `auth: "true"` or `auth: 1` being served without a LiteLLM key - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **Pass-through:** Fixed Langfuse pass-through following redirects to hosts the outbound URL check refuses, when the caller selects the Langfuse host - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **Keys, teams and auth:** Changed JSON credential documents sent as `api_key` to require `allow_client_side_credentials: true` - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **Keys, teams and auth:** Fixed users creating keys for other users when Python runs in optimized mode (`python -O`) - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **Deployment:** Fixed the FIPS image decrypting the Redis TLS client key outside the AWS-LC FIPS module - [PR #55972](https://github.com/BerriAI/litellm/pull/55972)
- **Deployment:** Fixed the native database pool ignoring `connect_timeout` and `database_connect_timeout` - [PR #56443](https://github.com/BerriAI/litellm/pull/56443)
- **Deployment:** Fixed Moyai connect codes being signed outside the FIPS provider in the FIPS image - [PR #56918](https://github.com/BerriAI/litellm/pull/56918)
- **Deployment:** Fixed session affinity and `prompt_cache_alerts` failing on the FIPS image - [PR #57098](https://github.com/BerriAI/litellm/pull/57098), [PR #57099](https://github.com/BerriAI/litellm/pull/57099), [PR #57692](https://github.com/BerriAI/litellm/pull/57692)
- **Deployment:** Fixed AWS SigV4 signing running outside the FIPS module when `fips_mode` is on - [PR #57376](https://github.com/BerriAI/litellm/pull/57376), [PR #57378](https://github.com/BerriAI/litellm/pull/57378)
- **Deployment:** Changed startup to fail when the Rust database pool cannot connect, instead of serving 503 on key requests - [PR #56427](https://github.com/BerriAI/litellm/pull/56427)
- **Deployment:** Changed FIPS image session and MCP state tokens to the FIPS provider, so users sign in again after upgrading - [PR #58189](https://github.com/BerriAI/litellm/pull/58189)
- **Deployment:** Changed `fips_mode` to turn on with the FIPS image itself instead of a setting - [PR #58285](https://github.com/BerriAI/litellm/pull/58285)
- **Performance:** Fixed memory growth from legacy loggers collecting a finalizer on every request - [PR #58121](https://github.com/BerriAI/litellm/pull/58121)
- **Performance:** Improved spend delivery retries with an index for due retries and separate claim lanes - [PR #54530](https://github.com/BerriAI/litellm/pull/54530)

The rc.2 changes add database migrations. A new column records the newest migration each pod has shipped, and one destructive migration puts the daily team spend unique key back to seven columns. The destructive migration waits until every pod has been on this version for an hour, then locks `LiteLLM_DailyTeamSpend` while it merges and reindexes, so spend writes wait behind it for a short time. On a database that never ran `v1.114.0-dev.2` it changes nothing.

## New Models / Updated Models

### Amazon Bedrock

- Added Amazon Ergo-1.0 on Bedrock to the cost map for global and us inference profiles - [PR #55517](https://github.com/BerriAI/litellm/pull/55517)
- Added Bedrock Daybreak Blue GPT-6 Sol and Luna to the cost map - [PR #55551](https://github.com/BerriAI/litellm/pull/55551)
- Added Bedrock `openai.gpt-6-cyber` with pricing for us, global and Mantle rows - [PR #55594](https://github.com/BerriAI/litellm/pull/55594)
- Added a warning when a Bedrock application inference profile ARN has no `base_model` and logs $0 spend - [PR #55634](https://github.com/BerriAI/litellm/pull/55634)
- Improved the thinking 400 for an inference profile ARN without `base_model` to name `base_model` - [PR #53487](https://github.com/BerriAI/litellm/pull/53487)
- Changed GovCloud Opus 5 and Opus 4.8 profiles to use native structured output for `json_schema` requests - [PR #55864](https://github.com/BerriAI/litellm/pull/55864)
- Fixed Bedrock refusing unsupported `service_tier` values even when `drop_params` is set - [PR #48860](https://github.com/BerriAI/litellm/pull/48860)
- Fixed under-billed spend on interrupted Bedrock `/v1/chat/completions` streams - [PR #54542](https://github.com/BerriAI/litellm/pull/54542)
- Fixed S3 Vectors knowledge base hits sharing one filename, and `file_id` is now the file uri - [PR #54575](https://github.com/BerriAI/litellm/pull/54575)
- Fixed Bedrock GovCloud prices for `gpt-5.6-luna`, `gpt-5.6-terra` and `gpt-5.4` to match AWS model cards - [PR #55326](https://github.com/BerriAI/litellm/pull/55326)
- Fixed 400 from Bedrock Converse when sending `extra_body` - [PR #55398](https://github.com/BerriAI/litellm/pull/55398)
- Fixed Bedrock Converse stripping `null` values from tool schemas on chat, Responses and `/v1/messages`, broken since v1.80.10 - [PR #55598](https://github.com/BerriAI/litellm/pull/55598)
- Fixed `/v1/messages` stripping `cache_control` for Bedrock Nova models - [PR #55813](https://github.com/BerriAI/litellm/pull/55813)
- Fixed native Llama streams losing token counts and reporting the wrong finish reason - [PR #55890](https://github.com/BerriAI/litellm/pull/55890)
- Fixed `bedrock/openai/<model>` streaming returning empty deltas and zero usage - [PR #56149](https://github.com/BerriAI/litellm/pull/56149)
- Fixed get, cancel and delete of stored Responses on Bedrock Runtime and Mantle - [PR #56150](https://github.com/BerriAI/litellm/pull/56150)
- Fixed Bedrock flex and priority tier requests billing at the standard rate for 117 models - [PR #56374](https://github.com/BerriAI/litellm/pull/56374)
- Fixed token counts on `bedrock/mantle/` models sending a failing request first and 404 or 400 on Mantle deployments - [PR #56414](https://github.com/BerriAI/litellm/pull/56414)
- Fixed 400 `missing field messages` on Bedrock Invoke for Qwen3 and newer Mistral models - [PR #56664](https://github.com/BerriAI/litellm/pull/56664)
- Fixed `bedrock/invoke` Mistral Large 2407 and Pixtral Large streams returning no text or usage - [PR #56670](https://github.com/BerriAI/litellm/pull/56670)

### Anthropic

- Changed `claude-opus-4-8` to drop `speed=fast` with `drop_params` since Anthropic removed fast mode - [PR #55288](https://github.com/BerriAI/litellm/pull/55288)
- Fixed spend being charged for Anthropic refusals that Anthropic does not bill - [PR #54722](https://github.com/BerriAI/litellm/pull/54722)
- Fixed silent removal of unpaired advisor blocks under `drop_params` and slower history stripping - [PR #55260](https://github.com/BerriAI/litellm/pull/55260)
- Fixed `drop_params` not stripping per-message `output_config.effort` on Claude models that reject it - [PR #55803](https://github.com/BerriAI/litellm/pull/55803)
- Fixed `reasoning_effort` none not disabling thinking on Claude 5 models that think by default - [PR #55848](https://github.com/BerriAI/litellm/pull/55848)
- Fixed `reasoning_effort` `xhigh` being rejected on Claude 5+ models newer than the cost map - [PR #55880](https://github.com/BerriAI/litellm/pull/55880)
- Fixed Anthropic 400 when `thinking` is dropped but `clear_thinking_20251015` is kept - [PR #55928](https://github.com/BerriAI/litellm/pull/55928)
- Fixed refusals from pass-through hosts other than `api.anthropic.com` being logged at $0 - [PR #55941](https://github.com/BerriAI/litellm/pull/55941)

### Azure

- Changed Azure chat to prefer deployment Entra credentials over ambient keys, with API key optional for Foundry - [PR #55821](https://github.com/BerriAI/litellm/pull/55821)
- Changed Azure chat to refuse unsupported reasoning `mode` objects unless `drop_params` drops them - [PR #56418](https://github.com/BerriAI/litellm/pull/56418)
- Fixed 400 for `reasoning_effort: none` on `azure/gpt-6.1-terra` - [PR #55750](https://github.com/BerriAI/litellm/pull/55750)
- Fixed 500 on Azure file and fine-tuning calls that use config Entra ID credentials - [PR #55908](https://github.com/BerriAI/litellm/pull/55908)
- Fixed `azure_ai` deprecation dates for `DeepSeek-V4-Flash-0731` and four Cohere rows - [PR #56098](https://github.com/BerriAI/litellm/pull/56098)
- Fixed by-id response calls on Azure AI Claude returning an id format error instead of a not supported error, broken since v1.103.2 - [PR #56146](https://github.com/BerriAI/litellm/pull/56146)
- Fixed Azure MAI image edits returning 400 when the request sends `n=1` - [PR #56148](https://github.com/BerriAI/litellm/pull/56148)

### Gemini and Vertex AI

- Added cost tracking for `gemini/gemini-4-live` and `gemini/gemini-4-live-translate` - [PR #55746](https://github.com/BerriAI/litellm/pull/55746)
- Added cost tracking for `vertex_ai/deepseek-ai/deepseek-v4.1-flash-1017-maas` - [PR #55747](https://github.com/BerriAI/litellm/pull/55747)
- Added `usage.cost` to completed Google Interactions status reads on `GET /v1beta/interactions/{id}` - [PR #56090](https://github.com/BerriAI/litellm/pull/56090)
- Added word timestamps, speakers and duration for `vertex_ai/gemini-3.5-transcribe` - [PR #56147](https://github.com/BerriAI/litellm/pull/56147)
- Improved Vertex batch upload errors to list every key and nesting level BigQuery cannot load - [PR #55319](https://github.com/BerriAI/litellm/pull/55319)
- Changed `gemini/gemini-4-argon` and `gemini/gemini-4-carbon` to the December 2026 prices, double the earlier rates - [PR #55276](https://github.com/BerriAI/litellm/pull/55276), [PR #55357](https://github.com/BerriAI/litellm/pull/55357), [PR #55358](https://github.com/BerriAI/litellm/pull/55358)
- Fixed Vertex `gemini-3.5-transcribe-live` realtime sessions closing with 1007 on audio-first clients - [PR #54657](https://github.com/BerriAI/litellm/pull/54657)
- Fixed streamed Vertex and Gemini Interactions pass-through calls logging 0 tokens and $0 spend - [PR #55217](https://github.com/BerriAI/litellm/pull/55217)
- Fixed `/model_group/info` returning null `supported_reasoning_efforts` for Gemini 2.5 and 3.x models - [PR #55246](https://github.com/BerriAI/litellm/pull/55246)
- Fixed Gemini audio and video slice fields being dropped on chat completions and Responses calls - [PR #55283](https://github.com/BerriAI/litellm/pull/55283)
- Fixed Discovery Engine rank pass-through calls recording zero spend - [PR #55284](https://github.com/BerriAI/litellm/pull/55284)
- Fixed Vertex Gemini batch rows failing on `json_schema` `anyOf` branches with different keys - [PR #55294](https://github.com/BerriAI/litellm/pull/55294)
- Fixed background Interactions pass-through calls logging $0 by billing them to the key that created them - [PR #55311](https://github.com/BerriAI/litellm/pull/55311)
- Fixed failed Vertex batches returning `errors: null` instead of the job error - [PR #55340](https://github.com/BerriAI/litellm/pull/55340)
- Fixed Gemini image generation rejecting native `b64_json` and returning null image render settings - [PR #55388](https://github.com/BerriAI/litellm/pull/55388)
- Fixed Vertex `responseId` missing from streamed `/v1/messages` and `:streamGenerateContent` request logs - [PR #55577](https://github.com/BerriAI/litellm/pull/55577)
- Fixed Vertex pass-through Lyria music calls logging $0 spend - [PR #55825](https://github.com/BerriAI/litellm/pull/55825)
- Fixed `KeyError: 'args'` on Vertex Gemini streams with `streamFunctionCallArguments` - [PR #55886](https://github.com/BerriAI/litellm/pull/55886)
- Fixed `max_output_tokens` on Vertex `deepseek-v4.1-flash` MaaS rows being higher than Vertex accepts - [PR #56042](https://github.com/BerriAI/litellm/pull/56042)
- Fixed interaction poll requests sending Gemini or Vertex credentials to hosts other than the provider's own - [PR #56049](https://github.com/BerriAI/litellm/pull/56049)
- Fixed `500 APIConnectionError: 'choices'` when a Vertex MaaS model answers HTTP 200 with an error body - [PR #56093](https://github.com/BerriAI/litellm/pull/56093)
- Fixed `enable_pre_call_checks` rejecting valid Gemini tool conversations over `tool_call_id` thought signatures - [PR #56178](https://github.com/BerriAI/litellm/pull/56178)
- Fixed `gemini-omni-1.1-flash` video output being overbilled by about 45%, now priced at Omni 1.2 rates - [PR #56179](https://github.com/BerriAI/litellm/pull/56179)
- Fixed native Vertex Live transcription not being billed when Vertex omits usage - [PR #56315](https://github.com/BerriAI/litellm/pull/56315)
- Fixed text input tokens on `vertex_ai/gemini-3.5-transcribe` being billed at $0 - [PR #56330](https://github.com/BerriAI/litellm/pull/56330)
- Fixed Vertex Claude `/v1/messages` follow-up turns re-billing prompt cache writes - [PR #56544](https://github.com/BerriAI/litellm/pull/56544)
- Fixed `/v1/audio/speech` ignoring `instructions` for Gemini TTS models - [PR #56592](https://github.com/BerriAI/litellm/pull/56592)
- Removed Imagen image generation support, since Google has retired the models - [PR #55892](https://github.com/BerriAI/litellm/pull/55892)

### OpenAI

- Fixed 400 on `/v1/chat/completions` for reasoning-only assistant messages sent with no `content` - [PR #55539](https://github.com/BerriAI/litellm/pull/55539), [PR #55615](https://github.com/BerriAI/litellm/pull/55615)
- Fixed `gpt-6-cyber` cache writes above 272K input tokens being billed at the short context rate - [PR #55847](https://github.com/BerriAI/litellm/pull/55847)
- Fixed OpenAI wildcard model discovery ignoring `check_provider_endpoint`, gateway subpaths and `OPENAI_BASE_URL` - [PR #55863](https://github.com/BerriAI/litellm/pull/55863)

### Other providers

- Added forwarding of Copilot-supported `anthropic-beta` headers to `github_copilot` on `/v1/messages` - [PR #54099](https://github.com/BerriAI/litellm/pull/54099)
- Added Fireworks Inkling 2 Mini pricing so requests are no longer logged at $0 spend - [PR #55170](https://github.com/BerriAI/litellm/pull/55170)
- Added Fal `bytedance/seed-audio-1.5/video-translation` pricing at $0.90 per minute of video - [PR #55206](https://github.com/BerriAI/litellm/pull/55206)
- Added Replicate `prunaai/p-video-2-pro-lipsync` pricing - [PR #55354](https://github.com/BerriAI/litellm/pull/55354)
- Added `reasoning_content` support for SAP messages - [PR #55404](https://github.com/BerriAI/litellm/pull/55404)
- Added Gnani Timbre text to speech models `gnani/timbre-v3.0` and `gnani/timbre-v2.5` on `/v1/audio/speech` - [PR #55586](https://github.com/BerriAI/litellm/pull/55586)
- Added structured output support flag for `huawei_maas/deepseek-v4.1-flash-1017` - [PR #55620](https://github.com/BerriAI/litellm/pull/55620)
- Added Lyceum as a built-in OpenAI-compatible provider with cost logging - [PR #55796](https://github.com/BerriAI/litellm/pull/55796)
- Added Mistral `mistral/zai-glm-5-4` pricing so spend is tracked and `reasoning_effort` is accepted - [PR #55797](https://github.com/BerriAI/litellm/pull/55797)
- Added Runway `runwayml/eleven_v4_turbo` text to speech pricing - [PR #55808](https://github.com/BerriAI/litellm/pull/55808)
- Added mode, limits and capability flags for `nvidia_nim/thinkingmachines/inkling-2-small` - [PR #55859](https://github.com/BerriAI/litellm/pull/55859)
- Added `together_ai/stepfun-ai/Step-5` pricing and exact `together_ai/tencent/Hy4` prices - [PR #55860](https://github.com/BerriAI/litellm/pull/55860)
- Added Zoom Scribe speech-to-text on `/v1/audio/transcriptions` - [PR #55885](https://github.com/BerriAI/litellm/pull/55885)
- Added `/fal_ai` pricing for Tripo, Meshy and Hunyuan 3D models from fal's billable units - [PR #55888](https://github.com/BerriAI/litellm/pull/55888)
- Added Seltz as a search provider for `search()` and `search_tools` - [PR #55925](https://github.com/BerriAI/litellm/pull/55925)
- Added Fal FLUX 3.1 Image and FLUX 3.1 Image Fast pricing - [PR #56080](https://github.com/BerriAI/litellm/pull/56080)
- Added Cloudflare Workers AI image generation on `/v1/images/generations` - [PR #56145](https://github.com/BerriAI/litellm/pull/56145)
- Changed Together cost map entries for five models now served only on dedicated endpoints - [PR #54618](https://github.com/BerriAI/litellm/pull/54618)
- Changed W&B `DeepSeek-V4.1-Flash` output price to $0.59 per 1M tokens - [PR #56129](https://github.com/BerriAI/litellm/pull/56129)
- Fixed ElevenLabs transcription failing with 400 when sending `keyterms` or other list params - [PR #53374](https://github.com/BerriAI/litellm/pull/53374)
- Fixed 400 on per-user GitHub Copilot models in responses mode through the Responses bridge - [PR #54093](https://github.com/BerriAI/litellm/pull/54093)
- Fixed GitHub Copilot ignoring system instructions sent as text blocks by sending text-only ones as one string - [PR #54094](https://github.com/BerriAI/litellm/pull/54094)
- Fixed GitHub Copilot prompt cache read and write counts missing from usage - [PR #54096](https://github.com/BerriAI/litellm/pull/54096)
- Fixed GitHub Copilot Chat rejecting the Artifact tool's Unicode regex patterns - [PR #54103](https://github.com/BerriAI/litellm/pull/54103)
- Fixed Cohere v2 chat returning 422 on tools with `strict` and on replayed tool call `index` - [PR #55254](https://github.com/BerriAI/litellm/pull/55254)
- Fixed Baseten `baseten-bison-latest` input limit, now 135168 tokens instead of 32768 - [PR #55267](https://github.com/BerriAI/litellm/pull/55267)
- Fixed Perplexity agent models rejecting chat tools and `web_search_options` with 400 - [PR #55310](https://github.com/BerriAI/litellm/pull/55310)
- Fixed `runwayml/kling_4` pricing to the list rate now that the Runway promo has ended - [PR #55355](https://github.com/BerriAI/litellm/pull/55355)
- Fixed `hosted_vllm` rerank requests always costing $0 - [PR #55433](https://github.com/BerriAI/litellm/pull/55433)
- Fixed 404 on OpenRouter image-only models for image generation and image edit - [PR #55627](https://github.com/BerriAI/litellm/pull/55627)
- Fixed `github_copilot` token limits reporting 200k when Copilot accepts about 1M - [PR #55765](https://github.com/BerriAI/litellm/pull/55765)
- Fixed replaying Ollama tool calls with glued JSON arguments failing with 500 or 400 - [PR #55781](https://github.com/BerriAI/litellm/pull/55781)
- Fixed Perplexity 400 on assistant messages with empty `content` - [PR #55841](https://github.com/BerriAI/litellm/pull/55841)
- Fixed `databricks/system.ai.kimi-k3` being tracked at $0 by adding its prices - [PR #55861](https://github.com/BerriAI/litellm/pull/55861)
- Fixed 500 on async `stream: true` calls to `aiohttp_openai/` models, broken since v1.57.2 - [PR #55876](https://github.com/BerriAI/litellm/pull/55876)
- Fixed Mistral `model_length` stops returning `finish_reason` `stop` instead of `length` - [PR #55998](https://github.com/BerriAI/litellm/pull/55998)
- Fixed DeepInfra rerank requests with a token price recording $0 spend - [PR #56115](https://github.com/BerriAI/litellm/pull/56115)
- Fixed Baseten `GLM-5.4` cached input price to $0.18 per 1M tokens - [PR #56199](https://github.com/BerriAI/litellm/pull/56199)
- Fixed Moonshot Kimi K3 `tool_choice` so named and `required` choices force a tool call - [PR #56335](https://github.com/BerriAI/litellm/pull/56335)
- Fixed GitHub Copilot shared login stalling every request on a worker when GitHub is slow, broken since v1.110.0 - [PR #56338](https://github.com/BerriAI/litellm/pull/56338)
- Fixed `/mistral` pass-through dropping client `metadata` on chat completions - [PR #56520](https://github.com/BerriAI/litellm/pull/56520)
- Fixed hosted vLLM per-request `metrics` missing from the final streamed usage chunk - [PR #56535](https://github.com/BerriAI/litellm/pull/56535)
- Fixed streamed Snowflake chat models reporting estimated tokens instead of the usage Snowflake returns - [PR #56541](https://github.com/BerriAI/litellm/pull/56541)
- Fixed retired ai& DeepSeek V4 Pro and Qwen3.6 27B models missing from `/model/deprecations` - [PR #56600](https://github.com/BerriAI/litellm/pull/56600)

## LLM API Endpoints

### Responses API

- Changed `background: true` on bridged chat completions to be rejected unless the provider streams it live - [PR #54357](https://github.com/BerriAI/litellm/pull/54357)
- Changed `previous_response_id` follow-ups on redacted sessions to return 400 instead of dropping earlier turns - [PR #54636](https://github.com/BerriAI/litellm/pull/54636)
- Changed bridged `/v1/responses` to return 400 for a message without a `role` instead of treating it as a user turn - [PR #56421](https://github.com/BerriAI/litellm/pull/56421)
- Fixed `/v1/responses` logs dropping `function_call` and `function_call_output` input items - [PR #54253](https://github.com/BerriAI/litellm/pull/54253)
- Fixed Responses and realtime turns not being refused over TPM on the legacy limiter - [PR #55315](https://github.com/BerriAI/litellm/pull/55315)
- Fixed 400 on `/v1/responses` follow-ups after a Claude web search turn - [PR #55327](https://github.com/BerriAI/litellm/pull/55327)
- Fixed Responses WebSocket turns not charging or enforcing the team PTU share - [PR #55339](https://github.com/BerriAI/litellm/pull/55339)
- Fixed 500 `got multiple values for keyword argument` on bridged `/v1/responses` with extra body fields - [PR #55348](https://github.com/BerriAI/litellm/pull/55348)
- Fixed 400 on Codex heartbeats with no call id when routed to Claude - [PR #55369](https://github.com/BerriAI/litellm/pull/55369)
- Fixed null call id and `stream` on streamed pass-through `/v1/responses` logs, broken since v1.98.0 - [PR #55468](https://github.com/BerriAI/litellm/pull/55468)
- Fixed 400 when replaying Gemini tool calls with thought signatures to OpenAI, Azure or Bedrock Mantle - [PR #55725](https://github.com/BerriAI/litellm/pull/55725)
- Fixed `usage.speed` being dropped on `/v1/responses` bridged to chat providers - [PR #55767](https://github.com/BerriAI/litellm/pull/55767)
- Fixed `usage.cost` being null on non-streaming `/v1/responses` - [PR #55845](https://github.com/BerriAI/litellm/pull/55845)
- Fixed Codex missing `web_search` on stock GPT entries by disabling `use_responses_lite` - [PR #55913](https://github.com/BerriAI/litellm/pull/55913)
- Fixed `reasoning.effort` being refused for Router deployments of custom `openai/<id>` models - [PR #56048](https://github.com/BerriAI/litellm/pull/56048)
- Fixed `/v1/responses` 400 `invalid_encrypted_content` by resending once without encrypted reasoning - [PR #56096](https://github.com/BerriAI/litellm/pull/56096)
- Fixed `health_check_max_tokens` being ignored by `mode: responses` health checks - [PR #56384](https://github.com/BerriAI/litellm/pull/56384)

### Chat Completions

- Added a warning log when `drop_params: true` drops unsupported params - [PR #55906](https://github.com/BerriAI/litellm/pull/55906)
- Changed flat backend error bodies to relay a plain `error.message`, `error.param` and the backend's own `type` - [PR #55166](https://github.com/BerriAI/litellm/pull/55166)
- Changed opencode requests to default `drop_params` on instead of returning a 400 - [PR #55912](https://github.com/BerriAI/litellm/pull/55912)
- Fixed 500 on unknown chat content part types or wrong-typed completions `prompt`, which now return 400 - [PR #55003](https://github.com/BerriAI/litellm/pull/55003)
- Fixed 500 on `/v1/completions` with `response_format` or `tools` for vLLM and Azure text models - [PR #55158](https://github.com/BerriAI/litellm/pull/55158)
- Fixed 422 from strict Responses backends when a chat tool result is a plain string - [PR #55224](https://github.com/BerriAI/litellm/pull/55224)
- Fixed JSON integers beyond 64 bits being rounded in request bodies, so the exact digits reach the provider - [PR #55400](https://github.com/BerriAI/litellm/pull/55400)
- Fixed 500 on a non-list `messages` or `input`, which now returns 400 naming the field - [PR #56180](https://github.com/BerriAI/litellm/pull/56180)

### Anthropic Messages API

- Added gateway serving of `/v1/messages` for deployments that set `model_info.mode` to `chat` or `completion` - [PR #55457](https://github.com/BerriAI/litellm/pull/55457)
- Improved `/v1/messages` handling when `encrypted_content_affinity` is set by no longer sending all requests to Python - [PR #56233](https://github.com/BerriAI/litellm/pull/56233)
- Fixed Claude Code effort being capped by the thinking budget and made adaptive thinking with no effort use `high` - [PR #55707](https://github.com/BerriAI/litellm/pull/55707)
- Fixed 500 `'role'` on bridged `/v1/messages` for a missing or invalid role, which now returns 400 - [PR #56416](https://github.com/BerriAI/litellm/pull/56416)

### Realtime

- Added `session.reasoning.effort` on `/v1/realtime` as the Gemini Live thinking level - [PR #55869](https://github.com/BerriAI/litellm/pull/55869)
- Added `elevenlabs/scribe_v3_live` realtime transcription on `/v1/realtime` - [PR #56030](https://github.com/BerriAI/litellm/pull/56030)

### Images, audio and embeddings

- Fixed OpenAI per-character speech spend ignoring whitespace characters - [PR #53297](https://github.com/BerriAI/litellm/pull/53297)
- Fixed 400 on `b64_json` for Gemini and Vertex image edits, and Bedrock and Azure AI FLUX image generation - [PR #55855](https://github.com/BerriAI/litellm/pull/55855)

### Batches and files

- Added `batch_enqueued_token_limit` in `model_info` to share one batch token budget per model across callers - [PR #55618](https://github.com/BerriAI/litellm/pull/55618)
- Changed `POST /v1/batches` to return 403 for an `input_file_id` that another key or team uploaded - [PR #55617](https://github.com/BerriAI/litellm/pull/55617)
- Fixed Bedrock file reads failing for uploads approved through teams - [PR #55529](https://github.com/BerriAI/litellm/pull/55529)
- Fixed `track_unmanaged_batch_cost` billing whoever checks a finished unmanaged batch instead of its creator - [PR #55632](https://github.com/BerriAI/litellm/pull/55632)
- Fixed `POST /openai/batches` and Azure batch routes accepting another caller's `input_file_id` - [PR #56047](https://github.com/BerriAI/litellm/pull/56047)
- Fixed 422 on Anthropic SDK uploads to `/anthropic/v1/files` that send no `purpose` - [PR #56166](https://github.com/BerriAI/litellm/pull/56166)
- Fixed batch input file ownership checks being skipped on Azure model group pass-through routes - [PR #56296](https://github.com/BerriAI/litellm/pull/56296)

### Count tokens

- Fixed `/utils/token_counter` returning 400 on `input_audio` content blocks - [PR #55862](https://github.com/BerriAI/litellm/pull/55862)
- Fixed xAI grok token counts using OpenAI's tokenizer - [PR #56661](https://github.com/BerriAI/litellm/pull/56661)

## Management Endpoints / UI

### Admin UI

- Added a [BETA] Enable Moyai admin setting to hide Moyai - [PR #49976](https://github.com/BerriAI/litellm/pull/49976)
- Added a typed confirmation before removing an organization member - [PR #54943](https://github.com/BerriAI/litellm/pull/54943)
- Added a search box and provider filter to the LLM Credentials tab - [PR #55002](https://github.com/BerriAI/litellm/pull/55002)
- Added a Prompt Caching tab to the Usage page comparing cache hit rates across models - [PR #55251](https://github.com/BerriAI/litellm/pull/55251)
- Added a team page action that creates a key for every member - [PR #55328](https://github.com/BerriAI/litellm/pull/55328)
- Added Okta agent identity registration and editing in the dashboard - [PR #55556](https://github.com/BerriAI/litellm/pull/55556), [PR #55557](https://github.com/BerriAI/litellm/pull/55557), [PR #55558](https://github.com/BerriAI/litellm/pull/55558)
- Added multi-select bulk actions to a team's keys table - [PR #55583](https://github.com/BerriAI/litellm/pull/55583)
- Added a Bulk add members button to the team Members tab - [PR #55612](https://github.com/BerriAI/litellm/pull/55612)
- Added per-model TPM and RPM limit editors to the key create and edit forms - [PR #56019](https://github.com/BerriAI/litellm/pull/56019)
- Added a gateway Wrapped recap shown to proxy admins after upgrade - [PR #56107](https://github.com/BerriAI/litellm/pull/56107)
- Added the selected time zone to Request Logs filters and timestamps - [PR #56575](https://github.com/BerriAI/litellm/pull/56575)
- Improved the models table to fill the page height and offer 100 rows per page - [PR #53051](https://github.com/BerriAI/litellm/pull/53051)
- Changed Budgets page text to say budgets apply to keys, customers, organizations, projects and tags - [PR #55772](https://github.com/BerriAI/litellm/pull/55772)
- Changed Create Key form to group budget and rate limit fields under collapsible sections - [PR #55826](https://github.com/BerriAI/litellm/pull/55826)
- Changed the Budgets page subheading to describe budgets as reusable templates - [PR #56339](https://github.com/BerriAI/litellm/pull/56339)
- Changed LiteLLM Wrapped to open from Home with more insights and LinkedIn and X sharing - [PR #56352](https://github.com/BerriAI/litellm/pull/56352)
- Changed Usage prompt caching alerts to link to the caching toggle and flag fewer models - [PR #56356](https://github.com/BerriAI/litellm/pull/56356)
- Fixed spend logs Cost sort for session-grouped rows to use the session total - [PR #55232](https://github.com/BerriAI/litellm/pull/55232)
- Fixed Logs queries running after the caller leaves and a blank 500 on Prisma read timeout - [PR #55366](https://github.com/BerriAI/litellm/pull/55366)
- Fixed newly created auto routers not showing in the list without a reload on multi-worker proxies - [PR #55664](https://github.com/BerriAI/litellm/pull/55664)
- Fixed budget window hint saying weekly windows reset on Sunday instead of Monday - [PR #55878](https://github.com/BerriAI/litellm/pull/55878)
- Fixed Test Connect failing with an auth error when a model has custom pricing set - [PR #55887](https://github.com/BerriAI/litellm/pull/55887)
- Fixed `GET /wrapped/summary` returning 404 on componentized deployments - [PR #56436](https://github.com/BerriAI/litellm/pull/56436)

### Keys, teams and authentication

- Added verified actor chain attribution for Okta on-behalf-of tokens and refusal of malformed actor claims - [PR #53449](https://github.com/BerriAI/litellm/pull/53449), [PR #53610](https://github.com/BerriAI/litellm/pull/53610), [PR #53611](https://github.com/BerriAI/litellm/pull/53611), [PR #53612](https://github.com/BerriAI/litellm/pull/53612), [PR #56439](https://github.com/BerriAI/litellm/pull/56439)
- Added a per-call audience override in `authorize_jwt` for per-server MCP audiences - [PR #55146](https://github.com/BerriAI/litellm/pull/55146)
- Added `budget_limits` support to the Terraform `litellm_team` resource - [PR #55240](https://github.com/BerriAI/litellm/pull/55240)
- Added `/team/key/bulk_generate` to create one key per team member - [PR #55272](https://github.com/BerriAI/litellm/pull/55272)
- Added env vars to customize the text of invitation, key creation and key rotation emails - [PR #55811](https://github.com/BerriAI/litellm/pull/55811)
- Added `soft_budget_crossed` alerts for tags and model access groups that have a `soft_budget` - [PR #56063](https://github.com/BerriAI/litellm/pull/56063)
- Added sign-in through the gateway login with a team picker and a short-lived DPoP-bound credential - [PR #56258](https://github.com/BerriAI/litellm/pull/56258)
- Added `user_role` to the gateway sign-in `/token` response - [PR #56347](https://github.com/BerriAI/litellm/pull/56347)
- Changed model-less JWT requests with only unknown teams to return 403 under `enforce_team_based_model_access` - [PR #54929](https://github.com/BerriAI/litellm/pull/54929)
- Changed `/fal_ai` pass-through to require `allowed_passthrough_routes` on the key or team - [PR #56050](https://github.com/BerriAI/litellm/pull/56050)
- Changed `model_max_budget` on `/user/update`, `/user/bulk_update` and `/customer/new` to require an enterprise license - [PR #56058](https://github.com/BerriAI/litellm/pull/56058)
- Fixed `/organization/member_delete` leaving the removed user on the organization's teams with working keys - [PR #49904](https://github.com/BerriAI/litellm/pull/49904)
- Fixed 401 on JWT requests when the IdP JWKS endpoint answers 5xx or 429 by serving stale keys - [PR #52975](https://github.com/BerriAI/litellm/pull/52975)
- Fixed key update and regenerate dropping `upperbound_key_generate_params` limits - [PR #53369](https://github.com/BerriAI/litellm/pull/53369)
- Fixed team member keys ignoring a shorter requested `duration` on `/key/generate` - [PR #54925](https://github.com/BerriAI/litellm/pull/54925)
- Fixed Entra SCIM user lookups looping on 409 and unsupported filters returning every user - [PR #55006](https://github.com/BerriAI/litellm/pull/55006)
- Fixed team missing from a roster member's user record after an IdP group push through SCIM - [PR #55109](https://github.com/BerriAI/litellm/pull/55109)
- Fixed a Postgres key lookup after every request with `custom_auth` and no alias or user id, broken since v1.92.0 - [PR #55235](https://github.com/BerriAI/litellm/pull/55235)
- Fixed 500 on team member key calls when the team has daily activity route permissions - [PR #55243](https://github.com/BerriAI/litellm/pull/55243)
- Fixed CLI and Claude Code gateway sign-in on password login and custom UI SSO handlers - [PR #55334](https://github.com/BerriAI/litellm/pull/55334)
- Fixed bulk-created users getting a default-team budget that never resets instead of the team member budget - [PR #55337](https://github.com/BerriAI/litellm/pull/55337)
- Fixed one failed budget alert destination blocking or delaying delivery to other destinations - [PR #55641](https://github.com/BerriAI/litellm/pull/55641)
- Fixed `budget_id` changes on `/organization/update` and `/project/update` and made `/tag/update` partial - [PR #55830](https://github.com/BerriAI/litellm/pull/55830)
- Fixed false `budget_exceeded` after a client leaves an unbilled stream once output started - [PR #55871](https://github.com/BerriAI/litellm/pull/55871)
- Fixed `/team/key/bulk_update` not applying the per-key permission checks of `/key/update` - [PR #55882](https://github.com/BerriAI/litellm/pull/55882)
- Fixed `fail_closed_budget_enforcement` still admitting calls on cached spend when the database is down - [PR #55883](https://github.com/BerriAI/litellm/pull/55883)
- Fixed `/user/update` resetting a custom budget when it resends the `internal_user` role - [PR #55884](https://github.com/BerriAI/litellm/pull/55884)
- Fixed members with a temp budget increase being uncapped when the team member budget is 0 or null - [PR #55938](https://github.com/BerriAI/litellm/pull/55938)
- Fixed the cached master key carrying one end user's budget and rate limits to later end users - [PR #56015](https://github.com/BerriAI/litellm/pull/56015)
- Fixed key generation accepting null values for fields listed in `required_params` - [PR #56046](https://github.com/BerriAI/litellm/pull/56046)
- Fixed scheduled budget resets clearing spend with an outdated budget after a concurrent edit - [PR #56059](https://github.com/BerriAI/litellm/pull/56059)
- Fixed `model_max_budget` on organizations, tags and projects being stored but not enforced - [PR #56069](https://github.com/BerriAI/litellm/pull/56069)
- Fixed customers on a key's `end_user_budget_id` never resetting when that budget's window closes - [PR #56074](https://github.com/BerriAI/litellm/pull/56074)
- Fixed `/project/update` budget edits changing the budget of other projects that share the same budget row - [PR #56075](https://github.com/BerriAI/litellm/pull/56075)
- Fixed budget alerts missing hard refusals, email-only setups, stale key spend and soft-budget owners - [PR #56113](https://github.com/BerriAI/litellm/pull/56113)
- Fixed `oidc_userinfo_enabled` not adding UserInfo claims to verified JWTs, which caused 403 on team mapping - [PR #56162](https://github.com/BerriAI/litellm/pull/56162)
- Fixed `/invitation/new` with the master key failing before the first Admin UI login - [PR #56238](https://github.com/BerriAI/litellm/pull/56238)
- Fixed non-admins setting `throttle_on_budget_exceeded` inside key `metadata` and on `/key/regenerate` - [PR #56304](https://github.com/BerriAI/litellm/pull/56304)
- Fixed end user default max budget not being reserved on master key requests - [PR #56314](https://github.com/BerriAI/litellm/pull/56314)
- Fixed a key's default end-user budget tier closing and resetting customers outside that key - [PR #56328](https://github.com/BerriAI/litellm/pull/56328)
- Fixed 401 on key-bound credentials when a load balancer ends TLS in front of the gateway - [PR #56378](https://github.com/BerriAI/litellm/pull/56378)
- Fixed `reject_clientside_metadata_tags` not rejecting JSON-string `metadata.tags` when `baggage` maps tags - [PR #57623](https://github.com/BerriAI/litellm/pull/57623)

### Lens

- Added Lens privacy controls for users and admins to the dashboard - [PR #56062](https://github.com/BerriAI/litellm/pull/56062), [PR #56084](https://github.com/BerriAI/litellm/pull/56084)
- Added Lens as a built-in MCP server in the MCP gateway - [PR #56100](https://github.com/BerriAI/litellm/pull/56100)
- Improved Lens by caching user privacy decisions in the auth cache before exporting telemetry - [PR #56401](https://github.com/BerriAI/litellm/pull/56401)
- Improved Lens to retry stalled connections and keep the selected page, audience, date and trace - [PR #56482](https://github.com/BerriAI/litellm/pull/56482)
- Fixed native OTLP still reaching Lens through the gateway when Lens is off for a key or team - [PR #56054](https://github.com/BerriAI/litellm/pull/56054)
- Fixed Lens privacy fallback during slow Redis and user IDs containing `/` in exclusions - [PR #56559](https://github.com/BerriAI/litellm/pull/56559)

## AI Integrations

### Guardrails

- Added image attachment to the guardrail Test Playground - [PR #55585](https://github.com/BerriAI/litellm/pull/55585)
- Fixed Presidio skipping PII in tool call arguments of request history on `/v1/chat/completions` and `/v1/messages` - [PR #55332](https://github.com/BerriAI/litellm/pull/55332)
- Fixed `JSONDecodeError` on streamed chat chunks with Azure text moderation or LLM Guard, broken since v1.81.9 - [PR #55695](https://github.com/BerriAI/litellm/pull/55695)
- Fixed guardrails skipping streamed `/a2a/{agent}` replies and A2A 1.0 text parts - [PR #55722](https://github.com/BerriAI/litellm/pull/55722)
- Fixed auto mode classifier dropping earlier user approvals and added classifier prompt and transcript settings - [PR #55757](https://github.com/BerriAI/litellm/pull/55757)
- Fixed `/v1/ocr` returning 500 when a guardrail runs with the `otel` callback, broken since v1.102.0 - [PR #55870](https://github.com/BerriAI/litellm/pull/55870)
- Fixed Lakera flagged prompts reaching the model when `category_thresholds` has no threshold for the flagged category - [PR #56108](https://github.com/BerriAI/litellm/pull/56108)
- Fixed `tool_permission` denials rebuilding Anthropic streams and losing ids, usage and `mcp_tool_use` blocks - [PR #56133](https://github.com/BerriAI/litellm/pull/56133)

### Logging and observability

- Added verified `agent_actor_chain` for delegated agent calls to spend logs - [PR #53450](https://github.com/BerriAI/litellm/pull/53450)
- Changed Datadog latency metrics to distributions and dropped the empty `HOSTNAME` tag - [PR #39494](https://github.com/BerriAI/litellm/pull/39494)
- Changed Datadog `litellm.request.total_latency` to include auth and pre-call hook time - [PR #55223](https://github.com/BerriAI/litellm/pull/55223)
- Fixed single-string `callbacks`, `success_callback` and `failure_callback` settings loading wrongly - [PR #45599](https://github.com/BerriAI/litellm/pull/45599)
- Fixed tracebacks printing as plain text with `JSON_LOGS=true` and token count errors logged on every request - [PR #54603](https://github.com/BerriAI/litellm/pull/54603)
- Fixed `routing_decision.*` Prometheus labels reading `None` and failure counters ignoring custom labels - [PR #54604](https://github.com/BerriAI/litellm/pull/54604)
- Fixed rejected `/v1/decisions`, `/v1/systemone` and `/v1/responses` calls logging placeholder or blank input - [PR #54904](https://github.com/BerriAI/litellm/pull/54904)
- Fixed `litellm_overhead_with_guardrails_latency_metric` counting pre-call guardrail time twice - [PR #55225](https://github.com/BerriAI/litellm/pull/55225)
- Fixed a spurious performance alerts ended early warning when another worker holds the run lock - [PR #55370](https://github.com/BerriAI/litellm/pull/55370)
- Fixed Langfuse OTel v2 root observations logging raw prompts and replies despite redaction and `mask_input`, broken since v1.101.0 - [PR #55716](https://github.com/BerriAI/litellm/pull/55716)
- Fixed `redact_user_api_key_info: true` being ignored for key identity on OTel v2 spans - [PR #55724](https://github.com/BerriAI/litellm/pull/55724)
- Fixed Langfuse counting request root and route spans as generations instead of spans - [PR #55726](https://github.com/BerriAI/litellm/pull/55726)
- Fixed `litellm_dynamic_limiter_borrowed_tokens` skipping the request that just settled - [PR #55846](https://github.com/BerriAI/litellm/pull/55846)
- Fixed `OTEL_METRIC_EXPORT_INTERVAL` being ignored by the OTel metric readers - [PR #55868](https://github.com/BerriAI/litellm/pull/55868)
- Fixed spend logs being lost when prefix hashes disagree with the recorded prompt token count - [PR #55877](https://github.com/BerriAI/litellm/pull/55877)
- Fixed custom request headers missing from failure callbacks for keys rate limited with an early 429, broken since v1.108.11 - [PR #56009](https://github.com/BerriAI/litellm/pull/56009)
- Fixed empty `model_group` and `model_id` in spend logs when router metadata is missing - [PR #56055](https://github.com/BerriAI/litellm/pull/56055)
- Fixed message redaction turning decisions and extraction responses into dicts that callbacks could not read - [PR #56152](https://github.com/BerriAI/litellm/pull/56152)
- Fixed false callback failure errors for interaction polls, deletes, cancels and video content downloads - [PR #56154](https://github.com/BerriAI/litellm/pull/56154)
- Fixed orphan OTel traces exported per request when `LITELLM_OTEL_EMIT_BACKGROUND_SERVICE_SPANS=false` - [PR #56239](https://github.com/BerriAI/litellm/pull/56239)
- Fixed 429 failure callbacks losing the caller's `x-litellm-trace-id` for rate limited keys, broken since v1.111.0 - [PR #56285](https://github.com/BerriAI/litellm/pull/56285)

## Spend Tracking, Budgets and Rate Limiting

### Cost tracking

- Added `gmi/tencent/hy4-flash` pricing and fixed Bedrock GovCloud Llama 3 `max_input_tokens` - [PR #55247](https://github.com/BerriAI/litellm/pull/55247)
- Added reconciliation of recorded spend against provider bills for OpenAI, Bedrock, Azure and Vertex AI - [PR #55259](https://github.com/BerriAI/litellm/pull/55259)
- Added missing Mistral, Perplexity and Jina cost map rows and corrected Fireworks, NIM, Azure and Together values - [PR #55279](https://github.com/BerriAI/litellm/pull/55279)
- Added `scheduled_pricing` so cost map prices switch on a set date without a reload - [PR #55376](https://github.com/BerriAI/litellm/pull/55376)
- Added pricing for Gemini 4 Live, Mistral and Nebius GLM-5.4 and corrected Fireworks and Together prices - [PR #55779](https://github.com/BerriAI/litellm/pull/55779)
- Added `scx-ai/GLM-5.4` and Azure `grok-4-1-fast` Data Zone prices and corrected Azure and Mistral model data - [PR #55875](https://github.com/BerriAI/litellm/pull/55875)
- Added the December 23, 2026 retirement date to `chatgpt/gpt-5.6-sol` and `chatgpt/gpt-5.6-terra` - [PR #56033](https://github.com/BerriAI/litellm/pull/56033) {/* keep-model-ids */}
- Added Databricks priority rates for 13 models and Grok promotional and long context pricing - [PR #56078](https://github.com/BerriAI/litellm/pull/56078)
- Added the 2026-12-18 retirement date to `github_copilot/mai-code-1.1-flash` - [PR #56079](https://github.com/BerriAI/litellm/pull/56079)
- Added pricing for 43 more fal 3D endpoints billed through the `/fal_ai` pass-through - [PR #56091](https://github.com/BerriAI/litellm/pull/56091)
- Added the 4K rate to `runwayml/kling_4` so 4K generations are no longer billed at the 720p rate - [PR #56286](https://github.com/BerriAI/litellm/pull/56286)
- Added `price_subscriptions_at_api_rates` to show subscription traffic spend at API rates instead of $0 - [PR #56313](https://github.com/BerriAI/litellm/pull/56313)
- Added `fal-ai/rife/exr` pricing, Realtime vision flags and Azure Government retirement dates - [PR #56346](https://github.com/BerriAI/litellm/pull/56346)
- Added a 2026-12-18 deprecation date for `together_ai/reflection/Beam-1.0-501B-A23B` - [PR #56375](https://github.com/BerriAI/litellm/pull/56375)
- Added pricing for three Fal endpoints so `/fal_ai` stops refusing them with 400 - [PR #56376](https://github.com/BerriAI/litellm/pull/56376)
- Improved catch-up of retried spend deliveries by applying them in batches - [PR #56057](https://github.com/BerriAI/litellm/pull/56057)
- Changed `gpt-5.6-sol` pricing to OpenAI's regular price now that the promotion has ended - [PR #55425](https://github.com/BerriAI/litellm/pull/55425)
- Changed Databricks Gemini 4 Argon, Carbon and GPT-5.6 Sol to post-promo prices and priced Gemini 4 Neon - [PR #55622](https://github.com/BerriAI/litellm/pull/55622)
- Changed Perplexity Gemini 4 Agent API prices from the expired introductory rates to current rates - [PR #56064](https://github.com/BerriAI/litellm/pull/56064)
- Changed `gpt-sol-latest` and `gpt-astra-latest` to resolve to GPT-6.2 and bill at its rates - [PR #56158](https://github.com/BerriAI/litellm/pull/56158)
- Changed `scheduled_pricing` to refuse an `effective_at` that is a bare date with no time - [PR #56321](https://github.com/BerriAI/litellm/pull/56321)
- Fixed deployments that only override service-tier prices billing the rates they leave out at $0 - [PR #54476](https://github.com/BerriAI/litellm/pull/54476)
- Fixed Databricks priority image rates and updated model prices and limits across many providers - [PR #54742](https://github.com/BerriAI/litellm/pull/54742)
- Fixed `web_search_options` searches on Responses-served chat billing only the last call - [PR #55304](https://github.com/BerriAI/litellm/pull/55304)
- Fixed the startup warning that wrongly said unpriced cache tokens cost $0 - [PR #55305](https://github.com/BerriAI/litellm/pull/55305)
- Fixed spend not logged when `model_map_information` is excluded and `use_spend_logs_ledger` is false - [PR #55313](https://github.com/BerriAI/litellm/pull/55313)
- Fixed blocked streams being unbilled or billed $0 when the client disconnects, broken since v1.113.0-rc.1 - [PR #55346](https://github.com/BerriAI/litellm/pull/55346)
- Fixed $0 cost for cancelled or timed-out requests on cost-map deployments - [PR #55429](https://github.com/BerriAI/litellm/pull/55429)
- Fixed `KeyError: 'metadata'` dropping spend rows when `standard_logging_payload_excluded_fields` excludes `metadata` - [PR #55496](https://github.com/BerriAI/litellm/pull/55496)
- Fixed custom rates at undeclared thresholds like 256k not being billed and causing a 400 on chat completions - [PR #55592](https://github.com/BerriAI/litellm/pull/55592)
- Fixed spend write retry backlog growing when one busy team's lock times out a whole batch, broken since v1.111.0 - [PR #55601](https://github.com/BerriAI/litellm/pull/55601)
- Fixed stale cost map prices, added Baseten GLM-5.4 and `supports_web_search` on Perplexity Agent rows - [PR #55690](https://github.com/BerriAI/litellm/pull/55690)
- Fixed SDK streamed calls reporting `response_cost` as 0.0 after the stream ends - [PR #55723](https://github.com/BerriAI/litellm/pull/55723)
- Fixed per-model budgets not charged when `standard_logging_payload_excluded_fields` excludes `metadata` - [PR #55764](https://github.com/BerriAI/litellm/pull/55764)
- Fixed video create spend rows being dropped when a status poll shares the same `request_id` - [PR #55773](https://github.com/BerriAI/litellm/pull/55773)
- Fixed Bedrock Nova prompt cache writes being billed at the input rate instead of $0 - [PR #55800](https://github.com/BerriAI/litellm/pull/55800)
- Fixed $0 spend logged for deployments whose `model_info` names another provider, broken since v1.110.0 - [PR #55805](https://github.com/BerriAI/litellm/pull/55805)
- Fixed `github_copilot/gemini-4-argon` billing at the ended promo price and added `nvidia_nim` inkling-2-small - [PR #55829](https://github.com/BerriAI/litellm/pull/55829)
- Fixed user, end user and tag spend being lost when a cached row was evicted during an update - [PR #55952](https://github.com/BerriAI/litellm/pull/55952)
- Fixed Bedrock `gpt-5.6-sol` rows still billing the promotional rate after it ended - [PR #55974](https://github.com/BerriAI/litellm/pull/55974)
- Fixed managed batch cost events missing the key's project, which left project spend at 0 - [PR #56044](https://github.com/BerriAI/litellm/pull/56044)
- Fixed code interpreter requests reporting tokens and cost for only one model round instead of all rounds - [PR #56117](https://github.com/BerriAI/litellm/pull/56117)
- Fixed Databricks Grok pricing to move to regular rates when the promotion ends on January 31, 2027 - [PR #56160](https://github.com/BerriAI/litellm/pull/56160)
- Fixed video generation billing ignoring a custom `output_cost_per_second` set in `litellm_params` - [PR #56253](https://github.com/BerriAI/litellm/pull/56253)
- Fixed User Usage exports moving historical spend to a new key owner after the key changes owners - [PR #56310](https://github.com/BerriAI/litellm/pull/56310)
- Fixed `completion_cost` ignoring upstream proxy cost and cache hits, now matching spend logs - [PR #56379](https://github.com/BerriAI/litellm/pull/56379)
- Fixed scheduled catalog price tiers overwriting a registered flat rate when the tier took effect - [PR #56688](https://github.com/BerriAI/litellm/pull/56688)

## MCP Gateway

- Added per-server MCP credential resolution from the caller's granted profiles - [PR #54833](https://github.com/BerriAI/litellm/pull/54833)
- Added `traceparent` propagation on upstream MCP HTTP requests so server spans join the client trace - [PR #55350](https://github.com/BerriAI/litellm/pull/55350)
- Added opt-in `forward_client_meta` to pass client `params._meta` to upstream MCP servers - [PR #55741](https://github.com/BerriAI/litellm/pull/55741)
- Added optional rerank model re-ranking of `mcp_tool_search` results - [PR #55799](https://github.com/BerriAI/litellm/pull/55799)
- Changed the built-in LiteAdmin MCP server to authorize tools with the caller's LiteLLM credentials - [PR #55591](https://github.com/BerriAI/litellm/pull/55591)
- Changed `x-mcp-debug-outbound-url` to show only the upstream origin without path, query or credentials - [PR #56446](https://github.com/BerriAI/litellm/pull/56446)
- Fixed MCP OAuth scope refusal notes being lost for prompts and resources - [PR #55550](https://github.com/BerriAI/litellm/pull/55550)
- Fixed misleading `missing session id` error when MCP `initialize` has no request ID - [PR #56114](https://github.com/BerriAI/litellm/pull/56114)

## Agents, SDK and other changes

### Agents

- Added `workload_principal_id` to agent identity bindings for Okta agents - [PR #51238](https://github.com/BerriAI/litellm/pull/51238)
- Added a JWT issuer setting to opt in to Okta agent identity for managed agents - [PR #53605](https://github.com/BerriAI/litellm/pull/53605)
- Added Okta application bindings to the dashboard agent detail view - [PR #53606](https://github.com/BerriAI/litellm/pull/53606), [PR #53607](https://github.com/BerriAI/litellm/pull/53607), [PR #53609](https://github.com/BerriAI/litellm/pull/53609), [PR #53613](https://github.com/BerriAI/litellm/pull/53613), [PR #53615](https://github.com/BerriAI/litellm/pull/53615)
- Added Okta app identity bindings to the agent create, update and response models - [PR #55553](https://github.com/BerriAI/litellm/pull/55553), [PR #55554](https://github.com/BerriAI/litellm/pull/55554), [PR #55555](https://github.com/BerriAI/litellm/pull/55555)
- Added opt-in forwarding of verified caller tokens to runtimes in `agentcore_caller_token_runtime_arns` - [PR #55595](https://github.com/BerriAI/litellm/pull/55595)
- Changed `/v1beta/agents` to apply request field rules to `litellm_params_template`, so fields like `api_base` return 400 - [PR #56311](https://github.com/BerriAI/litellm/pull/56311)
- Fixed one unreadable database agent row removing every loaded agent - [PR #53448](https://github.com/BerriAI/litellm/pull/53448)
- Fixed AgentCore A2A sessions being shared between custom-auth users with the same context ID - [PR #55596](https://github.com/BerriAI/litellm/pull/55596)
- Fixed ID-JAG token redemption failing for Okta agents with a custom required scope - [PR #57292](https://github.com/BerriAI/litellm/pull/57292)

### SDK

- Added support for `litellm.search()` to call a search tool registered on a LiteLLM proxy - [PR #55286](https://github.com/BerriAI/litellm/pull/55286)
- Fixed `completion()` with `fallbacks` or `model_list` failing with `requested_tool_choice` 400 or returning `None`, broken since v1.111.0-rc.1 - [PR #55227](https://github.com/BerriAI/litellm/pull/55227)
- Fixed `No module named 'orjson'` in SDK Messages streaming with `include_cost_in_streaming_usage` on - [PR #55405](https://github.com/BerriAI/litellm/pull/55405)
- Fixed `from litellm.router import Router` importing `litellm.proxy` - [PR #56188](https://github.com/BerriAI/litellm/pull/56188)
- Removed forced log-level suppression of `httpx` and `APScheduler` loggers on import - [PR #28078](https://github.com/BerriAI/litellm/pull/28078)

### Other

- Added a global setting to return the upstream model name instead of the alias in responses - [PR #50150](https://github.com/BerriAI/litellm/pull/50150)
- Added `*` for `enabled_providers` in web search interception and made an empty list default to Bedrock - [PR #55590](https://github.com/BerriAI/litellm/pull/55590)
- Fixed `Bad file descriptor` 500 `Connection error` on healthy requests under timeout load by requiring uvloop 0.23.0 - [PR #54887](https://github.com/BerriAI/litellm/pull/54887)
- Fixed 503 `no_db_connection` being returned for errors that are not database failures, broken since v1.104.0 - [PR #55238](https://github.com/BerriAI/litellm/pull/55238)
- Fixed repeated or missing deployments in paginated `/v2/model/info` across workers and added `sortBy=id` - [PR #55307](https://github.com/BerriAI/litellm/pull/55307)
- Fixed 500 on multipart image uploads to `/v1/systemone` - [PR #55352](https://github.com/BerriAI/litellm/pull/55352)
- Fixed blank error reasons on price map and beta headers reload, schedule, cancel and status endpoints - [PR #56111](https://github.com/BerriAI/litellm/pull/56111)
- Fixed decisions responses returning the backend model name instead of the requested model - [PR #56153](https://github.com/BerriAI/litellm/pull/56153)
- Fixed budget alerts being resent by recording delivery and reusing the email `Message-ID` on retries - [PR #56341](https://github.com/BerriAI/litellm/pull/56341)
- Fixed `Retry-After` and other HTTPException headers being dropped from OpenAI-shaped errors - [PR #56395](https://github.com/BerriAI/litellm/pull/56395)
- Fixed `allowed_domains` and `blocked_domains` being ignored on intercepted `web_search` - [PR #56533](https://github.com/BerriAI/litellm/pull/56533)

## Performance / Loadbalancing / Reliability improvements

### Routing and fallbacks

- Added `stream_ttft_timeout` to bound time to first streamed output and trigger fallbacks - [PR #55735](https://github.com/BerriAI/litellm/pull/55735)
- Changed provider `latest` aliases to resolve to the versioned config model before auth, spend and limits - [PR #55226](https://github.com/BerriAI/litellm/pull/55226), [PR #55762](https://github.com/BerriAI/litellm/pull/55762)
- Changed duplicate adaptive routers with the same name and tags to return 409 instead of saving a hidden row - [PR #55412](https://github.com/BerriAI/litellm/pull/55412)
- Fixed least-busy routing treating router, alias and wildcard deployments as idle - [PR #54171](https://github.com/BerriAI/litellm/pull/54171)
- Fixed OpenAI realtime deployments with a rejected key never cooling down in the router - [PR #54660](https://github.com/BerriAI/litellm/pull/54660)
- Fixed latency-routed sessions staying pinned to exhausted deployments instead of moving to spare ones - [PR #54998](https://github.com/BerriAI/litellm/pull/54998)
- Fixed latency routing undercounting successful requests and tokens across workers - [PR #55015](https://github.com/BerriAI/litellm/pull/55015)
- Fixed failed attempts with billed tokens not counting toward deployment TPM and TPD limits - [PR #55450](https://github.com/BerriAI/litellm/pull/55450)
- Fixed auto-router configs the router cannot load being saved, which caused 500 on `/model/new` - [PR #55573](https://github.com/BerriAI/litellm/pull/55573)
- Fixed wildcard routes doubling a literal `*` and matching past newlines in the model name, broken since v1.110.0-rc.2 - [PR #55727](https://github.com/BerriAI/litellm/pull/55727)
- Fixed fallbacks not being tried for requests that use a `model_group_alias` - [PR #55818](https://github.com/BerriAI/litellm/pull/55818)
- Fixed model group TPM and RPM limits being skipped for calls made by `model_info.id` - [PR #55853](https://github.com/BerriAI/litellm/pull/55853)
- Fixed HTTP 500 instead of the original 429 when a local TPM limit hits dictionary-form fallbacks - [PR #56031](https://github.com/BerriAI/litellm/pull/56031)
- Fixed router rejecting embeddings that fit the context window due to chat framing tokens - [PR #56183](https://github.com/BerriAI/litellm/pull/56183)

### Caching

- Improved Rust gateway to serve Redis response caching for `/v1/messages` natively and honor `supported_call_types` - [PR #55434](https://github.com/BerriAI/litellm/pull/55434), [PR #55440](https://github.com/BerriAI/litellm/pull/55440), [PR #55441](https://github.com/BerriAI/litellm/pull/55441), [PR #55442](https://github.com/BerriAI/litellm/pull/55442)
- Fixed Redis Cluster proxies logging `Unclosed` errors every 10 minutes per worker, broken since v1.106.0 - [PR #56204](https://github.com/BerriAI/litellm/pull/56204)

### Deployment

- Added a `lint_config --strict` check for `model_info` `supports_*` flags that are null or quoted text - [PR #55361](https://github.com/BerriAI/litellm/pull/55361)
- Added `--reset_pipelined_requests` to reset a connection when a request arrives before the last response ends - [PR #56367](https://github.com/BerriAI/litellm/pull/56367)
- Improved proxy startup by precompiling Python bytecode in the Docker image - [PR #57614](https://github.com/BerriAI/litellm/pull/57614)
- Changed Rust gateway to refuse spend log retention settings when running standalone - [PR #55375](https://github.com/BerriAI/litellm/pull/55375)
- Fixed startup index check leaving `lock_timeout` and `statement_timeout` changes on pooled database connections - [PR #55233](https://github.com/BerriAI/litellm/pull/55233)
- Fixed `/ui` trailing-slash redirects using the upstream Host header behind Host-rewriting proxies - [PR #55794](https://github.com/BerriAI/litellm/pull/55794)
- Fixed `lite` TLS failures behind proxies by verifying against the system trust store - [PR #55817](https://github.com/BerriAI/litellm/pull/55817)
- Fixed proxy startup crash with Prometheus on read-only hosts that have no temp directory - [PR #56056](https://github.com/BerriAI/litellm/pull/56056)
- Fixed respawned workers failing their first database connect with an expired token - [PR #56094](https://github.com/BerriAI/litellm/pull/56094)

### Performance

- Improved agent client JWT checks with a short negative cache for unbound clients - [PR #53451](https://github.com/BerriAI/litellm/pull/53451)
- Improved Usage user reports to read spend in smaller batches so long ranges can finish - [PR #55010](https://github.com/BerriAI/litellm/pull/55010)
- Improved `import litellm` time by cutting garbage collection passes during import - [PR #55108](https://github.com/BerriAI/litellm/pull/55108)
- Improved `import litellm` time by loading fine-tuning handlers on first use - [PR #55210](https://github.com/BerriAI/litellm/pull/55210)
- Improved `import litellm` time by loading the Anthropic `/v1/messages` code on first use - [PR #55270](https://github.com/BerriAI/litellm/pull/55270), [PR #55372](https://github.com/BerriAI/litellm/pull/55372)
- Improved the gateway to serve `store_prompts_in_spend_logs: false` natively instead of sending requests to Python - [PR #55437](https://github.com/BerriAI/litellm/pull/55437)
- Improved the gateway to accept the `return_response_headers` setting without sending requests to Python - [PR #55439](https://github.com/BerriAI/litellm/pull/55439)
- Improved `import litellm` time by loading the Router only on first use - [PR #55537](https://github.com/BerriAI/litellm/pull/55537)
- Improved latency on long prompts by computing prefix block hashes in background spend logging - [PR #55543](https://github.com/BerriAI/litellm/pull/55543)
- Improved `import litellm` time by loading the Files API handlers on first use - [PR #55611](https://github.com/BerriAI/litellm/pull/55611)
- Improved saves of `model_batch_enqueued_token_limit` by skipping a full table read when no pooled allocation rises - [PR #56032](https://github.com/BerriAI/litellm/pull/56032)
- Improved retried spend delivery on busy teams by splitting batches and not counting lock timeouts as attempts - [PR #56232](https://github.com/BerriAI/litellm/pull/56232)
- Fixed worker health check stalls on broken long streams when token counting is disabled - [PR #56224](https://github.com/BerriAI/litellm/pull/56224)
- Fixed proxy pods exhausting Postgres connections by draining spend deliveries all at once, broken since v1.111.0 - [PR #56511](https://github.com/BerriAI/litellm/pull/56511)

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.113.0...v1.114.0
