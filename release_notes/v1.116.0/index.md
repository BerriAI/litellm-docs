---
title: "LiteLLM v1.116.0 adds Claude on Google Cloud and agent memory"
description: "Adds Claude on Google Cloud, beta agent memory with content search, Claude subscription OAuth with account failover and salt key rotation at boot."
slug: "v1-116-0"
date: 2026-12-29T23:56:17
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
docker.litellm.ai/berriai/litellm:1.116.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.116.0'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.116.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.116.0) and the full [releases page](https://github.com/BerriAI/litellm/releases).

These notes compare `v1.116.0` with [`v1.115.0`](/release_notes/v1.115.0/v1-115-0) and leave out changes that `v1.115.0` already shipped. Changes added to the release line after rc.1 are under [Included after the v1.116.0-rc.1 cut](#included-after-the-v11160-rc1-cut). The release adds four database migrations, for artifact comments and agent memory. The `v1.116.0` tag points at [`ebddb94`](https://github.com/BerriAI/litellm/commit/ebddb944097ff8699a4b6c9478b7f08287c2cbcb).

:::danger Breaking Changes

Changes from [`v1.115.0`](/release_notes/v1.115.0/v1-115-0) that need action when upgrading.

**Deployments with a custom price now bill the total cost the provider returns, when it returns one.** Set `litellm_settings.custom_pricing_overrides_provider_returned_cost: true` to keep billing your custom price. See [PR #59332](https://github.com/BerriAI/litellm/pull/59332).

**Deployments with a partial custom price now bill the token rates you left unset at cost map rates instead of $0.** Set any rate that should stay free to `0`. See [PR #59503](https://github.com/BerriAI/litellm/pull/59503).

**`POST /model/update` now follows the same rules as `PATCH /model/{model_id}/update`.** Sending `null` no longer resets or removes a `litellm_params` key, so list the key in `litellm_params_to_remove` instead. `model_info` fields the route used to ignore, such as `team_id`, now apply. See [PR #59472](https://github.com/BerriAI/litellm/pull/59472).

**The Terraform `litellm_team` resource keeps a limit on the proxy when you remove it from your config.** Clear a limit with `clear_fields`. On `litellm_team` and `litellm_key`, limits set to `0` were previously dropped and are now being sent so remove any `0` limit you don't want in force. See [PR #58581](https://github.com/BerriAI/litellm/pull/58581).

**Deployments that set `litellm_settings.public_mcp_hub_strict_whitelist: false` no longer list unpublished MCP servers on the public MCP hub.** The setting is removed, so `GET /public/mcp_hub` will only list a server with `available_on_public_internet: true` (the default) if its server ID is in `litellm_settings.public_mcp_servers`. For any other server the Admin UI's **AI Hub** > **MCP Hub** tab will show Unlisted and `GET /v1/mcp/server` will return `mcp_info.is_public: false`. To keep a server listed you need to copy its server ID from the Admin UI's **MCP Servers** page or from `GET /v1/mcp/server`, add it to `public_mcp_servers` in your config and restart the proxy. Your config will then take precedence over any list that may have been saved in the Admin UI so it will have to contain every server you wish to keep listed. A server defined in `config.yaml` with no `server_id` will have an ID constructed from its name, URL, transport, auth type and alias so if you want to prevent that ID from changing as you edit any of those fields you must set `server_id` on it. With `store_model_in_db: true` and no list in your config you can publish the server in the Admin UI under **AI Hub** > **MCP Hub** > **Manage MCP Hub Visibility**. Tool access by client IP is unaffected. See [PR #58719](https://github.com/BerriAI/litellm/pull/58719).

**The Supabase logging integration is removed.** Having `"supabase"` in `success_callback`, `failure_callback` or `input_callback` still results in successful requests, just no rows making it to Supabase and there's no warning of that. `litellm.modify_integration` is also removed so calling it will give `AttributeError` and importing it will give `ImportError`. Before you upgrade, move that logging to a [custom callback](/docs/observability/custom_callback), which will get the same success and failure events, or to `generic_api`. The `s3` and `dynamodb` loggers only record successes. See [PR #59218](https://github.com/BerriAI/litellm/pull/59218).

**The OpenAI and Azure Assistants API is removed.** `litellm.create_thread`, `litellm.run_thread`, `litellm.get_assistants`, the other Assistants SDK and Router functions and the proxy's `/assistants`/`/threads` routes are all gone. You need to move to the [Responses API](/docs/response_api) or the Azure AI Foundry Agents prior to the upgrade, using OpenAI's [Assistants migration guide](https://platform.openai.com/docs/assistants/migration). A self-hosted server that still serves the Assistants API will be accessible via the `/openai` pass-through once `OPENAI_API_BASE` is pointing at it, which will also alter the default `api_base` of every `openai/` deployment that has none set. See [PR #58361](https://github.com/BerriAI/litellm/pull/58361).

**LiteLLM Wrapped is removed, so `GET /wrapped/summary` now returns 404.** The recap no longer appears in the Admin UI. Stop calling the route prior to your upgrade. See [PR #59589](https://github.com/BerriAI/litellm/pull/59589).

**Vertex embedding models that use `embedContent`, such as `vertex_ai/gemini-embedding-2` and `vertex_ai/gemini-embedding-2-preview`, now return one embedding per input.** This covers every `vertex_ai/` model with `uses_embed_content: true` in the cost map or in its `model_info`. A flat list such as `input=[text, image]` used to return a single combined vector. To return a single combined vector you need to wrap your inputs in a single inner list `input=[[text, image]]` as you upgrade (v1.115.0 rejects the nested form). See [PR #58106](https://github.com/BerriAI/litellm/pull/58106).

**Decision models need `mode: decisions`.** `mode: evaluation` is no longer a recognized model mode, so Terraform will reject it and the Admin UI decision model pickers can stop showing those models (they still answer decisions calls). Rename `mode: evaluation` to `mode: decisions` prior to the upgrade. See [PR #59037](https://github.com/BerriAI/litellm/pull/59037).

**Requests now get a 403 when the model a route takes from its URL is not one the key, JWT, team, user, customer, or project may use.** A key allowed only `gpt-4o` that called `POST /openai/deployments/other-model/chat/completions` with `"model": "gpt-4o"` used to reach `other-model`. Per model budgets now also apply to the URL's model. If a JWT contains multiple teams then spend can also be directed to a different team depending on the model that the URL chooses. Check the deployment names your clients are sending against every model list prior to the upgrade or set `litellm_settings.check_url_model_against_key_models: false` to retain the old check. See [PR #57188](https://github.com/BerriAI/litellm/pull/57188).

**Deployments with `model_info.base_model` now bill the total cost the provider returns in its usage block, when it returns one.** Calls which only got that total in the usage block (e.g. streamed calls via an upstream LiteLLM proxy or OpenRouter) would have previously been billed at the base model rate, and a reported total of `0` now bills $0. `litellm_settings.custom_pricing_overrides_provider_returned_cost: true` by itself won't bring the base model rate back as `base_model` is not a custom price. You can bring it back by copying the base model's token rates onto the deployment as a custom price and turning that setting on. That setting then causes every deployment with a custom price to bill at that price rather than the provider's total. See [PR #59528](https://github.com/BerriAI/litellm/pull/59528).

**`/v1/messages` now returns the provider's 400 when a thinking block belongs to a different conversation.** LiteLLM used to strip every thinking block, retry and answer 200. Claude Code deals with this 400 by dropping its stale thinking, but other clients that are re-sending thinking from another conversation will need to drop it themselves or send `thinking.block_binding.prefix_mismatch_behavior: "drop_block"` (which keeps the 200). See [PR #59824](https://github.com/BerriAI/litellm/pull/59824).

**Azure deployments of GPT-4.1 and GPT-4.1 mini, and of GPT-4o under the name `gpt-4o` or `azure/gpt-4o`, named directly or through `base_model`, now forward `service_tier` to Azure.** This also covers `azure_ai/` deployments of those models which point at an Azure OpenAI `api_base`, although a `base_model` under `azure/us-gov/` will still drop it. A request which used to run on the default tier with `service_tier: "flex"` and `drop_params: true` now gets an Azure 400 on a deployment without flex, and `"priority"` on GPT-4.1 and GPT-4.1 mini now bills at priority rates. Set `additional_drop_params: ["service_tier"]` on the deployment to continue to drop it as `model_info.supports_service_tier: false` is ignored on a deployment which has `base_model` set. See [PR #59165](https://github.com/BerriAI/litellm/pull/59165).

**Embedding calls on `openai_like/`, LM Studio, llamafile, Databricks, and JSON-configured providers now send `extra_body` fields such as `dimensions`, `normalized`, or `instruct` to the provider.** On LM Studio, llamafile and JSON configured providers a top level field such as `instruct` that LiteLLM used to nest is now also sent. The same call can return a different vector so the vectors that were stored prior to the upgrade will no longer match the new ones. Re-embed the stored vectors or remove those fields to keep the old output. See [PR #59746](https://github.com/BerriAI/litellm/pull/59746).

**The team member permission for `/key/delete` now works.** On v1.115.0 the box did nothing and now every member and service account of a team that has ticked it can delete that team's keys. Untick it prior to your upgrade if members should not be able to delete keys, and remove `/key/delete` from the default team permissions so new teams do not get it, in `default_team_params.team_member_permissions` if your config has it (the config file wins in that case) or else under Default Team Settings in the Admin UI. See [PR #59280](https://github.com/BerriAI/litellm/pull/59280).

**On an Enterprise proxy, a virtual key with S3 or SQS under Disabled Callbacks in the Admin UI now stops that logging.** On a proxy that has cold storage in S3, a key with S3 disabled loses its Responses API calls with `previous_response_id` and its request/response bodies on the Logs page. If the key requires either of those then prior to the upgrade you need to either clear S3 from the Disabled Callbacks picker and also delete it from the key's Metadata box in the Admin UI, or send `/key/update` the key's full `metadata` with `s3` removed (that call replaces the whole object). See [PR #59212](https://github.com/BerriAI/litellm/pull/59212) and [PR #59224](https://github.com/BerriAI/litellm/pull/59224).

**`frequency_penalty` on `ollama_chat/` models now sets Ollama's frequency penalty instead of its repeat penalty.** Outputs change with no error. With `drop_params` on, `presence_penalty` on the `ollama/` and `ollama_chat/` models now goes to Ollama rather than being dropped. To maintain the old sampling, send in `repeat_penalty` rather than `frequency_penalty`. See [PR #59234](https://github.com/BerriAI/litellm/pull/59234).

**Gemini and Vertex AI web search citations in `url_citation` annotations now give positions in Unicode code points instead of UTF-8 bytes.** An app which converts them from bytes now converts twice and highlights the wrong text on non-ASCII answers. Remove that conversion in the same deploy as the upgrade. JavaScript will count some characters (e.g. emoji) as two positions and `vertex_ai_grounding_metadata` still counts bytes. See [PR #61733](https://github.com/BerriAI/litellm/pull/61733).

**With `LITELLM_OTEL_V2=true` and `gen_ai_latest_experimental` in `OTEL_SEMCONV_STABILITY_OPT_IN`, OpenTelemetry gen_ai message attributes now use the semantic conventions' role and parts shape on every v2 destination.** Code that's reading a message's `content` or `tool_calls` from those attributes will no longer be able to find them as both have now moved into `parts`. Before you upgrade, make sure your code is reading both shapes or remove `gen_ai_latest_experimental` from `OTEL_SEMCONV_STABILITY_OPT_IN`. See [PR #59167](https://github.com/BerriAI/litellm/pull/59167).

**Non-streamed `/v1/responses` calls bridged to Chat Completions now return `"arguments": "{}"` for a tool call with no arguments, where they returned `""`.** Update clients that check for an empty string. See [PR #59761](https://github.com/BerriAI/litellm/pull/59761).

**`litellm.encode` and `litellm.decode` now use the same tokenizer as `token_counter` for gpt-4o and newer OpenAI models.** Token IDs stored from v1.115.0 decode to a different text so re-encode them. For IDs you kept without their text, first decode them with `litellm.decode(model="gpt-3.5-turbo", ...)`. See [PR #58812](https://github.com/BerriAI/litellm/pull/58812).

**With `alerting: ["email"]`, key-created emails now include the usable key.** That covers the new email switch in the Admin UI, the API calls with `send_invite_email: true` and bulk key creation. Set `EMAIL_INCLUDE_API_KEY=false` prior to your upgrade to keep the keys out of email. See [PR #58887](https://github.com/BerriAI/litellm/pull/58887).

**Streamed `/v1/responses` `response.content_part.done` events for `reasoning_text` parts now carry the reasoning only in `text`, with no `reasoning` key.** Clients that read the `reasoning` key on those parts must read `text`. See [PR #59201](https://github.com/BerriAI/litellm/pull/59201).

**`POST /organization/new` now returns a 400 for a `budget_duration` it cannot read, such as `""`.** Send `null` or leave the field out to indicate no duration. See [PR #58863](https://github.com/BerriAI/litellm/pull/58863).

**`bedrock/converse_like/` deployments of Grok, GPT 5.6 and newer, and models LiteLLM used to call through Invoke, such as Mistral 7B, Mixtral, and Cohere Command R, now need `api_base` set to the model's full Converse URL.** With a bare host `api_base` they get a 404, with no `api_base` they fail with `api_base is required`. Set the full Converse URL or use `bedrock/<model>`. See [PR #58400](https://github.com/BerriAI/litellm/pull/58400).

**A deployment that puts a path after a GPT-5 name, such as `openai/gpt-5/prod`, no longer gets GPT-5's parameter rules.** It now sends `max_tokens` and OpenAI answers 400. Put the model name last, as in `openai/prod/gpt-5-mini`, or send `max_completion_tokens`. See [PR #59235](https://github.com/BerriAI/litellm/pull/59235).

**Claude Code's billing header now reaches `/v1/messages` guardrails.** Claude Code requests with a `--workload` or custom request name, behind Bedrock Guardrails, Gray Swan, Straiker's v1 API or a masking guardrail, now have that header scanned so a filter that matches it can block the request or mask the matched word within the header. Check the guardrails' word filters against Claude Code's workload and request names prior to upgrading. See [PR #55336](https://github.com/BerriAI/litellm/pull/55336).

**An older Claude Code calling a new Claude model on Azure or Bedrock now gets the provider's 400 asking for an upgrade.** LiteLLM would hide it by stripping out the Claude Code billing header block. Upgrade Claude Code. See [PR #59901](https://github.com/BerriAI/litellm/pull/59901).

**Bedrock guardrails in `during_call` mode now scan `/v1/embeddings` input.** That adds latency and Bedrock cost, and embedding calls now get a 400 for a bad guardrail ID and a 429 when Bedrock throttles. To scan the chat but not the embeddings, apply the guardrail by model via the `models` list on a policy attachment, a policy `condition` on `model`, or the `guardrails` of the chat deployments rather than on keys, teams, requests or with `default_on`. See [PR #59756](https://github.com/BerriAI/litellm/pull/59756).

**Hugging Face deployments with a configured price now bill it.** A key or team with a budget can begin to get `budget_exceeded` (422) on calls that were previously free. See [PR #59773](https://github.com/BerriAI/litellm/pull/59773).

:::

If you upgrade from a release before `v1.115.0`, also read the [v1.115.0 breaking changes](/release_notes/v1.115.0/v1-115-0).

Every change in [`v1.115.1`](/release_notes/v1.115.1/v1-115-1) is also in `v1.116.0`. {/* keep-version-note */}

## Key Highlights

- **Other providers**: added a provider for Anthropic-managed Claude on Google Cloud (`claude.googleapis.com`) - [PR #57694](https://github.com/BerriAI/litellm/pull/57694)
- **Anthropic**: added Claude subscription OAuth credentials for Anthropic deployments, with account failover. Use the official Claude Code client, since plain HTTP requests got a 429 in testing - [PR #59837](https://github.com/BerriAI/litellm/pull/59837), [PR #59895](https://github.com/BerriAI/litellm/pull/59895)
- **Anthropic**: added pricing and limits for `claude-opus-5-6` and `claude-sonnet-5-6` on the Anthropic API - [PR #60229](https://github.com/BerriAI/litellm/pull/60229)
- **Anthropic**: fixed 400 `Invalid signature in thinking block` when Claude thinks again after text, then calls a tool - [PR #60994](https://github.com/BerriAI/litellm/pull/60994), [PR #61090](https://github.com/BerriAI/litellm/pull/61090), [PR #61320](https://github.com/BerriAI/litellm/pull/61320)
- **Deployment**: added `LITELLM_SALT_KEY` rotation at boot with `LITELLM_MIGRATE_FROM_SALT_KEY`, keeping stored credentials. [Stop every proxy instance first](/docs/proxy/master_key_rotations#rotating-the-salt-key), since a rolling restart is not supported - [PR #58756](https://github.com/BerriAI/litellm/pull/58756)
- **Agents**: added beta memory with content search and native MCP tools alongside `/v1/memory` - [PR #59860](https://github.com/BerriAI/litellm/pull/59860), [PR #60050](https://github.com/BerriAI/litellm/pull/60050)
- **Other**: added threaded comments on artifacts in the reader, which agents can read, address, and resolve - [PR #59871](https://github.com/BerriAI/litellm/pull/59871), [PR #60049](https://github.com/BerriAI/litellm/pull/60049)
- **Logging and observability**: added pushing operational proxy metrics over OTLP as an alternative to multi-worker Prometheus scraping - [PR #57416](https://github.com/BerriAI/litellm/pull/57416)
- **Guardrails**: added an option to refuse proxy startup when a configured guardrail fails to initialize - [PR #56623](https://github.com/BerriAI/litellm/pull/56623)
- **Messages API**: fixed forced web search on `/v1/messages` repeating until the loop cap and billing about 3x input tokens - [PR #58672](https://github.com/BerriAI/litellm/pull/58672)

## Included after the v1.116.0-rc.1 cut

- **Anthropic:** Added pricing and limits for `claude-opus-5-6` and `claude-sonnet-5-6` on the Anthropic API - [PR #60229](https://github.com/BerriAI/litellm/pull/60229)
- **Anthropic:** Fixed 400 `Invalid signature in thinking block` when Claude thinks again after text, then calls a tool - [PR #60994](https://github.com/BerriAI/litellm/pull/60994), [PR #61090](https://github.com/BerriAI/litellm/pull/61090), [PR #61320](https://github.com/BerriAI/litellm/pull/61320)
- **Anthropic:** Fixed 400 on resent Claude turns that think after text, through a second proxy or after a cut stream, broken since v1.115.1 - [PR #61642](https://github.com/BerriAI/litellm/pull/61642), [PR #61861](https://github.com/BerriAI/litellm/pull/61861)
- **Anthropic:** Fixed 400 on follow-ups to a thinking turn when compression interception shortens the history, broken since v1.116.0-rc.1 - [PR #61271](https://github.com/BerriAI/litellm/pull/61271)
- **AWS Bedrock:** Fixed 400 `Invalid signature in thinking block` on Converse when Claude thinks again after text, then calls a tool - [PR #61118](https://github.com/BerriAI/litellm/pull/61118), [PR #61365](https://github.com/BerriAI/litellm/pull/61365)
- **AWS Bedrock:** Fixed Converse 400s on Claude turns with prompt-cached text ahead of a thinking block, broken since v1.115.1 - [PR #61394](https://github.com/BerriAI/litellm/pull/61394)
- **AWS Bedrock:** Fixed 400 on `/v1/responses` with `web_search` in regions where AWS lacks it, `drop_params` now drops the tool - [PR #61254](https://github.com/BerriAI/litellm/pull/61254), [PR #61514](https://github.com/BerriAI/litellm/pull/61514), [PR #61651](https://github.com/BerriAI/litellm/pull/61651), [PR #61770](https://github.com/BerriAI/litellm/pull/61770)
- **Vertex AI and Gemini:** Fixed Gemini search citations covering the wrong text in non-ASCII and multi-part answers - [PR #61733](https://github.com/BerriAI/litellm/pull/61733), [PR #61855](https://github.com/BerriAI/litellm/pull/61855), [PR #61978](https://github.com/BerriAI/litellm/pull/61978)
- **Responses API:** Fixed 400 `Invalid signature in thinking block` in multi-step tool calls on `/v1/responses` with Claude 5.6 models - [PR #60872](https://github.com/BerriAI/litellm/pull/60872)
- **Responses API:** Fixed 400 on follow-ups after code execution or remote MCP plus a client tool call on older Claude models, broken since v1.115.1 - [PR #61280](https://github.com/BerriAI/litellm/pull/61280), [PR #61628](https://github.com/BerriAI/litellm/pull/61628), [PR #61859](https://github.com/BerriAI/litellm/pull/61859), [PR #61972](https://github.com/BerriAI/litellm/pull/61972), [PR #62303](https://github.com/BerriAI/litellm/pull/62303)
- **Responses API:** Fixed 400 on saved tool conversations with older Claude models that wrote text between thinking blocks, broken since v1.115.1 - [PR #61715](https://github.com/BerriAI/litellm/pull/61715), [PR #61870](https://github.com/BerriAI/litellm/pull/61870)
- **Responses API:** Fixed 400 on Claude 5.6 follow-ups when a client such as Open WebUI regroups thinking and text - [PR #61246](https://github.com/BerriAI/litellm/pull/61246), [PR #61813](https://github.com/BerriAI/litellm/pull/61813)
- **Responses API:** Fixed streams merging text and reasoning into earlier items when reasoning resumes after text - [PR #61709](https://github.com/BerriAI/litellm/pull/61709)
- **Responses API:** Fixed Claude web search streams crashing the OpenAI Python SDK and file search answers cut after one sentence - [PR #61670](https://github.com/BerriAI/litellm/pull/61670), [PR #61848](https://github.com/BerriAI/litellm/pull/61848)
- **MCP:** Fixed 400 from LiteLLM-run MCP tools on Claude 4.x when Claude writes text between thinking blocks, broken since v1.115.1 - [PR #61570](https://github.com/BerriAI/litellm/pull/61570)
- **MCP:** Fixed worker memory growing when MCP clients send headers that change on every request, broken since v1.106.0 - [PR #62116](https://github.com/BerriAI/litellm/pull/62116)
- **Routing and fallbacks:** Fixed `silent_model` copies of Responses and Messages calls losing the logged request, tags, and `anthropic-beta`, broken since v1.115.0 - [PR #61680](https://github.com/BerriAI/litellm/pull/61680), [PR #61851](https://github.com/BerriAI/litellm/pull/61851), [PR #61971](https://github.com/BerriAI/litellm/pull/61971), [PR #62063](https://github.com/BerriAI/litellm/pull/62063)
- **Cost tracking and pricing:** Fixed bridged Gemini and Interactions streams sending `x-litellm-response-cost` before the cost is known - [PR #60183](https://github.com/BerriAI/litellm/pull/60183), [PR #61473](https://github.com/BerriAI/litellm/pull/61473), [PR #61753](https://github.com/BerriAI/litellm/pull/61753)
- **Performance:** Fixed overlapping requests reading HashiCorp Vault and CyberArk secrets one at a time, broken since v1.115.0 - [PR #61667](https://github.com/BerriAI/litellm/pull/61667)
- **Deployment:** Fixed the spend-log collector sidecar not starting with PgBouncer on when the database user has no password, broken since v1.115.1 - [PR #61441](https://github.com/BerriAI/litellm/pull/61441)
- **Deployment:** Changed the bundled PgBouncer from 1.26.0 to 1.26.2, which refuses logins with an empty password - [PR #61154](https://github.com/BerriAI/litellm/pull/61154)

The fixes for `Invalid signature in thinking block` and the PgBouncer update also ship in [`v1.114.3`](/release_notes/v1.114.3/v1-114-3) and [`v1.115.1`](/release_notes/v1.115.1/v1-115-1). {/* keep-version-note */}

## New Models / Updated Models

### Amazon Bedrock

- Added a Mantle entry for GPT-6.3 Astra and corrected the Bedrock output limit to match the AWS model card - [PR #58242](https://github.com/BerriAI/litellm/pull/58242)
- Added pricing for the India inference profile `in.anthropic.claude-haiku-5-5` - [PR #58924](https://github.com/BerriAI/litellm/pull/58924)
- Fixed Converse responses dropping cited text and citation `annotations`, including on streams - [PR #58348](https://github.com/BerriAI/litellm/pull/58348), [PR #58349](https://github.com/BerriAI/litellm/pull/58349)
- Fixed `bedrock/converse_like/` models ignoring `supports_sampling_params: false` and returning 400 - [PR #58398](https://github.com/BerriAI/litellm/pull/58398)
- Fixed empty replies on `bedrock/converse_like` with models like GPT-5.6 - [PR #58400](https://github.com/BerriAI/litellm/pull/58400)
- Fixed `converse_like` requests rejected with `extraneous key [stream] is not permitted` and broken streaming - [PR #58409](https://github.com/BerriAI/litellm/pull/58409)
- Fixed mid-conversation system text being glued onto user text and showing up in tool-call arguments, broken since v1.104.0 - [PR #58618](https://github.com/BerriAI/litellm/pull/58618)
- Fixed null content on `json_schema` requests to Llama 3.3 on Bedrock - [PR #58847](https://github.com/BerriAI/litellm/pull/58847)
- Fixed token counting returning 400 or undercounting for grok-4.6, Kimi K2.5, and DeepSeek R1, broken since v1.107.0 - [PR #59008](https://github.com/BerriAI/litellm/pull/59008)
- Fixed Nova web grounding on Nova 2 Lite being tracked at $0 instead of $0.03 per request - [PR #59186](https://github.com/BerriAI/litellm/pull/59186)
- Fixed 400 errors on Daybreak Blue requests with a reasoning effort, including every Claude Code turn - [PR #59202](https://github.com/BerriAI/litellm/pull/59202)
- Fixed `max_input_tokens` for `global.zai.glm-5.3` and `us.zai.glm-5.3`, now 872000 - [PR #59260](https://github.com/BerriAI/litellm/pull/59260)
- Fixed `max_output_tokens` for Bedrock Kimi K3 models, now 128000, so catalog-sized requests are not rejected - [PR #59282](https://github.com/BerriAI/litellm/pull/59282)
- Fixed `/v1/embeddings` not sending request metadata to Bedrock for per-key and per-team usage attribution - [PR #59318](https://github.com/BerriAI/litellm/pull/59318)
- Fixed `bedrock/converse_like` models sending AWS auth settings in the request body to `api_base` - [PR #59538](https://github.com/BerriAI/litellm/pull/59538)
- Fixed dropped outputs or rejected requests when one tool call returns several outputs - [PR #59995](https://github.com/BerriAI/litellm/pull/59995)

### Anthropic

- Added Claude subscription OAuth credentials for Anthropic deployments, with account failover - [PR #59837](https://github.com/BerriAI/litellm/pull/59837), [PR #59895](https://github.com/BerriAI/litellm/pull/59895)
- Fixed 400 errors on Claude requests with a whitespace-only system message - [PR #58675](https://github.com/BerriAI/litellm/pull/58675)
- Fixed 500 and a duplicate provider call when a successful reply arrives without `usage` - [PR #58862](https://github.com/BerriAI/litellm/pull/58862)
- Fixed 400 on follow-up requests whose history has double-encoded tool call arguments - [PR #58879](https://github.com/BerriAI/litellm/pull/58879)
- Fixed streams failing with `KeyError: 'text'` when a text content block starts without a `text` field - [PR #59748](https://github.com/BerriAI/litellm/pull/59748)
- Fixed Claude Code's billing header block not reaching Claude on Vertex AI, Azure, and Bedrock - [PR #59901](https://github.com/BerriAI/litellm/pull/59901), [PR #60022](https://github.com/BerriAI/litellm/pull/60022)
- Fixed `mcp-client-2026-11-21` beta header being dropped, which made Azure Claude reject `mcp_servers` - [PR #59941](https://github.com/BerriAI/litellm/pull/59941)
- Changed thinking binding-mismatch errors to return the 400 instead of stripping thinking and retrying - [PR #59824](https://github.com/BerriAI/litellm/pull/59824)

### Azure

- Added pricing for `azure_ai/FW-Kimi-K3.1-Pro` and corrected `tts-1` and `tts-1-hd` retirement dates - [PR #57238](https://github.com/BerriAI/litellm/pull/57238)
- Added pricing for `azure/gpt-6.3-astra` and pointed `azure/gpt-astra-latest` at it - [PR #59021](https://github.com/BerriAI/litellm/pull/59021)
- Added `azure/gpt-live-1.1` with Azure retail pricing - [PR #59681](https://github.com/BerriAI/litellm/pull/59681)
- Fixed $0 spend on Azure Responses calls for deployments named unlike any cost map model - [PR #58129](https://github.com/BerriAI/litellm/pull/58129)
- Fixed 400 on Responses calls with `temperature` or `top_p` to custom-named GPT-5 deployments - [PR #58818](https://github.com/BerriAI/litellm/pull/58818)
- Fixed Foundry Mistral models rejecting `max_completion_tokens` and `stream_options` - [PR #58875](https://github.com/BerriAI/litellm/pull/58875)
- Fixed `service_tier` being dropped or refused on Azure chat completions for OpenAI models - [PR #59165](https://github.com/BerriAI/litellm/pull/59165)
- Fixed `content_policy_fallbacks` not firing on Responses API prompt filter blocks, which raised `BadRequestError` - [PR #59243](https://github.com/BerriAI/litellm/pull/59243)
- Fixed empty `usage.cost` in the final event of faked Responses streams - [PR #59382](https://github.com/BerriAI/litellm/pull/59382)
- Changed `successor_model` for `gpt-image-1-mini` and `gpt-image-1.5` to `gpt-image-2.6-flare` - [PR #59825](https://github.com/BerriAI/litellm/pull/59825)

### Gemini and Vertex AI

- Added pricing for `vertex_ai/gemini-decision-2` - [PR #58940](https://github.com/BerriAI/litellm/pull/58940), [PR #58941](https://github.com/BerriAI/litellm/pull/58941)
- Added `vertex_ai/gemini-decision-2` support on `/v1/decisions` - [PR #59020](https://github.com/BerriAI/litellm/pull/59020)
- Added JSON `image_url` references on `/v1/images/edits` for Gemini image models - [PR #59062](https://github.com/BerriAI/litellm/pull/59062)
- Added top reasoning effort and video processing mode support, and fixed replaying streamed server-side tool turns - [PR #59464](https://github.com/BerriAI/litellm/pull/59464)
- Added `gemini/gemini-helium` pricing for Google AI Studio, including `minimal` and `xhigh` reasoning effort - [PR #59690](https://github.com/BerriAI/litellm/pull/59690), [PR #59707](https://github.com/BerriAI/litellm/pull/59707), [PR #59716](https://github.com/BerriAI/litellm/pull/59716)
- Fixed out-of-order parallel tool results being paired with the wrong calls on Gemini and Gemma - [PR #58590](https://github.com/BerriAI/litellm/pull/58590)
- Fixed live transcription sessions being billed from an estimate instead of the usage Vertex returns - [PR #58638](https://github.com/BerriAI/litellm/pull/58638)
- Fixed empty Gemini transcripts for `.webm`, `.mp4`, `.mpeg` and `.mov` audio uploads - [PR #58652](https://github.com/BerriAI/litellm/pull/58652)
- Fixed Gemini and Vertex realtime `pcm16` audio ignoring the sample rate declared in `session.update` - [PR #58878](https://github.com/BerriAI/litellm/pull/58878)
- Fixed `completion_cost` raising on non-streaming Vertex AI Claude responses for `@date` models - [PR #58892](https://github.com/BerriAI/litellm/pull/58892)
- Fixed 400 for tool schemas that set both `type` and `anyOf` - [PR #59018](https://github.com/BerriAI/litellm/pull/59018)
- Fixed `streamGenerateContent` streams dropped before the first event returning 500 without using `num_retries` - [PR #59304](https://github.com/BerriAI/litellm/pull/59304)
- Fixed Gemini tool schemas dropping `enum` values declared without a `type`, leaving the model to return `{}` - [PR #59313](https://github.com/BerriAI/litellm/pull/59313)
- Fixed missing LiteLLM response headers on bridged Gemini streams - [PR #59385](https://github.com/BerriAI/litellm/pull/59385)
- Fixed Gemini transcriptions never returning `segments` when segment timestamps are requested - [PR #59453](https://github.com/BerriAI/litellm/pull/59453)
- Fixed streamed Gemini requests being billed $0 when the client disconnects early - [PR #59612](https://github.com/BerriAI/litellm/pull/59612)
- Fixed Gemini transcription returning 404 when `api_base` already ends in `/v1beta` - [PR #59755](https://github.com/BerriAI/litellm/pull/59755)
- Fixed tool calls with no arguments reaching Gemini as `{"type":"object"}` arguments - [PR #59763](https://github.com/BerriAI/litellm/pull/59763)
- Fixed requests failing when tool or response schemas contain boolean sub-schemas - [PR #59772](https://github.com/BerriAI/litellm/pull/59772)
- Changed `vertex_ai/` Gemini `embedContent` models to return one embedding per input instead of one for all - [PR #58106](https://github.com/BerriAI/litellm/pull/58106)
- Changed `vertex_ai/nano-banana-latest` to Nano Banana 3 and added pricing for Gemini Transcribe 1 models - [PR #58684](https://github.com/BerriAI/litellm/pull/58684)
- Changed the shutdown date of the Gemini API preview TTS models to 2027-01-30 - [PR #59591](https://github.com/BerriAI/litellm/pull/59591)

### OpenAI

- Added pricing for `gpt-6-luna-healthcare`, `gpt-6.1-terra-healthcare` and `gpt-6.3-astra-healthcare` - [PR #58151](https://github.com/BerriAI/litellm/pull/58151)
- Added `gpt-live-1.2` with OpenAI pricing - [PR #59708](https://github.com/BerriAI/litellm/pull/59708)
- Fixed image moderation rejections not raising `ContentPolicyViolationError` or using its fallbacks - [PR #54280](https://github.com/BerriAI/litellm/pull/54280)
- Fixed non-GPT-5 models behind a `gpt-5` gateway path rejecting `temperature` and having `max_tokens` rewritten - [PR #59235](https://github.com/BerriAI/litellm/pull/59235)
- Fixed a non-ASCII `api_key` returning an opaque 500 instead of a clear 401 - [PR #59302](https://github.com/BerriAI/litellm/pull/59302)

### Other providers

- Added a provider for Anthropic-managed Claude on Google Cloud (`claude.googleapis.com`) - [PR #57694](https://github.com/BerriAI/litellm/pull/57694)
- Added Articul8 Bivia (`dec-1`) provider for `/v1/decisions` and `/v1/systemone` - [PR #57962](https://github.com/BerriAI/litellm/pull/57962)
- Added Databricks pricing for DeepSeek V4.1 Flash 1017 Fast and GPT-6.3 Astra - [PR #58152](https://github.com/BerriAI/litellm/pull/58152)
- Added Replicate pricing for `google/gemini-transcribe-1` and `pixverse/pixverse-v7` - [PR #58225](https://github.com/BerriAI/litellm/pull/58225)
- Added Runway pricing for `kling_4_5` and `pixverse_v7` - [PR #58686](https://github.com/BerriAI/litellm/pull/58686)
- Added the 2026-12-18 removal date to 32 `together_ai/` models that Together is retiring from serverless - [PR #58735](https://github.com/BerriAI/litellm/pull/58735)
- Added Fireworks DeepSeek V4.1 Flash 1214 pricing for serverless, US and Ultra-fast ids - [PR #58736](https://github.com/BerriAI/litellm/pull/58736)
- Added `nvidia_nim/qwen/qwen4-35b-a3b` with its mode, limits and capability flags - [PR #58738](https://github.com/BerriAI/litellm/pull/58738)
- Added pricing and limits for `baseten/deepseek-ai/DeepSeek-V4.1-Flash-1214` - [PR #58755](https://github.com/BerriAI/litellm/pull/58755)
- Added Fireworks pricing for the DeepSeek V4.1 Flash 1214 Spot and US Spot routers - [PR #58899](https://github.com/BerriAI/litellm/pull/58899)
- Added GitHub Copilot pricing for Kimi K3.1 Pro and moved the Kimi K3 deprecation date to 2026-12-18 - [PR #58982](https://github.com/BerriAI/litellm/pull/58982)
- Added Databricks pricing for `databricks-deepseek-v4-1-flash-1214` - [PR #58983](https://github.com/BerriAI/litellm/pull/58983)
- Added Replicate pricing for `kwaivgi/kling-v4.5-preview` - [PR #58985](https://github.com/BerriAI/litellm/pull/58985)
- Added the Zoom Voice Agent on `/v1/realtime` - [PR #58999](https://github.com/BerriAI/litellm/pull/58999)
- Added the 2026-12-24 retirement date for `abliteration/abliterated-model-large` - [PR #59007](https://github.com/BerriAI/litellm/pull/59007)
- Added image, video, and audio input support for `databricks/system.ai.gemini-4-hydrogen` - [PR #59154](https://github.com/BerriAI/litellm/pull/59154)
- Added fal.ai Tripo H3.5 3D models under `/fal_ai/tripo3d/h3.5/*` with pricing - [PR #59276](https://github.com/BerriAI/litellm/pull/59276)
- Added Fireworks FireRouter response headers on `/v1/messages`, `generateContent`, and Interactions - [PR #59339](https://github.com/BerriAI/litellm/pull/59339)
- Added pricing and limits for Fireworks serverless MiniMax M4 - [PR #59351](https://github.com/BerriAI/litellm/pull/59351)
- Added pricing for `databricks/system.ai.typesafeai-jev-1-16-0` - [PR #59371](https://github.com/BerriAI/litellm/pull/59371)
- Added pricing for `mistral/mistral-5-flash` and `mistral/mistral-5-nano` - [PR #59527](https://github.com/BerriAI/litellm/pull/59527)
- Added `together_ai/deepseek-ai/DeepSeek-V4.1-Flash-1214-fast` with Together AI pricing - [PR #59606](https://github.com/BerriAI/litellm/pull/59606)
- Added the `fal_ai/pixelcut/expand` image model at $0.02 per image - [PR #59607](https://github.com/BerriAI/litellm/pull/59607)
- Added `databricks/databricks-deepseek-v4-1-flash-1214-fast` with spend tracking - [PR #59795](https://github.com/BerriAI/litellm/pull/59795)
- Fixed 400 mid tool loop for `deepseek/deepseek-v4-*` models on `/v1/messages` - [PR #57707](https://github.com/BerriAI/litellm/pull/57707)
- Fixed `aiohttp_openai/` non-streaming chat completions reporting 0 tokens - [PR #58661](https://github.com/BerriAI/litellm/pull/58661)
- Fixed `sambanova/` vision requests losing their `image_url` parts - [PR #58664](https://github.com/BerriAI/litellm/pull/58664)
- Fixed Ollama stream errors surfacing as `KeyError: 'message'` instead of Ollama's reason - [PR #58670](https://github.com/BerriAI/litellm/pull/58670)
- Fixed Databricks hosted reasoning models losing prior reasoning between turns - [PR #58720](https://github.com/BerriAI/litellm/pull/58720)
- Fixed `AuthenticationError` on Volcengine chat when only `ARK_API_KEY` is set - [PR #58817](https://github.com/BerriAI/litellm/pull/58817)
- Fixed non-JSON Ollama embedding replies raising a raw `JSONDecodeError` instead of a bad gateway error - [PR #58853](https://github.com/BerriAI/litellm/pull/58853)
- Fixed non-streaming Mistral cited answers being cut to the last text chunk - [PR #58856](https://github.com/BerriAI/litellm/pull/58856)
- Fixed `max_retries` being ignored on `nvidia_nim/` chat, so `max_retries=0` still sent three calls - [PR #58861](https://github.com/BerriAI/litellm/pull/58861)
- Fixed 400 for Perplexity Agent API models on `/v1/chat/completions` when the cost map has no matching entry - [PR #58872](https://github.com/BerriAI/litellm/pull/58872)
- Fixed Moonshot 400 errors on agent histories with empty assistant turns or empty text parts - [PR #58884](https://github.com/BerriAI/litellm/pull/58884)
- Fixed Fal Kling 4.5 Preview 480p drafts being priced at $0.197 per second instead of $0.049 - [PR #58984](https://github.com/BerriAI/litellm/pull/58984)
- Fixed Ollama `frequency_penalty` and `presence_penalty` being misapplied or rejected - [PR #59234](https://github.com/BerriAI/litellm/pull/59234)
- Fixed token-ID prompts failing on text completions for `hosted_vllm` and other OpenAI-compatible providers - [PR #59248](https://github.com/BerriAI/litellm/pull/59248)
- Fixed overstated spend for Baseten DeepSeek V4.1 Flash 1214 by lowering its prices - [PR #59350](https://github.com/BerriAI/litellm/pull/59350)
- Fixed the GitHub Copilot token mount error omitting the GHE.com login URL variables, which sent tokens to github.com - [PR #59375](https://github.com/BerriAI/litellm/pull/59375)
- Fixed GitHub Copilot GPT models ignoring tool results sent as text parts - [PR #59378](https://github.com/BerriAI/litellm/pull/59378)
- Fixed forwarded client headers removing all GitHub Copilot headers and causing 400 errors - [PR #59380](https://github.com/BerriAI/litellm/pull/59380)
- Fixed a caller `Authorization` header replacing the GitHub Copilot session token on Responses API calls - [PR #59383](https://github.com/BerriAI/litellm/pull/59383)
- Fixed Databricks Gemini image models returning no image on chat completions, streaming included - [PR #59454](https://github.com/BerriAI/litellm/pull/59454)
- Fixed 404 when a Snowflake `api_base` is already a full Cortex endpoint URL - [PR #59494](https://github.com/BerriAI/litellm/pull/59494)
- Fixed the Fireworks DeepSeek V4.1 Flash 1214 Flex Spot router being costed at the Standard price - [PR #59608](https://github.com/BerriAI/litellm/pull/59608)
- Fixed 500 on `ollama/` requests with GIF, WebP or BMP images when Pillow is not installed - [PR #59618](https://github.com/BerriAI/litellm/pull/59618)
- Fixed `runwayml/happywan_prime` 4K video being costed at the lower 720p rate - [PR #59675](https://github.com/BerriAI/litellm/pull/59675)
- Fixed BitBucket prompt requests ignoring the configured `base_url` - [PR #59726](https://github.com/BerriAI/litellm/pull/59726)
- Fixed `gradient_ai` requests returning 400 `UnsupportedParamsError` for `max_retries` and `user` - [PR #59742](https://github.com/BerriAI/litellm/pull/59742)
- Fixed 500 and lost tool call when a Databricks tool-only reply has no `content` - [PR #59764](https://github.com/BerriAI/litellm/pull/59764)
- Fixed `/vllm/chat/completions` pass-through returning 500 instead of the provider's 429 or 503 - [PR #59946](https://github.com/BerriAI/litellm/pull/59946)
- Changed `github_copilot/gpt-astra-latest` to point to the newly added `github_copilot/gpt-6.3-astra` - [PR #58265](https://github.com/BerriAI/litellm/pull/58265)
- Changed the W&B Nemotron-3-Ultra deprecation date to 2026-12-21 - [PR #58979](https://github.com/BerriAI/litellm/pull/58979)

## LLM API Endpoints

### Responses API

- Fixed errors when a backend like llama.cpp returns a nonstandard incomplete reason such as `context_limit` - [PR #58819](https://github.com/BerriAI/litellm/pull/58819)
- Fixed `reasoning` missing `summary` or requested values on models bridged to chat completions - [PR #58859](https://github.com/BerriAI/litellm/pull/58859)
- Fixed streams failing on malformed usage counts and blocked guarded streams raising `TypeError` or going unlogged, broken since v1.110.0 - [PR #59005](https://github.com/BerriAI/litellm/pull/59005)
- Fixed follow-ups joining the first turn's session or losing history when the earlier turn was not yet logged, broken since v1.113.0 - [PR #59024](https://github.com/BerriAI/litellm/pull/59024)
- Fixed WebSocket `generate: false` warmup input, such as Codex base instructions, never reaching the model - [PR #59166](https://github.com/BerriAI/litellm/pull/59166)
- Fixed 500 on streamed web search with `allowed_tools` and an empty `tool_choice.tools` in responses - [PR #59213](https://github.com/BerriAI/litellm/pull/59213)
- Fixed in-stream `InvalidParameter` errors being retried and reported as 500 instead of 400 - [PR #59300](https://github.com/BerriAI/litellm/pull/59300)
- Fixed streamed reasoning `response.output_item.done` events missing `encrypted_content` - [PR #59312](https://github.com/BerriAI/litellm/pull/59312)
- Fixed proxy file ids in video and image content parts not being resolved before reaching OpenAI - [PR #59444](https://github.com/BerriAI/litellm/pull/59444)
- Fixed HTTP 400 on later turns after Claude used web search alongside a client tool - [PR #59717](https://github.com/BerriAI/litellm/pull/59717)
- Fixed HTTP 500 for a `web_search_call` input item without `id`, which now returns 400 - [PR #59735](https://github.com/BerriAI/litellm/pull/59735)
- Fixed 400s from providers on tool calls with no arguments, which were sent as `"arguments": ""` - [PR #59761](https://github.com/BerriAI/litellm/pull/59761)
- Fixed unsupported Responses operations returning a retried 500 instead of a 400 - [PR #59951](https://github.com/BerriAI/litellm/pull/59951)
- Changed `reasoning_text` content parts to use the `text` field, fixing failed VolcEngine reasoning streams - [PR #59201](https://github.com/BerriAI/litellm/pull/59201)

### Chat Completions

- Added a marker on non-streaming completions to tell missing provider usage apart from a real zero - [PR #59299](https://github.com/BerriAI/litellm/pull/59299)
- Fixed streamed `delta.refusal` chunks being dropped, so refusals no longer look like silence - [PR #58564](https://github.com/BerriAI/litellm/pull/58564)
- Fixed tool names split across stream deltas being cut to the last piece in rebuilt responses - [PR #58586](https://github.com/BerriAI/litellm/pull/58586)
- Fixed wrong or missing `finish_reason` per choice on streams with `n>1` - [PR #58834](https://github.com/BerriAI/litellm/pull/58834), [PR #59140](https://github.com/BerriAI/litellm/pull/59140)
- Fixed streamed chat completions bridged to the Responses API dropping `url_citation` annotations - [PR #58870](https://github.com/BerriAI/litellm/pull/58870)
- Fixed Headroom retrieval failing on chat completions served by Responses API models - [PR #59244](https://github.com/BerriAI/litellm/pull/59244)
- Fixed streams losing another choice's final text, tool call and finish reason when `token_ids` are sent - [PR #59387](https://github.com/BerriAI/litellm/pull/59387)
- Fixed multiple `multi_tool_use.parallel` calls in one message being half expanded and overwriting other tool calls - [PR #59740](https://github.com/BerriAI/litellm/pull/59740)
- Fixed 500 and lost tool call when a bridged Responses stream sends an empty tool argument delta - [PR #59752](https://github.com/BerriAI/litellm/pull/59752)
- Improved the stream timeout error to name the model and the allowed silence - [PR #59525](https://github.com/BerriAI/litellm/pull/59525)

### Anthropic Messages API

- Fixed `/v1/messages` not sending a deployment's `provider_affinity_header` - [PR #51737](https://github.com/BerriAI/litellm/pull/51737)
- Fixed `ANTHROPIC_MESSAGES_MAX_DETACHED_STREAM_DRAINS=0` waiting for another chunk before stopping the stream - [PR #58209](https://github.com/BerriAI/litellm/pull/58209)
- Fixed forced web search on `/v1/messages` repeating until the loop cap and billing about 3x input tokens - [PR #58672](https://github.com/BerriAI/litellm/pull/58672)
- Fixed the proxy safeguards classifier being skipped when a backend reports safeguards as unsupported - [PR #58822](https://github.com/BerriAI/litellm/pull/58822)
- Fixed 400 on `/v1/messages` for non-reasoning OpenAI models such as `gpt-4o-mini`, broken since v1.102.0 - [PR #58891](https://github.com/BerriAI/litellm/pull/58891)
- Fixed dropped or empty replies when a hook returns an invalid HTTP status code, now answered as a 500 - [PR #58956](https://github.com/BerriAI/litellm/pull/58956)
- Fixed Claude Code per-turn effort being rejected or stripped for Databricks on `/v1/messages` - [PR #58994](https://github.com/BerriAI/litellm/pull/58994)
- Fixed 500 instead of 400 for empty `messages` on `/v1/messages` with models served through chat completions - [PR #59173](https://github.com/BerriAI/litellm/pull/59173)
- Fixed missing `llm_provider-*` response headers on non-streaming `/v1/messages` - [PR #59175](https://github.com/BerriAI/litellm/pull/59175)
- Fixed thinking and effort being stripped from deployments flagged `supports_adaptive_thinking` on `/v1/messages` - [PR #59788](https://github.com/BerriAI/litellm/pull/59788)

### Realtime

- Added `translation_config` forwarding to Gemini Live on `/v1/realtime`, so translation can target other languages - [PR #41408](https://github.com/BerriAI/litellm/pull/41408)
- Fixed $0 spend when a client hangs up mid-response, and that turn now counts toward the key's TPM limit - [PR #58647](https://github.com/BerriAI/litellm/pull/58647)
- Fixed transcription sessions without a usable model falling back to `gpt-realtime-whisper`, they now get a 400 - [PR #60064](https://github.com/BerriAI/litellm/pull/60064)

### Images, audio and embeddings

- Fixed Cohere image embed TPM estimates and Azure AI image embeddings returning 404 or no answer - [PR #58666](https://github.com/BerriAI/litellm/pull/58666)
- Fixed forwarded client headers being dropped on `openai/` speech requests - [PR #58814](https://github.com/BerriAI/litellm/pull/58814)
- Fixed 500 on image generation and edits when the provider returns empty or partial `input_tokens_details` - [PR #58815](https://github.com/BerriAI/litellm/pull/58815)
- Fixed false 429s on Voyage and Marengo image inputs and a 400 on Voyage `image_url` data URIs - [PR #59022](https://github.com/BerriAI/litellm/pull/59022)
- Fixed image generation sending an empty prompt after a `pre_call` hook rewrote it as text parts - [PR #59388](https://github.com/BerriAI/litellm/pull/59388)
- Fixed extra embedding params being ignored or rejected by OpenAI-compatible providers like Jina and Databricks - [PR #59746](https://github.com/BerriAI/litellm/pull/59746)
- Fixed missing `x-litellm-model-id` header on `/v1/audio/transcriptions` provider errors - [PR #59759](https://github.com/BerriAI/litellm/pull/59759)
- Fixed DashScope image generation ignoring `watermark`, `negative_prompt`, `seed` and `prompt_extend` - [PR #59768](https://github.com/BerriAI/litellm/pull/59768)
- Fixed 500 on image generation and edits when a deployment `timeout` is saved as a string - [PR #59775](https://github.com/BerriAI/litellm/pull/59775)
- Changed image generation errors to match chat, with internal details redacted and provider headers returned - [PR #58548](https://github.com/BerriAI/litellm/pull/58548)

### Batches and files

- Fixed fine-tuning unsupported provider errors naming the wrong operation and supported providers - [PR #58851](https://github.com/BerriAI/litellm/pull/58851), [PR #58852](https://github.com/BerriAI/litellm/pull/58852)
- Fixed 500 instead of 400 from file endpoints for an unknown provider - [PR #58860](https://github.com/BerriAI/litellm/pull/58860)
- Fixed finished batch costs not counting toward end user spend and budgets - [PR #59323](https://github.com/BerriAI/litellm/pull/59323)
- Fixed null `in_progress_at`, terminal timestamps, and `request_counts` on Vertex AI batches - [PR #59660](https://github.com/BerriAI/litellm/pull/59660)

### Count tokens

- Fixed `encode` and `decode` using the wrong tokenizer for gpt-4o, gpt-4.1 and o3 - [PR #58812](https://github.com/BerriAI/litellm/pull/58812)
- Fixed `ValueError` when counting high-detail images from unreachable URLs or base64 without a `data:` prefix - [PR #59723](https://github.com/BerriAI/litellm/pull/59723)
- Fixed inflated high-detail image token estimates for gpt-4o and gpt-4.1 when the short side is under 768 - [PR #59724](https://github.com/BerriAI/litellm/pull/59724)
- Fixed `/utils/token_counter` returning 400 for history with an assistant refusal part - [PR #59732](https://github.com/BerriAI/litellm/pull/59732)

## Management Endpoints / UI

### Admin UI

- Added `max_parallel_requests` controls for users and Default User Settings - [PR #57017](https://github.com/BerriAI/litellm/pull/57017)
- Added a deployment-wide setting to hide blog content, including the Home "What's new" cards - [PR #57943](https://github.com/BerriAI/litellm/pull/57943)
- Added viewing and editing of virtual key model aliases in Key Info and Edit Key - [PR #58567](https://github.com/BerriAI/litellm/pull/58567)
- Added an opt-in setting to show Agent Hub and MCP Hub on the public AI Hub - [PR #58603](https://github.com/BerriAI/litellm/pull/58603)
- Added a custom pricing toggle and runtime price view on model edit, fixing price edits that were silently dropped - [PR #59324](https://github.com/BerriAI/litellm/pull/59324)
- Added the Moyai logo to Top agents on the Usage page - [PR #59328](https://github.com/BerriAI/litellm/pull/59328)
- Added a switch for prompt cache alerts in the Manage alerts dialog that overrides the YAML value once saved - [PR #59564](https://github.com/BerriAI/litellm/pull/59564)
- Added Beta badges to Prompt cache alerts, Prompt Caching usage, and Provider Cost Reconciliation - [PR #59587](https://github.com/BerriAI/litellm/pull/59587)
- Fixed team key IDs staying clipped after widening the column - [PR #56689](https://github.com/BerriAI/litellm/pull/56689)
- Fixed model and access group filters missing entries from later pages - [PR #56884](https://github.com/BerriAI/litellm/pull/56884)
- Fixed request logs not naming web search or marking it as called - [PR #58595](https://github.com/BerriAI/litellm/pull/58595)
- Fixed the Router Settings page crashing on dict fallback entries - [PR #58667](https://github.com/BerriAI/litellm/pull/58667)
- Fixed failed team member adds hiding the server's reason behind a generic error - [PR #58685](https://github.com/BerriAI/litellm/pull/58685)
- Fixed the Logs page failing to load when guardrail match details are redacted, broken since v1.112.0 - [PR #58721](https://github.com/BerriAI/litellm/pull/58721)
- Fixed the edit-model Team picker being enabled without an Enterprise license, where saving always returned 403 - [PR #58757](https://github.com/BerriAI/litellm/pull/58757)
- Fixed the team model picker not expanding organization access groups and wildcards - [PR #58802](https://github.com/BerriAI/litellm/pull/58802)
- Fixed fractional key budgets showing rounded, such as `$0`, in the Virtual Keys table - [PR #58869](https://github.com/BerriAI/litellm/pull/58869)
- Fixed Usage `Last 7 days` and `Last 30 days` presets including one extra day - [PR #58882](https://github.com/BerriAI/litellm/pull/58882)
- Fixed access group models missing from a team member's Allowed Models picker - [PR #58883](https://github.com/BerriAI/litellm/pull/58883)
- Fixed decision models missing from the Decision model dropdown - [PR #59034](https://github.com/BerriAI/litellm/pull/59034)
- Fixed the login page ignoring `UI_LOGO_PATH` and `UI_LOGO_PATH_DARK`, broken since v1.112.0 - [PR #59171](https://github.com/BerriAI/litellm/pull/59171)
- Fixed Guardrails Monitor showing only 50 log runs, with older and most blocked runs unreachable - [PR #59211](https://github.com/BerriAI/litellm/pull/59211)
- Fixed Admin Settings saves returning 500 unless `STORE_MODEL_IN_DB` is true - [PR #59305](https://github.com/BerriAI/litellm/pull/59305)
- Fixed user search on `/user/list` not matching `user_alias`, the name shown in the table - [PR #59439](https://github.com/BerriAI/litellm/pull/59439)
- Fixed misleading Risk 0/10 badges on unscored guardrails, and blocks now read INTERVENED - [PR #59490](https://github.com/BerriAI/litellm/pull/59490)
- Fixed 404 on deleting or updating credentials whose names had leading or trailing spaces - [PR #59767](https://github.com/BerriAI/litellm/pull/59767)
- Fixed input per-second prices showing as `-` in the Models table and Pricing card - [PR #60062](https://github.com/BerriAI/litellm/pull/60062)
- Changed the model Created By cell on unlicensed proxies to read "Enterprise feature" instead of "Unknown" - [PR #58591](https://github.com/BerriAI/litellm/pull/58591)
- Changed Alerting Settings to label built-in defaults `Default` and unset rows `Not Set` instead of `In Config` - [PR #58880](https://github.com/BerriAI/litellm/pull/58880)
- Changed Create Key to offer an email switch that sends the owner a usable key, replacing "Send Invite Email" - [PR #58887](https://github.com/BerriAI/litellm/pull/58887)
- Changed the Usage page to lead with cost, traffic and request health, with secondary tabs under More - [PR #59481](https://github.com/BerriAI/litellm/pull/59481)
- Changed the Usage fixed-cost card to sit at the bottom, collapsed to one admin-only line until a fee is set - [PR #59866](https://github.com/BerriAI/litellm/pull/59866)
- Removed the Beta badge from the Auto-Routers tab - [PR #58589](https://github.com/BerriAI/litellm/pull/58589)
- Removed LiteLLM Wrapped - [PR #59589](https://github.com/BerriAI/litellm/pull/59589)

### Keys, teams and authentication

- Added a warning log when SSO team sync skips a claimed team that does not exist - [PR #59095](https://github.com/BerriAI/litellm/pull/59095)
- Added SCIM `attribute_mapping.userName` to return the LiteLLM user ID as `userName` for Entra - [PR #59721](https://github.com/BerriAI/litellm/pull/59721)
- Fixed allowed model checks for keys and JWTs when the model is named in the URL path or query - [PR #57188](https://github.com/BerriAI/litellm/pull/57188)
- Fixed access group changes and team alias renames taking about 60s to apply on other replicas - [PR #58362](https://github.com/BerriAI/litellm/pull/58362)
- Fixed 500 instead of 401 for malformed Basic auth on the `/langfuse/*` pass-through - [PR #58651](https://github.com/BerriAI/litellm/pull/58651)
- Fixed 500 instead of 401 for auth failures on a DB-less proxy without `prisma` installed - [PR #58653](https://github.com/BerriAI/litellm/pull/58653)
- Fixed 403 on `/key/update` when a non-admin resends a key's unchanged `permissions`, broken since v1.92.0 - [PR #58668](https://github.com/BerriAI/litellm/pull/58668)
- Fixed `/customer/unblock` not clearing the stored `blocked` flag, and errors when unblocking some ids - [PR #58671](https://github.com/BerriAI/litellm/pull/58671)
- Fixed 400 when an org team requests a model that the org allows through a model access group - [PR #58771](https://github.com/BerriAI/litellm/pull/58771)
- Fixed `/organization/new` accepting invalid `budget_duration` values that reset org spend daily - [PR #58863](https://github.com/BerriAI/litellm/pull/58863)
- Fixed 500 creating member keys after a team's Default Key Duration was cleared - [PR #58864](https://github.com/BerriAI/litellm/pull/58864)
- Fixed 500 on `/team/update` with `team_member_budget` after deleting that budget - [PR #58881](https://github.com/BerriAI/litellm/pull/58881)
- Fixed a failed `/tag/new` leaving a partial tag behind, so retries returned "Tag already exists" - [PR #58885](https://github.com/BerriAI/litellm/pull/58885)
- Fixed 500 from `/key/regenerate` when `soft_budget` or `new_master_key` is sent - [PR #58989](https://github.com/BerriAI/litellm/pull/58989), [PR #59004](https://github.com/BerriAI/litellm/pull/59004)
- Fixed concurrent `/key/regenerate` calls with a grace period locking out the old key - [PR #59041](https://github.com/BerriAI/litellm/pull/59041)
- Fixed 401 when a virtual key retrieves its own managed fine-tuning job - [PR #59048](https://github.com/BerriAI/litellm/pull/59048)
- Fixed `/key/regenerate` revoking the old key on an unreadable `grace_period`, it now returns 400 - [PR #59067](https://github.com/BerriAI/litellm/pull/59067)
- Fixed 404 when managing access groups whose names contain `/` - [PR #59125](https://github.com/BerriAI/litellm/pull/59125)
- Fixed model listing showing uncallable tag names for DB access groups - [PR #59275](https://github.com/BerriAI/litellm/pull/59275)
- Fixed `/key/delete` ignoring the team's `/key/delete` member permission - [PR #59280](https://github.com/BerriAI/litellm/pull/59280)
- Fixed access group responses echoing ignored `model_names` when `model_ids` is sent, or returning `null` for them - [PR #59297](https://github.com/BerriAI/litellm/pull/59297)
- Fixed non-admins setting `blocked` on a model getting the auto-router refusal instead of the blocked flag refusal - [PR #59298](https://github.com/BerriAI/litellm/pull/59298)
- Fixed deleted agents and MCP servers staying listed in access groups - [PR #59309](https://github.com/BerriAI/litellm/pull/59309)
- Fixed keys limited to one access group using deployments from their team's other groups - [PR #59321](https://github.com/BerriAI/litellm/pull/59321)
- Fixed model lists omitting a team's own models when access is granted through an access group tag - [PR #59406](https://github.com/BerriAI/litellm/pull/59406)
- Fixed null team callback settings being saved as the text `None`, which made the callback look configured - [PR #59750](https://github.com/BerriAI/litellm/pull/59750)
- Fixed `/tag` endpoints returning 500 instead of 404 or 400 for missing tags and invalid requests - [PR #59760](https://github.com/BerriAI/litellm/pull/59760)

## AI Integrations

### Guardrails

- Added an opt-in Headroom gateway turn that keeps the prompt cache warm and lets Claude Code get compression - [PR #49776](https://github.com/BerriAI/litellm/pull/49776)
- Added an option to refuse proxy startup when a configured guardrail fails to initialize - [PR #56623](https://github.com/BerriAI/litellm/pull/56623)
- Added support for decisions mode models as `safeguards_classifier_model` for Claude Code auto mode - [PR #59593](https://github.com/BerriAI/litellm/pull/59593)
- Fixed Lakera v2 `post_call` failing on `/v1/responses` and not inspecting `/v1/messages` replies - [PR #54239](https://github.com/BerriAI/litellm/pull/54239)
- Fixed `/v1/messages` guardrails dropping Claude Code's billing header and duplicating or not masking system blocks, broken since v1.112.0 - [PR #55336](https://github.com/BerriAI/litellm/pull/55336)
- Fixed A2A JSON-RPC guardrail errors sending an object instead of a string in `error.message` - [PR #56646](https://github.com/BerriAI/litellm/pull/56646)
- Fixed `/v1/messages` and `/v1/responses` streams refused mid-output by a callback not sending an error event - [PR #58029](https://github.com/BerriAI/litellm/pull/58029)
- Fixed Cisco AI Defense skipping prompt-side rules on requests with tools, so flagged tool output now gets a 400 - [PR #58534](https://github.com/BerriAI/litellm/pull/58534)
- Fixed Noma v2 scans randomly returning 500 or being skipped under concurrent logging - [PR #58680](https://github.com/BerriAI/litellm/pull/58680)
- Fixed the content filter Blocked topics subtitle claiming semantic matching when it only matches keywords - [PR #58683](https://github.com/BerriAI/litellm/pull/58683)
- Fixed Presidio `output_parse_pii` holding back streamed chat responses until generation finished - [PR #58821](https://github.com/BerriAI/litellm/pull/58821)
- Fixed SQL keyword filter blocking harmless words, such as `alter` inside `alternative` - [PR #58871](https://github.com/BerriAI/litellm/pull/58871)
- Fixed content filters with an invalid regex being saved and never enforced, creating one is now rejected - [PR #58877](https://github.com/BerriAI/litellm/pull/58877)
- Fixed Zscaler AI Guard ignoring streaming settings from YAML, the API, and the UI - [PR #59002](https://github.com/BerriAI/litellm/pull/59002)
- Fixed `google_text_moderation` thresholds listed after `callbacks:` being silently ignored - [PR #59090](https://github.com/BerriAI/litellm/pull/59090)
- Fixed CrowdStrike AIDR failing requests with 400 when the input contains a NUL character - [PR #59097](https://github.com/BerriAI/litellm/pull/59097)
- Fixed 500 from `/guardrails/apply_guardrail` on Bedrock blocks with `disable_exception_on_block: true` - [PR #59163](https://github.com/BerriAI/litellm/pull/59163)
- Fixed unified guardrails not running on `/v1/systemone`, `/v1/decisions`, and `/v1/extraction` - [PR #59249](https://github.com/BerriAI/litellm/pull/59249)
- Fixed image generation prompts reaching the provider without pre-call PII masking - [PR #59303](https://github.com/BerriAI/litellm/pull/59303)
- Fixed Presidio giving the same value several numbered tokens, so the model saw one person as many - [PR #59320](https://github.com/BerriAI/litellm/pull/59320)
- Fixed 500 when custom code guardrails pass letter regex flags such as `flags="i"` - [PR #59729](https://github.com/BerriAI/litellm/pull/59729)
- Fixed every request being rejected when the banned keywords list has an empty entry, like a trailing newline - [PR #59741](https://github.com/BerriAI/litellm/pull/59741)
- Fixed Bedrock `during_call` guardrails skipping `/v1/embeddings` input, so it can now be blocked - [PR #59756](https://github.com/BerriAI/litellm/pull/59756)
- Fixed proxy startup crash on a UTF-8 banned keywords file the system locale cannot decode - [PR #59791](https://github.com/BerriAI/litellm/pull/59791)
- Fixed buffered Responses stream text deltas missing in-place guardrail edits shown in the final message - [PR #59840](https://github.com/BerriAI/litellm/pull/59840)
- Fixed failed agent streams with repeated guardrail scans billing 0 and losing the spend log guardrail entry - [PR #59882](https://github.com/BerriAI/litellm/pull/59882)
- Changed Straiker to receive the client's `User-Agent` and session headers, grouping subagent sessions under the parent - [PR #59027](https://github.com/BerriAI/litellm/pull/59027)

### Logging and observability

- Added pushing operational proxy metrics over OTLP as an alternative to multi-worker Prometheus scraping - [PR #57416](https://github.com/BerriAI/litellm/pull/57416)
- Added `litellm.used_client_oauth_token` to OTel v2 generation spans - [PR #58688](https://github.com/BerriAI/litellm/pull/58688)
- Added a configurable repeat interval for model deprecation alerts, which were fixed at once a day - [PR #58689](https://github.com/BerriAI/litellm/pull/58689)
- Added per-team and per-key folders for Azure Data Lake logs - [PR #58748](https://github.com/BerriAI/litellm/pull/58748)
- Added a GCP `severity` field to JSON logs so Cloud Run filters and alerts see LiteLLM errors - [PR #58761](https://github.com/BerriAI/litellm/pull/58761)
- Added per-key and per-team Arize AX project selection with `arize_project_name` on OTel v2 - [PR #59204](https://github.com/BerriAI/litellm/pull/59204)
- Added separate All, Service, and Spend daily alert summaries - [PR #59554](https://github.com/BerriAI/litellm/pull/59554)
- Fixed `sqs_strip_base64_files` also stripping attachments from other logging destinations - [PR #58184](https://github.com/BerriAI/litellm/pull/58184)
- Fixed failed A2A tasks showing as OK on OTel spans and `message/send` spans losing attributes - [PR #58345](https://github.com/BerriAI/litellm/pull/58345)
- Fixed rerank query, documents, and instruction showing in logs and callbacks with redaction on - [PR #58588](https://github.com/BerriAI/litellm/pull/58588)
- Fixed billed failed requests missing from Prometheus spend and tokens and the `spend_tracked` webhook - [PR #58633](https://github.com/BerriAI/litellm/pull/58633)
- Fixed wrong or empty call types on failed non-chat requests, and file listing now logs as `afile_list` - [PR #58634](https://github.com/BerriAI/litellm/pull/58634)
- Fixed missing Prometheus latency metrics on `apply_guardrail` requests - [PR #58656](https://github.com/BerriAI/litellm/pull/58656)
- Fixed `GET /metrics` returning a 307 redirect, which lost all metrics for scrapers that don't follow it - [PR #58660](https://github.com/BerriAI/litellm/pull/58660)
- Fixed startup Prometheus budget metrics skipping keys that have no team - [PR #58663](https://github.com/BerriAI/litellm/pull/58663)
- Fixed request tags missing from Langfuse traces, including after router retries - [PR #58673](https://github.com/BerriAI/litellm/pull/58673)
- Fixed empty key and team aliases in hanging request Slack alerts - [PR #58674](https://github.com/BerriAI/litellm/pull/58674)
- Fixed misspelled `audit_log_callbacks` names being reported as initialized while sending no audit logs - [PR #58690](https://github.com/BerriAI/litellm/pull/58690)
- Fixed empty output on rerank traces sent through `langfuse_otel` - [PR #58855](https://github.com/BerriAI/litellm/pull/58855)
- Fixed PostHog events including the caller's user spend and user max budget - [PR #58858](https://github.com/BerriAI/litellm/pull/58858)
- Fixed `generic_api` logging losing a full batch when its callback timed out - [PR #58868](https://github.com/BerriAI/litellm/pull/58868)
- Fixed proxies on the same host erasing and mixing each other's Prometheus metrics - [PR #58873](https://github.com/BerriAI/litellm/pull/58873)
- Fixed OpenTelemetry Skills API metrics being counted as `chat` and causing "Failed to encode key" errors - [PR #58895](https://github.com/BerriAI/litellm/pull/58895)
- Fixed NVIDIA NIM and Vertex AI rerank adding connection settings to callback `optional_params` - [PR #59069](https://github.com/BerriAI/litellm/pull/59069)
- Fixed Azure Sentinel token failures logging a bare 400 without the Entra error code and description - [PR #59093](https://github.com/BerriAI/litellm/pull/59093)
- Fixed Azure `/v1/responses` content filter details missing from spend logs, OTel spans, and the Logs UI, broken since v1.108.27 - [PR #59124](https://github.com/BerriAI/litellm/pull/59124)
- Fixed OTEL v2 message attributes rendering empty on semconv backends when opted in to the new conventions - [PR #59167](https://github.com/BerriAI/litellm/pull/59167)
- Fixed missing session ID, user agent, and requester IP in spend logs for decision and extraction calls - [PR #59179](https://github.com/BerriAI/litellm/pull/59179)
- Fixed disabling SQS in the UI or with `x-litellm-disable-callbacks: sqs` not stopping `aws_sqs` logging - [PR #59212](https://github.com/BerriAI/litellm/pull/59212), [PR #59224](https://github.com/BerriAI/litellm/pull/59224)
- Fixed OTel `gen_ai` input and output messages missing assistant tool calls - [PR #59308](https://github.com/BerriAI/litellm/pull/59308)
- Fixed `litellm_overhead_latency_metric` help text saying milliseconds when values are in seconds - [PR #59340](https://github.com/BerriAI/litellm/pull/59340)
- Fixed proxy workers freezing while fetching Azure Storage service principal tokens, broken since v1.115.0 - [PR #59389](https://github.com/BerriAI/litellm/pull/59389)
- Fixed rerank callback params masking non-credential fields such as `access_groups` and `cache_key` - [PR #59394](https://github.com/BerriAI/litellm/pull/59394)
- Fixed pass-through routes ignoring the `x-litellm-spend-logs-metadata` header - [PR #59402](https://github.com/BerriAI/litellm/pull/59402)
- Fixed web-search-only Messages streams recording no spend log and firing no success callback - [PR #59711](https://github.com/BerriAI/litellm/pull/59711)
- Fixed Jina embedding callbacks receiving `<built-in function input>` instead of the request input - [PR #59725](https://github.com/BerriAI/litellm/pull/59725)
- Fixed `AttributeError` on later requests when a callback is a callable object or `functools.partial` - [PR #59734](https://github.com/BerriAI/litellm/pull/59734)
- Fixed fractional `LANGSMITH_SAMPLING_RATE` values being ignored, which traced 100% of requests - [PR #59739](https://github.com/BerriAI/litellm/pull/59739)
- Fixed `gen_ai.usage.cost` showing no data instead of $0 for free and on-prem deployments - [PR #59744](https://github.com/BerriAI/litellm/pull/59744)
- Fixed non-ASCII trace input and output showing as `\uXXXX` escapes in Langfuse with `langfuse_otel` - [PR #59766](https://github.com/BerriAI/litellm/pull/59766)
- Changed logging of `input_audio` data to a size placeholder instead of the raw audio - [PR #58443](https://github.com/BerriAI/litellm/pull/58443)
- Changed MLflow embedding traces to use span type `EMBEDDING` instead of `LLM` - [PR #59743](https://github.com/BerriAI/litellm/pull/59743)
- Improved `db_exceptions` alerts to name the exception class and keep the end of the traceback - [PR #58758](https://github.com/BerriAI/litellm/pull/58758)
- Removed the `supabase` logging integration - [PR #59218](https://github.com/BerriAI/litellm/pull/59218)

## Spend Tracking, Budgets and Rate Limiting

### Cost tracking

- Added the 2026-12-16 removal date and successors for the two Meta Muse Spark Contributor models - [PR #58555](https://github.com/BerriAI/litellm/pull/58555)
- Added `usage.cost` to the final streamed `/v1beta/interactions` event when cost in streaming usage is enabled - [PR #58969](https://github.com/BerriAI/litellm/pull/58969)
- Added pricing for Together AI `DeepSeek-V4.1-Flash-1214` and its spot tier - [PR #59039](https://github.com/BerriAI/litellm/pull/59039)
- Added pricing and context limits for `baseten/deepseek-ai/DeepSeek-V4.1-Flash-1214-Fast` - [PR #59086](https://github.com/BerriAI/litellm/pull/59086)
- Added pricing and limits for `gemini-live-1` and `gemini-live-duplex-1` - [PR #59228](https://github.com/BerriAI/litellm/pull/59228)
- Added pricing for Meta Muse Image 2 on Meta and fal.ai - [PR #59256](https://github.com/BerriAI/litellm/pull/59256)
- Added pricing for TypeSafe Jev 1.16, including on Vercel AI Gateway, and repriced `jev-preview` to match it - [PR #59283](https://github.com/BerriAI/litellm/pull/59283)
- Added pricing for Mistral 5 Flash and Nano and newer Novita models, and updated Novita `qwen-mt-plus` pricing - [PR #59484](https://github.com/BerriAI/litellm/pull/59484)
- Added a cost map entry for `meta/muse-realtime-voice-1.0` at $0.02 per minute, not yet callable or billed - [PR #59502](https://github.com/BerriAI/litellm/pull/59502)
- Added pricing for Runway Seedance 2.6, Krea Image 3, and two Fish Audio models - [PR #59794](https://github.com/BerriAI/litellm/pull/59794)
- Added pricing for `fal_ai` Seedance 2.6 text-to-video and image-to-video - [PR #59799](https://github.com/BerriAI/litellm/pull/59799)
- Added pricing for `wandb` Qwen4-35B-A3B and DeepSeek-V4.1-Flash-1214 - [PR #59833](https://github.com/BerriAI/litellm/pull/59833)
- Added pricing for `runwayml/muse_image_2` - [PR #59834](https://github.com/BerriAI/litellm/pull/59834)
- Added model info for `fireworks_ai/accounts/fireworks/routers/glm-5p3-flash-ultrafast` - [PR #60015](https://github.com/BerriAI/litellm/pull/60015)
- Added pricing for `fal_ai/tbc/mischief` Mischief 1 and Mischief 2 image-to-video models - [PR #60136](https://github.com/BerriAI/litellm/pull/60136)
- Fixed cached image input tokens on image requests being billed at the text cache rate - [PR #51740](https://github.com/BerriAI/litellm/pull/51740)
- Fixed fal Mirelo SFX spend counting one sample when `num_samples` is higher or omitted - [PR #58515](https://github.com/BerriAI/litellm/pull/58515)
- Fixed $0 spend on `lyceum/deepseek/deepseek-v4.1-flash-1214` and refreshed EmpirioLabs models and prices - [PR #58562](https://github.com/BerriAI/litellm/pull/58562)
- Fixed $0 spend on Cohere Rerank v5 and other token-priced rerank calls - [PR #58592](https://github.com/BerriAI/litellm/pull/58592)
- Fixed Replicate cost when runtime is read from the `created` and `ended` timestamps - [PR #58649](https://github.com/BerriAI/litellm/pull/58649)
- Fixed image and video costs ignoring `cost_discount_config` and `cost_margin_config` - [PR #58655](https://github.com/BerriAI/litellm/pull/58655)
- Fixed 500 on `/budget/update` when clearing a per-model budget limit with `null` - [PR #58659](https://github.com/BerriAI/litellm/pull/58659)
- Fixed `soft_budget: 0` on a virtual key being treated as no soft budget - [PR #58678](https://github.com/BerriAI/litellm/pull/58678)
- Fixed EmpirioLabs spend missing Linkup search fees and logging $0 for unpriced models - [PR #58829](https://github.com/BerriAI/litellm/pull/58829)
- Fixed $0 spend on Gemini Lyria calls, now billed per generated song - [PR #58830](https://github.com/BerriAI/litellm/pull/58830), [PR #58897](https://github.com/BerriAI/litellm/pull/58897)
- Fixed `/v1/systemone` spend logs recording 0 cache read and write tokens - [PR #58952](https://github.com/BerriAI/litellm/pull/58952)
- Fixed Sail model rates and retirement dates, and added `vertex_ai/meta/muse-ember-1.1` - [PR #59136](https://github.com/BerriAI/litellm/pull/59136)
- Fixed spend undercounting Headroom retrieval requests, which make two upstream calls - [PR #59170](https://github.com/BerriAI/litellm/pull/59170)
- Fixed Gemini Flash, TTS, and Robotics-ER pricing to move to standard rates on January 1, 2027 - [PR #59172](https://github.com/BerriAI/litellm/pull/59172)
- Fixed underbilling for Seedream 5.5 images in the largest size tier - [PR #59182](https://github.com/BerriAI/litellm/pull/59182)
- Fixed some Bedrock, Copilot, Databricks, and Fal prices not reverting to regular rates when promotions end - [PR #59197](https://github.com/BerriAI/litellm/pull/59197)
- Fixed the retirement date for `azure_ai/whisper`, now 2027-02-26 - [PR #59232](https://github.com/BerriAI/litellm/pull/59232)
- Fixed exhausted keys and teams staying blocked after `POST /global/spend/reset` - [PR #59301](https://github.com/BerriAI/litellm/pull/59301)
- Fixed prices sent in `model_info` on the model management API being dropped with a 200 - [PR #59333](https://github.com/BerriAI/litellm/pull/59333), [PR #59537](https://github.com/BerriAI/litellm/pull/59537)
- Fixed fal.ai Happy Wan Prime 4K and H3 Max Turbo pricing and added a Fireworks 1214 Flex router - [PR #59352](https://github.com/BerriAI/litellm/pull/59352)
- Fixed non-streaming bridged `generateContent` responses missing the `x-litellm-response-cost` header - [PR #59354](https://github.com/BerriAI/litellm/pull/59354)
- Fixed PTU deployments billing per token after a price was added through the model update APIs - [PR #59355](https://github.com/BerriAI/litellm/pull/59355)
- Fixed request-supplied prices being ignored for the provider's total when they match the deployment's rates - [PR #59384](https://github.com/BerriAI/litellm/pull/59384)
- Fixed model catalog data for `gpt-6.3-astra`, Crusoe serverless models, and Cohere Parse, including retirement dates - [PR #59413](https://github.com/BerriAI/litellm/pull/59413)
- Fixed custom prices being ignored when a deployment id matches a catalog model name - [PR #59457](https://github.com/BerriAI/litellm/pull/59457)
- Fixed a custom price removed from a deployment being billed again until the proxy restarted - [PR #59524](https://github.com/BerriAI/litellm/pull/59524)
- Fixed flex and priority prices set only in `litellm_params` not billing on chat completions - [PR #59576](https://github.com/BerriAI/litellm/pull/59576)
- Fixed batches ignoring `base_model` pricing on deployments that set only a base model - [PR #59582](https://github.com/BerriAI/litellm/pull/59582)
- Fixed Bedrock spend capture rate reading too high by summing every Bedrock service by default, broken since v1.114.0 - [PR #59715](https://github.com/BerriAI/litellm/pull/59715)
- Fixed spend going to the failed primary when a client disconnects after a mid-stream fallback - [PR #59719](https://github.com/BerriAI/litellm/pull/59719)
- Fixed Hugging Face TEI rerank always costing $0, ignoring the configured `input_cost_per_query` - [PR #59773](https://github.com/BerriAI/litellm/pull/59773)
- Fixed Databricks prices for `deepseek-v4-1-flash-1214`, `gpt-6-3-astra`, and `jev-1-16` - [PR #59836](https://github.com/BerriAI/litellm/pull/59836)
- Fixed model price checks calling provider servers and Lemonade limits being read from the wrong server - [PR #60268](https://github.com/BerriAI/litellm/pull/60268)
- Changed fal Vidu Q4 video prices to the post-promotion rate, as logged spend was 30% under the bill - [PR #58162](https://github.com/BerriAI/litellm/pull/58162)
- Changed `meta/muse-ember-1.1` to its regular rates now that the free launch period has ended - [PR #59085](https://github.com/BerriAI/litellm/pull/59085)
- Changed the suggested successor for four older Gemini Live models to `gemini/gemini-live-1` - [PR #59233](https://github.com/BerriAI/litellm/pull/59233)
- Changed custom-priced deployments to bill the provider's returned total cost instead of the custom price by default - [PR #59332](https://github.com/BerriAI/litellm/pull/59332)
- Changed the listed successor of `chatgpt/gpt-5.5` from `chatgpt/gpt-6.1-sol` to GPT-6.2 Sol - [PR #59456](https://github.com/BerriAI/litellm/pull/59456) {/* keep-model-ids */}
- Changed partly custom-priced deployments to bill unset token rates at cost map rates instead of $0 - [PR #59503](https://github.com/BerriAI/litellm/pull/59503)
- Changed model info routes to list the prices that actually bill and where they come from - [PR #59506](https://github.com/BerriAI/litellm/pull/59506), [PR #59590](https://github.com/BerriAI/litellm/pull/59590)
- Changed `base_model` deployments to bill the provider's usage block total by default, including on streams - [PR #59528](https://github.com/BerriAI/litellm/pull/59528)
- Changed `github_copilot/kimi-latest` to Kimi K3.1 Pro and added `github_copilot/gemini-helium` - [PR #59796](https://github.com/BerriAI/litellm/pull/59796)

## MCP Gateway

- Added per-client OAuth resource metadata documents for delegated MCP sign-in - [PR #58750](https://github.com/BerriAI/litellm/pull/58750)
- Added image upload for MCP server logos in the Admin UI - [PR #58958](https://github.com/BerriAI/litellm/pull/58958)
- Added MCP server and Skills Hub tools to LiteAdmin, discoverable on a freshly started gateway - [PR #59704](https://github.com/BerriAI/litellm/pull/59704)
- Fixed clients being rejected after following a scope challenge from a 403 on shared `/mcp` - [PR #57571](https://github.com/BerriAI/litellm/pull/57571)
- Fixed a generic success-status page on OAuth `/callback` when the state cookie is missing - [PR #58123](https://github.com/BerriAI/litellm/pull/58123)
- Fixed `tools/list` being JWT signed where `mcp_jwt_signer` is not enabled, causing upstream 401s - [PR #59718](https://github.com/BerriAI/litellm/pull/59718)
- Fixed server list showing `description: null` when `mcp_info.description` is null or empty - [PR #59733](https://github.com/BerriAI/litellm/pull/59733)
- Changed tool access so tools are hidden and calls rejected when a key's tool permissions cannot be verified - [PR #59560](https://github.com/BerriAI/litellm/pull/59560)
- Removed the legacy `public_mcp_hub_strict_whitelist` hub mode, so the public MCP hub follows only the publish list - [PR #58719](https://github.com/BerriAI/litellm/pull/58719)

## Agents, SDK and other changes

### Agents

- Added scheduled refresh of cached Skills Hub skills from their sources - [PR #58418](https://github.com/BerriAI/litellm/pull/58418)
- Added scheduled refresh for token-protected Skills Hub sources, with one token per Git host - [PR #58449](https://github.com/BerriAI/litellm/pull/58449)
- Added beta memory with content search and native MCP tools alongside `/v1/memory` - [PR #59860](https://github.com/BerriAI/litellm/pull/59860), [PR #60050](https://github.com/BerriAI/litellm/pull/60050)
- Fixed "Agent not found" in the dashboard for team-granted agents when default deny is on - [PR #57899](https://github.com/BerriAI/litellm/pull/57899)
- Fixed `-32600 Invalid Request` when streaming from `a2a/<agent>` models backed by a2a-sdk agents - [PR #59749](https://github.com/BerriAI/litellm/pull/59749)

### SDK

- Added `--team` and `LITELLM_PROXY_TEAM` to `lite login` for choosing a team from the shell - [PR #51877](https://github.com/BerriAI/litellm/pull/51877)
- Added `best_effort` as an alias for `drop_params` in the SDK and proxy - [PR #59215](https://github.com/BerriAI/litellm/pull/59215)
- Fixed one failed call resetting `litellm.num_retries` to `None`, which turned off retries for later calls - [PR #58657](https://github.com/BerriAI/litellm/pull/58657)
- Fixed `validate_environment` reporting a missing key when `OR_API_KEY` or a Voyage AI alternate key name is set - [PR #58811](https://github.com/BerriAI/litellm/pull/58811)
- Fixed Windows installs re-downloading `tiktoken` caches and failing with `FileNotFoundError` or when offline - [PR #58876](https://github.com/BerriAI/litellm/pull/58876)
- Fixed model info and cost helpers starting the GitHub Copilot or ChatGPT device login and blocking when signed out - [PR #59379](https://github.com/BerriAI/litellm/pull/59379)
- Fixed requests going out on another caller's `shared_session` because the cached async client was reused - [PR #59543](https://github.com/BerriAI/litellm/pull/59543)
- Fixed `trim_messages` not trimming for provider-prefixed model names like `openai/gpt-4o` - [PR #59722](https://github.com/BerriAI/litellm/pull/59722)
- Fixed `additional_drop_params` ignoring nested keys written with escaped dots - [PR #59730](https://github.com/BerriAI/litellm/pull/59730)
- Fixed `TypeError` when passing `timeout` to `client.http.request` - [PR #59731](https://github.com/BerriAI/litellm/pull/59731)
- Fixed `BudgetManager.projected_cost` crashing on image, tool call and content-free messages - [PR #59738](https://github.com/BerriAI/litellm/pull/59738)
- Fixed `mock_tool_calls` being dropped when `stream=True` - [PR #59758](https://github.com/BerriAI/litellm/pull/59758)
- Fixed sync `Router.text_completion` sending the model alias and skipping retries and fallbacks - [PR #59797](https://github.com/BerriAI/litellm/pull/59797)

### Other

- Added an option for pass-through routes to forward body keys named like LiteLLM params, such as `metadata` - [PR #58913](https://github.com/BerriAI/litellm/pull/58913)
- Added `supported_endpoints` to `/v1/models` for models that declare it - [PR #59859](https://github.com/BerriAI/litellm/pull/59859)
- Added threaded comments on artifacts in the reader, which agents can read, address, and resolve - [PR #59871](https://github.com/BerriAI/litellm/pull/59871), [PR #60049](https://github.com/BerriAI/litellm/pull/60049)
- Fixed error responses showing only a code like `invalid_request` in `error.message` instead of the reason - [PR #59040](https://github.com/BerriAI/litellm/pull/59040)
- Fixed `Stream consumed` errors on A2A, cache delete, and queue routes for form-labelled JSON, now 415 - [PR #59169](https://github.com/BerriAI/litellm/pull/59169), [PR #59200](https://github.com/BerriAI/litellm/pull/59200)
- Fixed CLI credential `get` and `delete` hitting the wrong credential for names with `?` or `#` - [PR #59747](https://github.com/BerriAI/litellm/pull/59747)
- Fixed `/model/info` returning 500 when any deployment has a non-string `model_info.mode` - [PR #59801](https://github.com/BerriAI/litellm/pull/59801)
- Fixed rerank and transcription 429s losing `Retry-After` and custom headers - [PR #59947](https://github.com/BerriAI/litellm/pull/59947)
- Removed the OpenAI and Azure Assistants API, which both providers have retired - [PR #58361](https://github.com/BerriAI/litellm/pull/58361)
- Removed `mode: evaluation` for decision models, the dashboard and Terraform now accept only `mode: decisions` - [PR #59037](https://github.com/BerriAI/litellm/pull/59037)

## Performance / Loadbalancing / Reliability improvements

### Routing and fallbacks

- Added a warning when `model_info` is nested under `litellm_params`, where it is ignored and custom pricing is lost - [PR #59295](https://github.com/BerriAI/litellm/pull/59295)
- Fixed 500 from the semantic auto-router when embeddings fail at cold start, it now uses the default model - [PR #57992](https://github.com/BerriAI/litellm/pull/57992)
- Fixed sync `Router.completion` ignoring `total_timeout` when retrying and falling back - [PR #58608](https://github.com/BerriAI/litellm/pull/58608)
- Fixed validation errors managing stored models that set `provider_affinity_header` or `daily_reset_time` - [PR #58749](https://github.com/BerriAI/litellm/pull/58749)
- Fixed per-request `fallbacks` sent as multipart form fields being ignored - [PR #58867](https://github.com/BerriAI/litellm/pull/58867)
- Fixed `least-busy` routing overloading a deployment after its Redis in-flight counter expired - [PR #59306](https://github.com/BerriAI/litellm/pull/59306)
- Fixed `-latest` names mapped in `model_group_alias` returning 400 or hitting and billing the wrong model, broken since v1.114.0 - [PR #59338](https://github.com/BerriAI/litellm/pull/59338)
- Fixed `previous_models` reporting `MidStreamFallbackError` instead of the provider error after a stream fallback - [PR #59438](https://github.com/BerriAI/litellm/pull/59438)
- Fixed `simple-shuffle` accepting negative or non-finite `weight`, `rpm`, and `tpm` and routing wrongly - [PR #59450](https://github.com/BerriAI/litellm/pull/59450)
- Fixed `response.model` showing the provider model instead of the requested name after an order fallback - [PR #59473](https://github.com/BerriAI/litellm/pull/59473)
- Fixed 500 or 400 instead of 429 when a fallback group has no deployment left, broken since v1.115.0 - [PR #59629](https://github.com/BerriAI/litellm/pull/59629)
- Fixed updated `max_parallel_requests` limits being ignored for up to 10 minutes or until restart - [PR #59710](https://github.com/BerriAI/litellm/pull/59710)
- Fixed pass-through 429s not cooling down the rate limited deployment - [PR #59713](https://github.com/BerriAI/litellm/pull/59713)
- Fixed 500 on `GET /auto_router/session` for callers without an API key, which now get a 404 - [PR #59771](https://github.com/BerriAI/litellm/pull/59771)
- Fixed a filter callback's 429 becoming a 500 without `Retry-After` on pass-through routes - [PR #59949](https://github.com/BerriAI/litellm/pull/59949), [PR #59954](https://github.com/BerriAI/litellm/pull/59954)
- Fixed a non-string `model_info.mode` breaking `GET /model_group/info` and returning 500 on chat - [PR #60059](https://github.com/BerriAI/litellm/pull/60059)
- Changed timed-out video and container creates to fail once without retry or fallback, avoiding duplicate billed jobs - [PR #58945](https://github.com/BerriAI/litellm/pull/58945)
- Changed `POST /model/update` to follow the same rules as `PATCH /model/{id}/update` - [PR #59472](https://github.com/BerriAI/litellm/pull/59472)

### Caching

- Fixed provider `budget_reset_at` showing a date in 2083 when running without Redis - [PR #58662](https://github.com/BerriAI/litellm/pull/58662)
- Fixed `prompt_cache_breakpoint` causing 400s or no caching for Claude on Databricks and Vercel AI Gateway - [PR #58937](https://github.com/BerriAI/litellm/pull/58937)
- Fixed updating or incrementing a key in a full in-memory cache evicting another live entry - [PR #59441](https://github.com/BerriAI/litellm/pull/59441)
- Fixed editing `supported_call_types` on one cache also changing other caches - [PR #59728](https://github.com/BerriAI/litellm/pull/59728)
- Fixed cached `completion` and `acompletion` calls crashing when `cache=None` is passed - [PR #59753](https://github.com/BerriAI/litellm/pull/59753)

### Deployment

- Added allowed tools and AWS SigV4 settings to the Terraform `litellm_mcp_server` resource - [PR #58383](https://github.com/BerriAI/litellm/pull/58383)
- Added team fallback management to Terraform `litellm_team` through `router_settings_fallbacks` - [PR #58578](https://github.com/BerriAI/litellm/pull/58578)
- Added `server_metadata` to Terraform `litellm_team`, with metadata updates that only change declared keys - [PR #58579](https://github.com/BerriAI/litellm/pull/58579)
- Added cache token pricing and cost drift detection to the Terraform `litellm_model` resource - [PR #58580](https://github.com/BerriAI/litellm/pull/58580)
- Added `LITELLM_SALT_KEY` rotation at boot with `LITELLM_MIGRATE_FROM_SALT_KEY`, keeping stored credentials - [PR #58756](https://github.com/BerriAI/litellm/pull/58756)
- Fixed Terraform `litellm_team` and `litellm_key` dropping `0` limits, and team limits that could not be cleared - [PR #58581](https://github.com/BerriAI/litellm/pull/58581)
- Fixed a false "Not all views exist in db" startup warning when `DATABASE_URL` sets `?schema=` - [PR #58886](https://github.com/BerriAI/litellm/pull/58886)
- Fixed background jobs misfiring and running out of memory around DST changes on hosts in DST time zones, broken since v1.98.0 - [PR #58916](https://github.com/BerriAI/litellm/pull/58916)
- Fixed the proxy exiting at startup when stdout cannot encode the startup banner, such as with cp1252 - [PR #59762](https://github.com/BerriAI/litellm/pull/59762)
- Fixed `/ui` returning 404 on pip installs because PyPI wheels shipped without the Admin UI, broken since v1.114.0 - [PR #60755](https://github.com/BerriAI/litellm/pull/60755)
- Changed bundled dependencies to Papaparse 5.7.1 in the dashboard and sqlparse 0.6.1 in the proxy image - [PR #59884](https://github.com/BerriAI/litellm/pull/59884)
- Changed the Docker base image to Wolfi with glibc 2.44-r39, OpenSSL 4.0.4-r6, and zlib 1.4-r1 - [PR #60782](https://github.com/BerriAI/litellm/pull/60782)

### Performance

- Fixed extra memory held by duplicate image copies during image edits with a pre-call guardrail, broken since v1.104.0 - [PR #59423](https://github.com/BerriAI/litellm/pull/59423)
- Improved per-request overhead from the custom pricing check - [PR #58953](https://github.com/BerriAI/litellm/pull/58953)
- Improved router startup and database model load time on proxies with many deployments - [PR #59994](https://github.com/BerriAI/litellm/pull/59994)

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.115.0...v1.116.0
