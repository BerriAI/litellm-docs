---
title: "LiteLLM v1.115.0 adds Gateway Chat, artifacts and per-key IP limits"
description: "Adds persistent Gateway Chat, gateway-hosted artifacts, Antigravity support, Allowed IPs on virtual keys and identity-aware proxy sign-in."
slug: "v1-115-0"
date: 2026-12-22T21:48:39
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

Fixed in [`v1.115.1`](/release_notes/v1.115.1/v1-115-1). Upgrade with `pip install 'litellm[proxy]==1.115.1'`.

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
docker.litellm.ai/berriai/litellm:1.115.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.115.0'
```

</TabItem>
</Tabs>

This release is published as [`ghcr.io/berriai/litellm:v1.115.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm). See the [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.115.0) and the full [releases page](https://github.com/BerriAI/litellm/releases).

These notes compare `v1.115.0` with [`v1.114.0`](/release_notes/v1.114.0/v1-114-0), the previous stable release, and leave out changes that `v1.114.0` already shipped. Changes added to the release line after rc.1 are under [Included after the v1.115.0-rc.1 cut](#included-after-the-v11150-rc1-cut). The release adds eight database migrations. The `v1.115.0` tag points at [`ef506e3`](https://github.com/BerriAI/litellm/commit/ef506e3adba5ac880e315514593d6fa479cfe146).

:::danger Breaking Changes

Changes from [`v1.114.0`](/release_notes/v1.114.0/v1-114-0), the previous stable release, that need action when upgrading.

**Spend reconciliation runs only when `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` is set.** Without it, `GET /spend/capture_rate` returns 404, the scheduled `spend_capture_rate_check` job skips its run, and the Usage page hides Provider Cost Reconciliation. Set the environment variable to `true` and restart the proxy to keep using it. See [PR #59838](https://github.com/BerriAI/litellm/pull/59838).

**Prompt cache alerts run only when `LITELLM_ENABLE_EXPERIMENTAL_PROMPT_CACHE_ALERTS=true` is set.** Without it, alerts stop firing even with `general_settings.prompt_cache_alerts: true`, and the Usage page hides the Prompt Caching tab and its analytics. Set the environment variable to `true` and restart the proxy to keep using it. Nothing saved is deleted, so your config and existing alerts come back when the flag is set. See [PR #59838](https://github.com/BerriAI/litellm/pull/59838).

**If your MCP server uses an internal identity provider, allow its hostname before you upgrade.** An MCP server can tell LiteLLM where to exchange an OAuth code for a token. If that URL points to a private address, LiteLLM now checks that you approved the destination before it sends credentials. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

Add the hostname to `config.yaml`, even for existing servers. This also applies to endpoints discovered through an `issuer` and to **Authorize & Fetch Token** in the Admin UI.

```yaml
general_settings:
  user_url_allowed_hosts:
    - idp.corp.internal
```

This list replaces `litellm_settings.user_url_allowed_hosts`. Copy over any hosts you already allow. Prefer allowing individual hosts. Setting `general_settings.user_url_validation: false` restores the previous behavior but also disables URL checks outside MCP.

**If you use an HTTP proxy, check DNS from the host or pod running LiteLLM.** LiteLLM now resolves the hostname to check the destination. If only your HTTP proxy can resolve it, sign-in can return 503 even for a public provider like Okta. For client credentials, you can set the final `token_url` in `config.yaml`. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

**Use the final URLs for MCP sign-in.** A redirect can send credentials to a different endpoint. LiteLLM no longer follows redirects on token or registration requests, even on the same host. Set `token_url` and `registration_url` to the endpoints that handle those requests. Browser redirects during sign-in still work. If the MCP server URL itself redirects to a login page on another host, clients can see an empty tool list. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

**OpenAPI tools can no longer follow redirects to another host.** Set the final base URL directly. If the spec's `servers` field points to an internal API, set that API as the base URL or allow its hostname. Same-origin redirects and HTTP-to-HTTPS upgrades on the same host still work. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

**Custom code guardrails no longer receive the full authentication object.** A guardrail that checks the caller's team only needs the team ID. LiteLLM now passes plain values by default so your code can make that check without access to the rest of the key record. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

Search your guardrails for `user_api_key_auth`. Reading it directly can fail the request with a 500. If you use `.get()`, it returns `None`.

```python
# Before
team_id = request_data["metadata"]["user_api_key_auth"].team_id

# After
team_id = request_data["team_id"]
```

For user IDs, use `request_data["user_id"]` or `request_data["end_user_id"]`. The `user_api_key_*` fields you read directly from metadata still work. On streamed `/v1/messages` requests, read tool names with `tc["function"]["name"]`. Setting `full_request_metadata: true` restores other metadata but leaves out `user_api_key_auth`.

**Failed requests now exclude custom guardrail charges by default.** Previously, request metadata could affect what a failed call cost. LiteLLM now calculates the charge from its own records. To keep billing custom guardrail charges on failed requests, set `general_settings.bill_all_guardrail_entries_on_failure: true`. Logging callbacks see only the billed charges. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

**Reported agent spend can increase after you upgrade.** When a guardrail added metadata, LiteLLM could count a request toward the key's spend but miss it in the agent's total. LiteLLM now attributes that spend to the authenticated agent. [PR #56814](https://github.com/BerriAI/litellm/pull/56814)

If you use `actor_agent_id`, `target_agent_id`, `billing_agent_id`, `agent_execution_mode` or `verified_human_user_id` as custom labels, rename them. LiteLLM sets those fields. You can still send `agent_id`.

**Key restrictions now apply even if the client sends the wrong `Content-Type`.** When a client labeled JSON as form data, the key check could miss the requested model. LiteLLM now checks the same body it routes and can return 401 or 403 if the key disallows the model. Send JSON with `Content-Type: application/json`. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

**Only proxy admins can invite proxy admins or proxy admin viewers.** Those roles apply across the proxy, even if the user belongs to your team. If you're a team or organization admin, ask a proxy admin to send the invitation. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

**`POST /user/bulk_update` now checks fields before it updates everyone.** With `all_users: true`, unsupported fields return 400. Send `models`, `allowed_cache_controls` and `policies` as lists of strings. For fields that require individual updates, use the `users` list. [PR #59547](https://github.com/BerriAI/litellm/pull/59547)

**Fixed `POST /model/update` dropping stored `litellm_params` such as guardrails, `policies` and `request_timeout`.** Upgrade the LiteLLM Terraform provider with the proxy, and stop sending `null` for model params you want to keep. See [PR #57412](https://github.com/BerriAI/litellm/pull/57412).

**Changed `/v1/responses` to refuse reasoning `mode` and `context` with a 400 on providers that silently ignored them.** Set `drop_params` if `/v1/responses` calls send reasoning `mode` or `context` to providers that do not support them. See [PR #56415](https://github.com/BerriAI/litellm/pull/56415).

**Added `gpt-6.3-astra` pricing, and `gpt-astra-latest` now points to it.** Calls that use Pro mode or `service_tier: "ultrafast"` return a 400 on GPT-6.3 Astra. Call `gpt-6.2-astra` by name to keep the old version. See [PR #58143](https://github.com/BerriAI/litellm/pull/58143).

**Changed DeepInfra rerank results to be sorted by relevance score and to honor `top_n`.** Read `index` on each DeepInfra rerank result, since results are now sorted by relevance score. See [PR #57320](https://github.com/BerriAI/litellm/pull/57320).

**Added fleet-wide models managed from the control plane, which also resets drifted fleet team budgets.** Move dataplane edits to fleet team budgets into the fleet team definition, or the control plane overwrites them. See [PR #55606](https://github.com/BerriAI/litellm/pull/55606).

:::

If you upgrade from a release before `v1.114.0`, also read the [v1.114.0 breaking changes](/release_notes/v1.114.0/v1-114-0).

Two changes from the 1.114 patch releases are not in `v1.115.0` yet. They are the `scim_settings.attribute_mapping.userName` setting from [`v1.114.2`](/release_notes/v1.114.2/v1-114-2), and the FireRouter response headers on `/v1/messages`, `generateContent` and Interactions from [`v1.114.1`](/release_notes/v1.114.1/v1-114-1). Both are in [`v1.115.1`](/release_notes/v1.115.1/v1-115-1) and [`v1.116.0`](/release_notes/v1.116.0/v1-116-0). {/* keep-version-note */}

## Key Highlights

- **Other**: added persistent Gateway Chat with the `litellm.chat` SDK, AI SDK endpoints and a dashboard chat UI - [PR #57323](https://github.com/BerriAI/litellm/pull/57323)
- **MCP** In a test with 20 servers, `tools/list` returned the same 20 tools and cut database reads for permission checks from 105 to 5. [PR #58158](https://github.com/BerriAI/litellm/pull/58158)
- **MCP**: added gateway-hosted artifacts published through MCP tools, off until an admin enables them - [PR #57337](https://github.com/BerriAI/litellm/pull/57337)
- **Other providers**: added Antigravity support to relay Google subscription traffic through LiteLLM with dual auth - [PR #56092](https://github.com/BerriAI/litellm/pull/56092)
- **Keys, teams and auth**: added Allowed IPs to restrict a virtual key to specific networks - [PR #57543](https://github.com/BerriAI/litellm/pull/57543)
- **Keys, teams and auth**: added identity-aware proxy JWT sign-in across the proxy and dashboard - [PR #57340](https://github.com/BerriAI/litellm/pull/57340)
- **Admin UI**: added the Admin UI at `/ui/` on the control plane, with a selector to manage every dataplane from one sign-in - [PR #54072](https://github.com/BerriAI/litellm/pull/54072), [PR #54073](https://github.com/BerriAI/litellm/pull/54073)
- **Cost tracking and pricing**: fixed missing spend row when a client disconnects before the first stream chunk - [PR #56957](https://github.com/BerriAI/litellm/pull/56957)
- **AWS Bedrock**: fixed Bedrock 400 and 403 errors when a `model_id` ARN or `api_base` is in another region, broken since v1.112.0 - [PR #56604](https://github.com/BerriAI/litellm/pull/56604)
- **Routing and fallbacks**: fixed configured fallback targets ignoring `_target_order`, which retried the same deployment, broken since v1.110.0 - [PR #57401](https://github.com/BerriAI/litellm/pull/57401)

## Included after the v1.115.0-rc.1 cut

- **MCP** LiteLLM now checks where it sends OAuth credentials and which destinations OpenAPI tools can call. See **Breaking Changes** if you use internal endpoints or redirects. (rc.2) [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **Guardrails** Custom code receives plain values by default. Failed requests exclude custom guardrail charges unless you enable `bill_all_guardrail_entries_on_failure`. (rc.2) [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **Requests** LiteLLM applies the key's model restrictions even if the body and `Content-Type` disagree. It also accepts JSON encoded as UTF-16. (rc.2) [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **Spend logs** LiteLLM now keeps the spend row when a field has the wrong type. For example, if `agent_id` is a list, LiteLLM leaves that field empty. (rc.2) [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **User management** LiteLLM checks the invitee's current role and validates bulk updates. CLI sign-in preserves existing user metadata when it adds SSO attributes. (rc.2) [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **Budgets and permissions** LiteLLM saves per-model budgets when you create a customer or copy a team's default budget to a member. It also saves MCP tool permissions when you create an organization. (rc.2) [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **Customers** You can now set `model_rpm_limit` and `model_tpm_limit` for models like `gpt-4o` when you call `POST /customer/new`. In rc.2, the same request could return 422. [PR #59804](https://github.com/BerriAI/litellm/pull/59804)
- **Vertex AI and Gemini:** Changed Gemini request handling to read model behavior from `gemini_` cost map flags before the model name - [PR #59507](https://github.com/BerriAI/litellm/pull/59507)
- **Cost tracking and pricing:** Changed spend reconciliation and prompt cache alerts to stay off unless their `LITELLM_ENABLE_EXPERIMENTAL_*` flag is on - [PR #59838](https://github.com/BerriAI/litellm/pull/59838)

The MCP, guardrail and request changes also ship in [`v1.108.33`](/release_notes/v1.108.33/v1-108-33), [`v1.112.9`](/release_notes/v1.112.9/v1-112-9), [`v1.113.7`](/release_notes/v1.113.7/v1-113-7) and [`v1.114.1`](/release_notes/v1.114.1/v1-114-1), and the last two changes in [`v1.114.2`](/release_notes/v1.114.2/v1-114-2). {/* keep-version-note */}

## New Models / Updated Models

### Amazon Bedrock

- Added cost map rows for `global.openai.gpt-6.3-astra` and `us.openai.gpt-6.3-astra` on Bedrock - [PR #58146](https://github.com/BerriAI/litellm/pull/58146)
- Added the 2027-05-09 end of life date to Bedrock Stability AI cost map rows - [PR #58196](https://github.com/BerriAI/litellm/pull/58196)
- Removed the Amazon Nova Canvas image translators, since AWS retired the model on September 30, 2026 - [PR #57634](https://github.com/BerriAI/litellm/pull/57634)
- Fixed text written before the JSON mode tool call being dropped on Bedrock and Vertex Claude - [PR #48757](https://github.com/BerriAI/litellm/pull/48757)
- Fixed Bedrock 400 and 403 errors when a `model_id` ARN or `api_base` is in another region, broken since v1.112.0 - [PR #56604](https://github.com/BerriAI/litellm/pull/56604)
- Fixed Bedrock HTTP 400 when a Responses API request names a specific function in `tool_choice` - [PR #56697](https://github.com/BerriAI/litellm/pull/56697)
- Fixed Bedrock deployments ignoring their own tools-with-reasoning setting when choosing the upstream endpoint - [PR #56961](https://github.com/BerriAI/litellm/pull/56961)
- Fixed Amazon Ergo on Bedrock Converse returning 400 for `temperature`, `top_p` and `stop` - [PR #57002](https://github.com/BerriAI/litellm/pull/57002)
- Fixed Bedrock audio transcription ignoring `api_key` and `AWS_BEARER_TOKEN_BEDROCK` - [PR #57516](https://github.com/BerriAI/litellm/pull/57516)
- Fixed 500 on Bedrock pass-through when an `x-pass-` header has non-ASCII characters, broken since v1.111.0 - [PR #57640](https://github.com/BerriAI/litellm/pull/57640)
- Fixed hosted `web_search` being stripped from `/v1/responses` requests to Bedrock runtime - [PR #58019](https://github.com/BerriAI/litellm/pull/58019)
- Fixed recovered 400 and 403 errors in Bedrock fallback retries being hidden from callbacks and headers - [PR #58168](https://github.com/BerriAI/litellm/pull/58168)
- Fixed `output_config.effort` being dropped for Converse Claude on `/v1/messages` without `thinking` - [PR #58221](https://github.com/BerriAI/litellm/pull/58221)

### Anthropic

- Fixed streamed requests not logging `service_tier` in `metadata.usage_object` - [PR #56882](https://github.com/BerriAI/litellm/pull/56882)
- Fixed advisor tokens being billed at the executor model's rates instead of the advisor model's - [PR #57239](https://github.com/BerriAI/litellm/pull/57239)
- Fixed recovered 400 retries in the `/v1/messages` adapters being invisible in logs and headers - [PR #58175](https://github.com/BerriAI/litellm/pull/58175)
- Fixed 400 on Bedrock Opus 4.1 for a replayed tool turn with unsigned thinking, broken since v1.112.0 - [PR #58199](https://github.com/BerriAI/litellm/pull/58199)

### Azure

- Fixed the batch input file ownership check being skipped for over-encoded Azure request paths - [PR #56472](https://github.com/BerriAI/litellm/pull/56472)
- Fixed global Azure API keys overriding per-deployment Entra ID credentials on non-chat endpoints - [PR #57927](https://github.com/BerriAI/litellm/pull/57927)

### Gemini and Vertex AI

- Added operator-listed `requester_metadata` keys as billing labels on Vertex Claude calls - [PR #57084](https://github.com/BerriAI/litellm/pull/57084)
- Added pricing for `vertex_ai/gemini-nano-banana-3` and `vertex_ai/gemini-robotics-er-2-streaming-preview` - [PR #57189](https://github.com/BerriAI/litellm/pull/57189)
- Added cost tracking for `gemini/gemini-nano-banana-3` - [PR #57205](https://github.com/BerriAI/litellm/pull/57205)
- Added a shutdown date for `gemini/lyria-realtime-exp` and updated the 3.1 Flash Image replacement model - [PR #57236](https://github.com/BerriAI/litellm/pull/57236)
- Fixed 400s on tuned Vertex Gemini endpoints that lost thought signatures, and on tuple tool calls - [PR #56671](https://github.com/BerriAI/litellm/pull/56671)
- Fixed malformed empty Gemini replies losing the finish reason and `x-goog-request-id` in error details - [PR #56909](https://github.com/BerriAI/litellm/pull/56909)
- Fixed cost not being recorded when retrieving a raw Vertex batch id - [PR #56923](https://github.com/BerriAI/litellm/pull/56923)
- Fixed `retry_policy` re-sending Gemini image refusals and text-only answers as new billed calls, broken since v1.113.0-rc.1 - [PR #57195](https://github.com/BerriAI/litellm/pull/57195)
- Fixed slow 500 on Vertex batch uploads with a refused line when Claude rows have unreachable images, broken since v1.114.0 - [PR #57702](https://github.com/BerriAI/litellm/pull/57702)
- Fixed Gemini image generation dropping caller `labels` and requester metadata labels - [PR #57737](https://github.com/BerriAI/litellm/pull/57737)
- Fixed Discovery Engine rank requests that omit `model` logging $0 spend - [PR #57841](https://github.com/BerriAI/litellm/pull/57841)
- Fixed Gemini Embedding 2 refusing WebP, BMP, HEIC, HEIF and AVIF images - [PR #58111](https://github.com/BerriAI/litellm/pull/58111)
- Fixed recovered 4xx provider errors on Vertex AI and Gemini retries being hidden from callbacks and headers - [PR #58172](https://github.com/BerriAI/litellm/pull/58172)
- Fixed late Google passthrough stream failures ending with an OpenAI error frame and `[DONE]` - [PR #58327](https://github.com/BerriAI/litellm/pull/58327)

### OpenAI

- Added `gpt-6.3-astra` pricing, and `gpt-astra-latest` now points to it - [PR #58143](https://github.com/BerriAI/litellm/pull/58143)
- Fixed `invalid_encrypted_content` 400 from OpenAI when replaying thinking blocks from earlier turns - [PR #54095](https://github.com/BerriAI/litellm/pull/54095)
- Fixed `reasoning_effort` set to `max` returning 400 on Chat Completions for OpenAI and Azure - [PR #57540](https://github.com/BerriAI/litellm/pull/57540)
- Fixed missing and false dropped `reasoning_effort` warnings on the Responses bridge, broken since v1.111.0 - [PR #57601](https://github.com/BerriAI/litellm/pull/57601)
- Fixed `partial_images` not being listed as a supported image generation and edit param - [PR #57909](https://github.com/BerriAI/litellm/pull/57909)

### Other providers

- Added Antigravity support to relay Google subscription traffic through LiteLLM with dual auth - [PR #56092](https://github.com/BerriAI/litellm/pull/56092)
- Added pricing for Fal `alibaba/happy-wan` text-to-video and image-to-video models - [PR #56866](https://github.com/BerriAI/litellm/pull/56866)
- Added pricing for Databricks `system.ai.amazon-ergo-1-0` on Unity Gateway - [PR #56948](https://github.com/BerriAI/litellm/pull/56948)
- Added cost tracking for Meta `meta/muse-ember-1.1` - [PR #57237](https://github.com/BerriAI/litellm/pull/57237)
- Added the Fireworks GLM 5.3 Flex Spot router to the cost map so it is not billed at Standard price - [PR #57407](https://github.com/BerriAI/litellm/pull/57407)
- Added Databricks GLM 5.4 and the Gemini 3.7 Flash retirement date to the cost map - [PR #57413](https://github.com/BerriAI/litellm/pull/57413)
- Added `nvidia_nim/thinkingmachines/inkling-2-mini` to the cost map - [PR #57437](https://github.com/BerriAI/litellm/pull/57437)
- Added OpenRouter support on `/v1/audio/speech` for `openrouter/` models - [PR #58238](https://github.com/BerriAI/litellm/pull/58238)
- Added `resetdata/deepseek/deepseek-v4.1-flash` to the cost map, fixing `UnsupportedParamsError` on tool calling - [PR #58309](https://github.com/BerriAI/litellm/pull/58309)
- Changed DeepInfra rerank results to be sorted by relevance score and to honor `top_n` - [PR #57320](https://github.com/BerriAI/litellm/pull/57320)
- Fixed Perplexity embeddings failing with a 400 when `encoding_format` is `float` - [PR #56889](https://github.com/BerriAI/litellm/pull/56889)
- Fixed Fireworks rerank rejecting `accounts/` model paths - [PR #56892](https://github.com/BerriAI/litellm/pull/56892)
- Fixed Hyperbolic calls without `api_base` returning 404 by using the live inference host - [PR #56894](https://github.com/BerriAI/litellm/pull/56894)
- Fixed Fireworks rerank dropping `instruction` instead of sending it as `task` - [PR #56900](https://github.com/BerriAI/litellm/pull/56900)
- Fixed Runway `gen4_image` failing for `1792x1024` and `1024x1792` sizes - [PR #56901](https://github.com/BerriAI/litellm/pull/56901)
- Fixed Perplexity `base64_binary` embeddings coming back as decoded floats instead of packed data - [PR #56904](https://github.com/BerriAI/litellm/pull/56904)
- Fixed Groq transcriptions rejecting or dropping `timestamp_granularities` - [PR #56907](https://github.com/BerriAI/litellm/pull/56907)
- Fixed MiniMax TTS errors returned with HTTP 200 surfacing as `No audio data` 500s - [PR #56913](https://github.com/BerriAI/litellm/pull/56913)
- Fixed Mistral transcription list and dict params, including `speaker_references` failing with a 422 - [PR #56930](https://github.com/BerriAI/litellm/pull/56930)
- Fixed Fireworks rerank calls being recorded as $0 instead of priced by reported tokens - [PR #56992](https://github.com/BerriAI/litellm/pull/56992)
- Fixed Infinity embeddings ignoring `dimensions` and returning full-size vectors - [PR #57060](https://github.com/BerriAI/litellm/pull/57060)
- Fixed Voyage embeddings returning 400 when `encoding_format` is `float` - [PR #57065](https://github.com/BerriAI/litellm/pull/57065)
- Fixed Runway text-to-speech polling ignoring a custom `api_base` and failing with 401 - [PR #57224](https://github.com/BerriAI/litellm/pull/57224)
- Fixed RunwayML image polling ignoring `api_base` and failing with 401 through a gateway - [PR #57228](https://github.com/BerriAI/litellm/pull/57228)
- Fixed DeepSeek token counting returning 400 instead of an estimate when its count route answers 400, broken since v1.111.0 - [PR #57414](https://github.com/BerriAI/litellm/pull/57414)
- Fixed Stability SD3.5 requests ignoring the selected model and defaulting to `sd3.5-large` - [PR #57522](https://github.com/BerriAI/litellm/pull/57522)
- Fixed Recraft image edit ignoring `strength`, `negative_prompt` and `style_id` - [PR #57532](https://github.com/BerriAI/litellm/pull/57532)
- Fixed `image_prompt` not being forwarded to Black Forest Labs on image generation - [PR #57535](https://github.com/BerriAI/litellm/pull/57535)
- Fixed watsonx chat rejecting `max_completion_tokens` and `logit_bias` - [PR #57537](https://github.com/BerriAI/litellm/pull/57537)
- Fixed Hyperbolic rejecting `max_completion_tokens` and not receiving `stream_options` - [PR #57809](https://github.com/BerriAI/litellm/pull/57809)
- Fixed Mistral chat rejecting or dropping `logprobs`, `top_logprobs` and `prediction` - [PR #57850](https://github.com/BerriAI/litellm/pull/57850)
- Fixed Fal 1440p and 2160p videos billed at the 720p price, and Flux 3.1 reference images sent as `image_url` - [PR #57906](https://github.com/BerriAI/litellm/pull/57906)
- Fixed Fal H3 Max Turbo reference-to-video always failing when sent with `input_reference` - [PR #57982](https://github.com/BerriAI/litellm/pull/57982)
- Fixed `dimensions` on `mistral/codestral-embed` raising `UnsupportedParamsError` - [PR #58324](https://github.com/BerriAI/litellm/pull/58324)
- Fixed DashScope 403 on video status and content calls by sending `X-DashScope-Async` only on create - [PR #58338](https://github.com/BerriAI/litellm/pull/58338)

## LLM API Endpoints

### Responses API

- Changed `/v1/responses` to refuse reasoning `mode` and `context` with a 400 on providers that silently ignored them - [PR #56415](https://github.com/BerriAI/litellm/pull/56415)
- Fixed concurrent Responses WebSocket turns running past `tpm_limit` and refused turns missing `retry-after` - [PR #55344](https://github.com/BerriAI/litellm/pull/55344)
- Fixed assistant `thinking` parts being replayed as printed text instead of reasoning items on the chat bridge - [PR #57517](https://github.com/BerriAI/litellm/pull/57517)
- Fixed reasoning output going unbilled when a Responses stream is cut or fails partway - [PR #57526](https://github.com/BerriAI/litellm/pull/57526)
- Fixed 403 when keys with an empty `user_id` read back their own response ids, broken since v1.110.0-rc.1 - [PR #57627](https://github.com/BerriAI/litellm/pull/57627)
- Fixed 403 on Responses WebSocket first-frame auth for keys with an IP allowlist - [PR #57632](https://github.com/BerriAI/litellm/pull/57632)
- Fixed Responses WebSocket session-limit closes not waiting for the client to finish the closing handshake - [PR #57657](https://github.com/BerriAI/litellm/pull/57657)
- Fixed guardrail rewrites dropping `additional_tools` so the provider received no tools - [PR #57808](https://github.com/BerriAI/litellm/pull/57808)
- Fixed resent Gemini web searches adding about 80 extra billed input tokens on every turn, broken since v1.112.0-rc.1 - [PR #58396](https://github.com/BerriAI/litellm/pull/58396)

### Chat Completions

- Fixed streams abandoned before the first chunk not cancelling the upstream call, broken since v1.107.0 - [PR #51768](https://github.com/BerriAI/litellm/pull/51768)
- Fixed empty streamed replies not sending the assistant role - [PR #57524](https://github.com/BerriAI/litellm/pull/57524)
- Fixed streamed provider errors showing `b'...'` bodies and Gemini 503 wrapping 429 reported as 503 - [PR #57534](https://github.com/BerriAI/litellm/pull/57534)
- Fixed a twice-rejected 422 returning HTTP 200 with a `null` body instead of the upstream error - [PR #57536](https://github.com/BerriAI/litellm/pull/57536)

### Anthropic Messages API

- Added Rust gateway serving of `/v1/messages` with `service_callback: [prometheus_system]` - [PR #55782](https://github.com/BerriAI/litellm/pull/55782), [PR #56843](https://github.com/BerriAI/litellm/pull/56843), [PR #56844](https://github.com/BerriAI/litellm/pull/56844), [PR #56845](https://github.com/BerriAI/litellm/pull/56845), [PR #56847](https://github.com/BerriAI/litellm/pull/56847), [PR #56849](https://github.com/BerriAI/litellm/pull/56849), [PR #57132](https://github.com/BerriAI/litellm/pull/57132)
- Added gateway support for `/v1/messages` deployments that name a `base_model` - [PR #56246](https://github.com/BerriAI/litellm/pull/56246)
- Improved `/v1/messages` streaming load by waking the event loop less often per SSE event - [PR #57869](https://github.com/BerriAI/litellm/pull/57869)
- Improved `/v1/messages` to be served natively by the gateway when the Redis transaction buffer is on - [PR #58277](https://github.com/BerriAI/litellm/pull/58277)
- Fixed delayed streaming on `/v1/messages` when SSE event lines have no space after the colon, broken since v1.100.0 - [PR #56487](https://github.com/BerriAI/litellm/pull/56487)
- Fixed the key hash stamp missing from `metadata.user_id` on `/v1/messages` and overwritten on OpenAI bridges - [PR #56577](https://github.com/BerriAI/litellm/pull/56577)
- Fixed readable reasoning returned as `redacted_thinking` instead of a thinking block on `/v1/messages`, broken since v1.108.4 - [PR #56819](https://github.com/BerriAI/litellm/pull/56819)
- Fixed `/v1/messages` thinking forcing `/responses` on `openai/` deployments pinned to `model_info.mode: chat` - [PR #56903](https://github.com/BerriAI/litellm/pull/56903)
- Fixed cache misses and wrong cached answers on `anthropic_messages` calls that use positional arguments - [PR #57679](https://github.com/BerriAI/litellm/pull/57679)
- Fixed missing spend row for `/v1/messages` streams when the caller leaves after a `post_call` guardrail released output - [PR #57706](https://github.com/BerriAI/litellm/pull/57706)
- Fixed `thinking_always_on` being ignored on `/v1/messages` for `openai/<model>` deployments, which returned 400 - [PR #57804](https://github.com/BerriAI/litellm/pull/57804)

### Realtime

- Added logs for why a realtime WebRTC call's metering sideband did not join or stopped rejoining - [PR #58027](https://github.com/BerriAI/litellm/pull/58027)
- Fixed `response.cancel` being dropped for Gemini and Vertex Live so audio kept streaming - [PR #56925](https://github.com/BerriAI/litellm/pull/56925)

### Images, audio and embeddings

- Fixed `encoding_format: "float"` returning 400 for Triton and Databricks embeddings - [PR #57322](https://github.com/BerriAI/litellm/pull/57322)
- Fixed Deepgram transcription not receiving `language`, so `language=multi` and fixed languages now work - [PR #58323](https://github.com/BerriAI/litellm/pull/58323)
- Fixed the proxy worker crashing on video download when debug logging is on - [PR #58346](https://github.com/BerriAI/litellm/pull/58346)

### Batches and files

- Fixed batch line items being redacted for OAuth2 callers whose team has message logging on - [PR #57278](https://github.com/BerriAI/litellm/pull/57278)
- Fixed batch bodies being logged after a team is recreated with the same ID - [PR #57295](https://github.com/BerriAI/litellm/pull/57295)
- Fixed spend not being recorded for managed batches cancelled after some lines finished - [PR #57812](https://github.com/BerriAI/litellm/pull/57812)

### Count tokens

- Fixed `litellm.token_counter` raising on custom tool calls - [PR #56240](https://github.com/BerriAI/litellm/pull/56240)
- Fixed `/v1/messages/count_tokens` undercounting caller and deployment `instructions` for OpenAI Responses models, broken since v1.111.0 - [PR #57913](https://github.com/BerriAI/litellm/pull/57913)

## Management Endpoints / UI

### Admin UI

- Added the Admin UI at `/ui/` on the control plane, with a selector to manage every dataplane from one sign-in - [PR #54072](https://github.com/BerriAI/litellm/pull/54072), [PR #54073](https://github.com/BerriAI/litellm/pull/54073)
- Added CrowdStrike AIDR to the Guardrail Garden with its logo - [PR #57596](https://github.com/BerriAI/litellm/pull/57596)
- Added uploading UI Theme logo and favicon images to the S3 logging bucket - [PR #57646](https://github.com/BerriAI/litellm/pull/57646)
- Added a `Scan for threats` option for skill ZIP and import forms before publishing - [PR #57740](https://github.com/BerriAI/litellm/pull/57740)
- Added owner email and a share button to the artifact viewer - [PR #57878](https://github.com/BerriAI/litellm/pull/57878)
- Added `budget_limits` and `model_max_budget` editing for Teams and Internal Users in the Admin UI - [PR #57976](https://github.com/BerriAI/litellm/pull/57976)
- Added Explore and Shared with me views for artifact pages, and Artifacts now opens your personal library - [PR #58005](https://github.com/BerriAI/litellm/pull/58005), [PR #58150](https://github.com/BerriAI/litellm/pull/58150)
- Added a recommendation in the Artifacts library to use object storage for Postgres-backed artifacts - [PR #58241](https://github.com/BerriAI/litellm/pull/58241)
- Added a Share feedback link to the Artifacts library title row - [PR #58347](https://github.com/BerriAI/litellm/pull/58347)
- Added admin settings to allow external links, hosted images and live data in HTML and Markdown artifacts - [PR #58405](https://github.com/BerriAI/litellm/pull/58405)
- Changed Admin UI tables to open row details from any non-interactive cell, with keyboard access - [PR #45867](https://github.com/BerriAI/litellm/pull/45867)
- Changed Model Management so Add Model sits in the header and advanced settings are in one menu - [PR #56973](https://github.com/BerriAI/litellm/pull/56973)
- Removed `(Qwen API)` from the Databricks provider label - [PR #57881](https://github.com/BerriAI/litellm/pull/57881)
- Fixed MCP Connect tab snippets ignoring `LITELLM_UI_API_DOC_BASE_URL` - [PR #48631](https://github.com/BerriAI/litellm/pull/48631)
- Fixed the new key dialog showing the dashboard address instead of the configured inference gateway - [PR #56682](https://github.com/BerriAI/litellm/pull/56682)
- Fixed the daily response-time chart showing no point when only one day has timing data - [PR #56685](https://github.com/BerriAI/litellm/pull/56685)
- Fixed Create Key failing when per-model budgets are set in Advanced Settings - [PR #56687](https://github.com/BerriAI/litellm/pull/56687)
- Fixed missing Edit Settings on team keys for members granted `/key/update`, broken since v1.81.0 - [PR #57241](https://github.com/BerriAI/litellm/pull/57241)
- Fixed the Auto Router tier dropdown to list the team's own models instead of every proxy model - [PR #57273](https://github.com/BerriAI/litellm/pull/57273)
- Fixed long sidebar version badges overlapping the logo - [PR #57344](https://github.com/BerriAI/litellm/pull/57344)
- Admins can now see the saved workload principal ID on the Okta agent's details page. [PR #57519](https://github.com/BerriAI/litellm/pull/57519)
- Fixed the page visibility picker not offering Organizations and Internal Users - [PR #57801](https://github.com/BerriAI/litellm/pull/57801)
- Fixed `/project/info` returning empty `model_spend`, so the Spend by Model card shows data - [PR #57842](https://github.com/BerriAI/litellm/pull/57842)
- Fixed the cost reconciliation tab staying blank until the slowest provider bill loaded - [PR #58266](https://github.com/BerriAI/litellm/pull/58266)
- Fixed the usage Top agents list ignoring the Tokens, Spend and Requests switch - [PR #58322](https://github.com/BerriAI/litellm/pull/58322)

### Keys, teams and authentication

- Added SAML attributes to the SSO debug page instead of showing `null` - [PR #55261](https://github.com/BerriAI/litellm/pull/55261)
- Added writing virtual keys to Google Secret Manager instead of skipping the write silently - [PR #56083](https://github.com/BerriAI/litellm/pull/56083)
- Added `jwt_issuer` to the Terraform `litellm_jwt_key_mapping` resource - [PR #56954](https://github.com/BerriAI/litellm/pull/56954)
- Added identity-aware proxy JWT sign-in across the proxy and dashboard - [PR #57340](https://github.com/BerriAI/litellm/pull/57340)
- Added Allowed IPs to restrict a virtual key to specific networks - [PR #57543](https://github.com/BerriAI/litellm/pull/57543)
- Added per AI tool spend budgets for teams and members as tag budgets - [PR #57557](https://github.com/BerriAI/litellm/pull/57557)
- Added `user_email` and `user_alias` to the gateway sign-in `/token` response - [PR #57595](https://github.com/BerriAI/litellm/pull/57595)
- Added email alerts to chosen recipients when organization spend crosses budget percentage thresholds - [PR #57745](https://github.com/BerriAI/litellm/pull/57745)
- Added a setting to pin Claude gateway sign-in to a default team instead of showing a team dropdown - [PR #57907](https://github.com/BerriAI/litellm/pull/57907)
- Added the key alias, or the first 12 characters of its hash, to budget alert emails - [PR #57971](https://github.com/BerriAI/litellm/pull/57971)
- Added reading `MICROSOFT_CLIENT_SECRET` from the configured secret manager for Microsoft SSO - [PR #58155](https://github.com/BerriAI/litellm/pull/58155)
- Changed sign-in to the admin-connected Moyai to skip the Approve/Deny page - [PR #57004](https://github.com/BerriAI/litellm/pull/57004)
- Changed `/project/*` and `/tag/*` endpoints to return 400 for unusable `budget_duration` values - [PR #57862](https://github.com/BerriAI/litellm/pull/57862)
- Fixed `terraform destroy` failing when a team member was already removed from the team - [PR #54944](https://github.com/BerriAI/litellm/pull/54944)
- Fixed customers of a regenerated key staying blocked after its default end-user budget tier closes - [PR #56355](https://github.com/BerriAI/litellm/pull/56355)
- Fixed pass-through route grants and denies not matching request paths that contain `..` segments - [PR #56494](https://github.com/BerriAI/litellm/pull/56494)
- Fixed `/user/new` accepting `throttle_on_budget_exceeded` from non-admins - [PR #56496](https://github.com/BerriAI/litellm/pull/56496)
- Fixed 403 on Skills Hub list, download and upload for Moyai sign-ins - [PR #56555](https://github.com/BerriAI/litellm/pull/56555)
- Fixed `/user/update` and `/user/bulk_update` ignoring `"max_parallel_requests": null` to clear a user cap - [PR #57000](https://github.com/BerriAI/litellm/pull/57000)
- Fixed Moyai sign-ins continuing after an admin disconnects or replaces the connected deployment - [PR #57003](https://github.com/BerriAI/litellm/pull/57003), [PR #57064](https://github.com/BerriAI/litellm/pull/57064), [PR #57107](https://github.com/BerriAI/litellm/pull/57107)
- Fixed key rate-limit 429s logging an empty `model_group` for multi-deployment groups - [PR #57515](https://github.com/BerriAI/litellm/pull/57515)
- Fixed `/project/update` with `budget_duration` storing no `budget_reset_at`, which zeroed project spend - [PR #57593](https://github.com/BerriAI/litellm/pull/57593), [PR #57622](https://github.com/BerriAI/litellm/pull/57622), [PR #57650](https://github.com/BerriAI/litellm/pull/57650)
- Fixed the budget reset job stopping at a budget with no next reset time, such as `2mo` - [PR #57697](https://github.com/BerriAI/litellm/pull/57697)
- Fixed a database read on every refused JWT for a user with no user row, broken since v1.111.0 - [PR #57711](https://github.com/BerriAI/litellm/pull/57711)
- Fixed `updated_at` on user sign-in writes following the session time zone instead of UTC - [PR #58063](https://github.com/BerriAI/litellm/pull/58063)
- Fixed 500 on team requests with malformed `callback_settings`, including 500 instead of 401 or 429, broken since v1.110.0 - [PR #58198](https://github.com/BerriAI/litellm/pull/58198)

### Lens

- Added one gateway setting to manage Lens collection, pause it or stop message capture - [PR #57339](https://github.com/BerriAI/litellm/pull/57339), [PR #57385](https://github.com/BerriAI/litellm/pull/57385)
- Added tool calls and results from Codex and Claude Code sessions to gateway Lens traces - [PR #57605](https://github.com/BerriAI/litellm/pull/57605)
- Changed embedded Lens to follow the view's docs link and keep view and prompt state in the URL - [PR #57333](https://github.com/BerriAI/litellm/pull/57333)
- Fixed selecting LiteLLM Lens in Chat tools, which now works from anywhere on its row - [PR #56935](https://github.com/BerriAI/litellm/pull/56935)
- Fixed Lens failure spans exporting raw exception text with capture off and moderation calls skipping Off rules - [PR #57393](https://github.com/BerriAI/litellm/pull/57393)

## AI Integrations

### Guardrails

- Added Entra ID auth for Azure Content Safety guardrails so key auth can be turned off on the resource - [PR #55538](https://github.com/BerriAI/litellm/pull/55538)
- Added `litellm_guardrail_actions_total` Prometheus counter for guardrail outcomes - [PR #57902](https://github.com/BerriAI/litellm/pull/57902)
- Added opt-in `fail_closed` mode so unexpected errors in prompt checks block the request - [PR #57930](https://github.com/BerriAI/litellm/pull/57930)
- Improved `end_of_stream_only` guardrails on long streams by checking only the newest chunk - [PR #57748](https://github.com/BerriAI/litellm/pull/57748)
- Fixed guardrail rule creation reporting success for an unregistered Python class, now returns 400 - [PR #56389](https://github.com/BerriAI/litellm/pull/56389)
- Fixed the safeguards classifier losing the newest agent turn or seeing a tool result without its call, broken since v1.114.0-dev.1 - [PR #58003](https://github.com/BerriAI/litellm/pull/58003)
- Fixed policy pipeline guardrail steps missing from `litellm_guardrail_*` Prometheus metrics - [PR #58114](https://github.com/BerriAI/litellm/pull/58114)
- Fixed guardrail runs and blocks being logged twice when `apply_guardrail` calls its parent - [PR #58134](https://github.com/BerriAI/litellm/pull/58134)
- Fixed masked `texts` being dropped when a guardrail echoes the list-content rows it was shown - [PR #58208](https://github.com/BerriAI/litellm/pull/58208)
- Fixed Bedrock InvokeModel ignoring `skip_unscannable_attachments` and blocking base64 PDFs - [PR #58251](https://github.com/BerriAI/litellm/pull/58251)

### Logging and observability

- Added loading of request and response bodies from Azure Blob Storage on the Logs page - [PR #55502](https://github.com/BerriAI/litellm/pull/55502)
- Added OTel metric `include_list` support for naming values inside metadata fields - [PR #56967](https://github.com/BerriAI/litellm/pull/56967)
- Added `excluded_services_scope` to apply datastore span exclusions to operator exporters - [PR #57231](https://github.com/BerriAI/litellm/pull/57231)
- Added `metric_metadata_keys` to group OTel v2 metrics by caller metadata keys - [PR #57610](https://github.com/BerriAI/litellm/pull/57610)
- Added a `service_tier` label to the `litellm_proxy_failed_requests_metric` Prometheus counter - [PR #57661](https://github.com/BerriAI/litellm/pull/57661)
- Changed Prometheus streaming latency to measure per output token over decode time - [PR #56943](https://github.com/BerriAI/litellm/pull/56943)
- Fixed key-level `litellm_disabled_callbacks` being ignored, broken since v1.81.13 - [PR #52982](https://github.com/BerriAI/litellm/pull/52982)
- Fixed trace metadata and caller session being dropped on requests rate limited before the body is read - [PR #56497](https://github.com/BerriAI/litellm/pull/56497)
- When a guardrail added its own metadata, LiteLLM could count a request toward the key's spend but miss it in the agent's total. Spend logs now keep the agent on both successful and failed requests. [PR #56814](https://github.com/BerriAI/litellm/pull/56814)
- Fixed logged responses still exposing answer text through `logprobs` when message logging is off - [PR #57227](https://github.com/BerriAI/litellm/pull/57227)
- Fixed `litellm_spend_metric` counting a finished batch's cost again on every retrieve - [PR #57399](https://github.com/BerriAI/litellm/pull/57399)
- Fixed `dynamic_rate_limiter_v3` lookups logging tracebacks every 30 seconds - [PR #57518](https://github.com/BerriAI/litellm/pull/57518)
- Fixed `litellm_overhead_latency_metric` including pre-call guardrail time - [PR #57554](https://github.com/BerriAI/litellm/pull/57554)
- Fixed proxy-generated sessions being counted as the caller's session on side calls, broken since v1.113.0-rc.1 - [PR #57600](https://github.com/BerriAI/litellm/pull/57600)
- Fixed prefix block hashes being lost on Anthropic and OpenAI chat requests when token counts differ, broken since v1.114.0-dev.1 - [PR #57617](https://github.com/BerriAI/litellm/pull/57617)
- Fixed `project_alias` label showing `None` on Prometheus failure and fallback metrics - [PR #57635](https://github.com/BerriAI/litellm/pull/57635)
- Fixed recovered provider 400 errors on `/v1/messages` retries missing from logs - [PR #57668](https://github.com/BerriAI/litellm/pull/57668)
- Fixed empty Responses API `input_text` and `output_text` content in SQS and S3 logs after base64 stripping - [PR #57914](https://github.com/BerriAI/litellm/pull/57914)
- Fixed OpenTelemetry warnings and `litellm_redacted: null` attributes on exported logs - [PR #58109](https://github.com/BerriAI/litellm/pull/58109)
- Fixed Prometheus traceback and rising `litellm_callback_logging_failures_metric` on successful Responses deletes - [PR #58117](https://github.com/BerriAI/litellm/pull/58117)
- Fixed recovered 4xx retries in shared HTTP and OpenAI chat handlers being hidden from logs and callbacks - [PR #58176](https://github.com/BerriAI/litellm/pull/58176)
- Fixed 500 on `GET /audit` and `GET /audit/{id}` when a row's before or after value is a list or scalar - [PR #58187](https://github.com/BerriAI/litellm/pull/58187)
- Fixed an asyncio ERROR from a leftover logging worker task after the event loop changes - [PR #58191](https://github.com/BerriAI/litellm/pull/58191)
- Fixed `prefix_block_hashes` missing from logging callbacks and hashes being computed from masked prompts, broken since v1.114.0-dev.1 - [PR #58228](https://github.com/BerriAI/litellm/pull/58228)
- Fixed cache-hit logs losing vLLM prompt fields under a logging-only guardrail that masked nothing, broken since v1.113.0-rc.1 - [PR #58233](https://github.com/BerriAI/litellm/pull/58233)
- Fixed recoverable retries aborting with `TypeError` when the request body holds uncopyable objects - [PR #58243](https://github.com/BerriAI/litellm/pull/58243)

## Spend Tracking, Budgets and Rate Limiting

### Cost tracking

- Added Runway HappyWan and HappyWan Prime video models to the cost map - [PR #56950](https://github.com/BerriAI/litellm/pull/56950)
- Added Beijing and Guangzhou pricing and refreshed Model Studio and TokenHub cost map rows - [PR #57248](https://github.com/BerriAI/litellm/pull/57248)
- Added cost map rows for Fal Flux 3.1 Video, Magi 2 and Nano Banana 3 and removed H3 Max Recast - [PR #57410](https://github.com/BerriAI/litellm/pull/57410), [PR #57671](https://github.com/BerriAI/litellm/pull/57671)
- Added cost map entries for `gpt-6.3-astra` and `zai/glm-5.4` and refreshed pricing for several providers - [PR #57471](https://github.com/BerriAI/litellm/pull/57471)
- Added cost map rows for Fireworks Ember-1 Spot and Kimi K3.1 Pro US Spot - [PR #57599](https://github.com/BerriAI/litellm/pull/57599), [PR #57660](https://github.com/BerriAI/litellm/pull/57660)
- Added retirement dates for wandb DeepSeek-V3.1 and Nemotron-3-Ultra in the cost map - [PR #57658](https://github.com/BerriAI/litellm/pull/57658)
- Added pricing for `gemini/gemini-transcribe-1` and `gemini/gemini-transcribe-live-1` - [PR #57790](https://github.com/BerriAI/litellm/pull/57790)
- Added `together_ai/deepseek-ai/DeepSeek-V4.1-Flash-1017-spot` to the cost map at Together's price - [PR #57951](https://github.com/BerriAI/litellm/pull/57951)
- Added Anthropic direct to provider cost reconciliation, off unless its experimental flag is on - [PR #58339](https://github.com/BerriAI/litellm/pull/58339)
- Changed `together_ai/zai-org/GLM-5.3` pricing to Together's new 10% lower price - [PR #57659](https://github.com/BerriAI/litellm/pull/57659)
- Changed `databricks/databricks-kimi-k3-1-pro-fast` pricing to Databricks' published rate, twice the Pro rate - [PR #57866](https://github.com/BerriAI/litellm/pull/57866)
- Fixed HTTP 500 on dense year-to-date aggregated daily activity requests - [PR #55879](https://github.com/BerriAI/litellm/pull/55879)
- Fixed video retries and fallbacks logging $0 after a custom-priced deployment fails - [PR #56495](https://github.com/BerriAI/litellm/pull/56495)
- Fixed cost map rows for Bedrock GLM 5.4, Fal Happy Wan video, Perplexity and Grok 4.7 pricing - [PR #56836](https://github.com/BerriAI/litellm/pull/56836)
- Fixed Runway `gen4_image` cost being recorded at $0.05 instead of $0.08 for 1080p images - [PR #56946](https://github.com/BerriAI/litellm/pull/56946)
- Fixed missing spend row when a client disconnects before the first stream chunk - [PR #56957](https://github.com/BerriAI/litellm/pull/56957)
- Fixed fal queue submits with a `stream` flag in the body skipping billing and logging at $0 - [PR #57057](https://github.com/BerriAI/litellm/pull/57057)
- Fixed xAI `grok-4.5` batch requests priced at a 50% discount instead of xAI's 20% - [PR #57078](https://github.com/BerriAI/litellm/pull/57078)
- Fixed `40P01` deadlocks between customer deletes and spend accounting - [PR #57088](https://github.com/BerriAI/litellm/pull/57088)
- Fixed stale Replicate `alibaba/wan-3` video prices and added pricing for Happy Wan Prime - [PR #57156](https://github.com/BerriAI/litellm/pull/57156)
- Fixed failure spend rows ignoring tool definitions in token estimates - [PR #57312](https://github.com/BerriAI/litellm/pull/57312)
- Fixed `nvidia_nim/thinkingmachines/inkling-2-mini` missing mode, limits and flags in the cost map - [PR #57598](https://github.com/BerriAI/litellm/pull/57598)
- Fixed $0 billing for per-token priced OpenAI and Azure image deployments not named `gpt-image` - [PR #57738](https://github.com/BerriAI/litellm/pull/57738)
- Fixed Fal FLUX 3 Max video pricing still using the ended promotion rate, which undercounted spend by 35% - [PR #57775](https://github.com/BerriAI/litellm/pull/57775)
- Fixed Fal Flux 3.1 Fast video billed at $0 and updated Krea V3, Seedream 5.5 and Recraft V4.1 prices - [PR #57868](https://github.com/BerriAI/litellm/pull/57868)
- Fixed free Responses reads and cancels missing from daily request counts with `disable_responses_id_security: true`, broken since v1.110.0 - [PR #57888](https://github.com/BerriAI/litellm/pull/57888)
- Fixed Fal Vidu Q4 video costs logging above what Fal bills - [PR #57895](https://github.com/BerriAI/litellm/pull/57895)
- Fixed `base_model: bedrock/<profile ARN>` billing at the served model's price instead of the ARN's row, broken since v1.112.0-rc.1 - [PR #58024](https://github.com/BerriAI/litellm/pull/58024)
- Fixed `/openrouter/alpha/extractions` pass-through logging 0 tokens and $0 spend - [PR #58113](https://github.com/BerriAI/litellm/pull/58113)
- Fixed a rerank reporting `search_units: 0` being billed as one query - [PR #58321](https://github.com/BerriAI/litellm/pull/58321)

## MCP Gateway

- Two teams can share one MCP server and use different credentials. LiteLLM uses the caller's assigned profile for tools, prompts, resources and subscriptions. If the profile supplies a static credential, the client skips OAuth sign-in. [PR #54834](https://github.com/BerriAI/litellm/pull/54834), [PR #54835](https://github.com/BerriAI/litellm/pull/54835), [PR #54836](https://github.com/BerriAI/litellm/pull/54836)
- Added OAuth identity binding settings to the MCP server management API - [PR #54930](https://github.com/BerriAI/litellm/pull/54930)
- For `true_passthrough` and `oauth_delegate` servers, set `accepted_audiences` in `config.yaml` to check that the token is meant for that server. Use `accepted_scopes` to require any listed scope or `required_scopes` to require all of them. [PR #55568](https://github.com/BerriAI/litellm/pull/55568)
- You can now run a guardrail on one MCP server without issuing a separate key. Add the guardrail's name to the server's `guardrails` list to check its tool lists and calls. [PR #56104](https://github.com/BerriAI/litellm/pull/56104)
- One team can now use keyword search while another uses embeddings. Set `mcp_tool_search_ranking` to `keyword` or `embedding`. For embeddings, set `mcp_tool_search_embedding_model` to a model the key can use. LiteLLM checks the key first, then the team, then the proxy defaults. [PR #56124](https://github.com/BerriAI/litellm/pull/56124)
- If a trusted proxy sets `x-litellm-team-id`, enable `general_settings.mcp_passthrough_trust_team_header` to track spend by team on `true_passthrough` and `oauth_delegate` requests. The header doesn't grant access or override an authenticated team. [PR #57148](https://github.com/BerriAI/litellm/pull/57148)
- Added gateway-hosted artifacts published through MCP tools, off until an admin enables them - [PR #57337](https://github.com/BerriAI/litellm/pull/57337)
- If LiteLLM can't store a large sign-in request in Redis, it warns you when it reduces the requested scopes or the cookie still exceeds 4 KB. It also warns when the callback URL exceeds 8 KB. [PR #57759](https://github.com/BerriAI/litellm/pull/57759)
- Added artifact search that finds pages other people shared with the caller - [PR #57884](https://github.com/BerriAI/litellm/pull/57884)
- Added a built-in read-only `artifacts` MCP server that clients can connect to and include in toolsets - [PR #57885](https://github.com/BerriAI/litellm/pull/57885)
- Added changing who can open an artifact page without republishing its HTML - [PR #57896](https://github.com/BerriAI/litellm/pull/57896)
- Added Markdown pages to gateway artifacts, alongside HTML - [PR #57985](https://github.com/BerriAI/litellm/pull/57985)
- Added publishing a local HTML report with its screenshots as one private artifact through MCP - [PR #58391](https://github.com/BerriAI/litellm/pull/58391)
- When you page through `tools/list`, LiteLLM can reuse cached permissions after it checks that your access hasn't changed. [PR #50075](https://github.com/BerriAI/litellm/pull/50075)
- `tools/list` now reads each team and permission row once per listing. In our 20-server test, reads of the team row fell from 41 to 1. If you revoke access while a listing is in progress, the tool can still appear in that response. LiteLLM checks access again when you call it. [PR #58158](https://github.com/BerriAI/litellm/pull/58158)
- Fixed MCP OAuth re-authorization failing with `invalid_scope` when prior-grant scopes use a different form - [PR #52343](https://github.com/BerriAI/litellm/pull/52343)
- Fixed healthy MCP calls with `X-Forwarded-For` logging an ERROR when forwarding is off, now logged at WARNING - [PR #53162](https://github.com/BerriAI/litellm/pull/53162)
- Fixed the "Authentication incomplete" error on reconnect for large OAuth grants, a regression in `v1.107.0`. Configure `general_settings.coordination_redis` to keep all scopes when the sign-in state exceeds the 4 KB cookie limit. [PR #56061](https://github.com/BerriAI/litellm/pull/56061) {/* keep-version-note */}
- Fixed MCP tool calls counting twice toward a key's RPM limit - [PR #56480](https://github.com/BerriAI/litellm/pull/56480)
- Fixed cancelling a stdio MCP tool call spinning a CPU core and leaving the process running - [PR #56916](https://github.com/BerriAI/litellm/pull/56916)
- When your identity provider rejects a refresh token with `403 invalid_grant`, LiteLLM now clears it and returns 401 so your MCP client can ask you to sign in again. [PR #57280](https://github.com/BerriAI/litellm/pull/57280)
- If LiteLLM can't fetch your identity provider's signing keys, MCP tool calls and single-server tool lists now return 503 so clients can retry. A combined list still includes tools from the other servers. [PR #57432](https://github.com/BerriAI/litellm/pull/57432)
- If one MCP server fails on page two or later, LiteLLM keeps fetching the remaining pages from the other servers. [PR #57539](https://github.com/BerriAI/litellm/pull/57539)
- Fixed aggregate `tools/call` returning `Tool not found` instead of authorization required on upstream 401 - [PR #57551](https://github.com/BerriAI/litellm/pull/57551)

## Agents, SDK and other changes

### Agents

- Fixed streamed A2A calls reporting `llm.is_streaming: False` and agents missing `traceparent` - [PR #57212](https://github.com/BerriAI/litellm/pull/57212)
- Fixed `a2a/<agent>` chat streams ending after 600 silent seconds by using the A2A agent timeout - [PR #57219](https://github.com/BerriAI/litellm/pull/57219)
- Fixed proxy startup failing with `TypeError: NoneType takes no arguments` when `a2a-sdk` is not installed - [PR #57905](https://github.com/BerriAI/litellm/pull/57905)

### SDK

- Fixed SDK chat completions crashing when LiteLLM is installed without the proxy dependencies - [PR #57406](https://github.com/BerriAI/litellm/pull/57406)
- Fixed `from litellm.router import Router` importing `litellm.proxy` - [PR #57695](https://github.com/BerriAI/litellm/pull/57695)
- Fixed `get_model_info` dropping cost-map capability keys for some models - [PR #57741](https://github.com/BerriAI/litellm/pull/57741)
- Fixed sync `num_retries` hiding the provider error and `status_code` when `tenacity` is not installed - [PR #57813](https://github.com/BerriAI/litellm/pull/57813)
- Fixed empty error message from sync `completion` when a 200 response carries an `error` body - [PR #57918](https://github.com/BerriAI/litellm/pull/57918)
- Fixed `litellm.Router()` failing on SDK-only installs without the proxy extras - [PR #58248](https://github.com/BerriAI/litellm/pull/58248)

### Other

- Added persistent Gateway Chat with the `litellm.chat` SDK, AI SDK endpoints and a dashboard chat UI - [PR #57323](https://github.com/BerriAI/litellm/pull/57323)
- Added `litellm_customer` Terraform resource and data sources for `/customer/*` endpoints - [PR #57875](https://github.com/BerriAI/litellm/pull/57875), [PR #57877](https://github.com/BerriAI/litellm/pull/57877)
- Added a native `streamGenerateContent` hook for custom providers - [PR #57904](https://github.com/BerriAI/litellm/pull/57904)
- Added admin limits on how widely artifact pages can be shared, such as per team or invited people only - [PR #57908](https://github.com/BerriAI/litellm/pull/57908)
- Added caching and serving of skills imported from GitLab and self-hosted Git hosts - [PR #57966](https://github.com/BerriAI/litellm/pull/57966)
- Added refresh from source for cached Git-imported skills in Skill Hub instead of a 409 on re-import - [PR #58170](https://github.com/BerriAI/litellm/pull/58170)
- Fixed concurrent CLI helpers spending the same PKCE refresh token and overwriting credentials - [PR #48046](https://github.com/BerriAI/litellm/pull/48046)
- Fixed `/v1/search` returning 500 for form-encoded bodies, it now returns 415 - [PR #56897](https://github.com/BerriAI/litellm/pull/56897)
- Fixed the OpenAI background sweep leasing fal jobs and returning 404 on a shared gateway host - [PR #57049](https://github.com/BerriAI/litellm/pull/57049)
- Fixed OpenCode replacing every image the agent reads with an error note - [PR #57260](https://github.com/BerriAI/litellm/pull/57260)
- Fixed `POST /model/update` dropping stored `litellm_params` such as guardrails, `policies` and `request_timeout` - [PR #57412](https://github.com/BerriAI/litellm/pull/57412)
- Fixed `GET /project/info` returning 500 or hanging when the per-model spend query fails or is slow - [PR #57936](https://github.com/BerriAI/litellm/pull/57936)
- Fixed `lite` TLS `CERTIFICATE_VERIFY_FAILED` on requests 2.32.0 to 2.32.4 for roots only in certifi, broken since v1.114.0-dev.1 - [PR #57989](https://github.com/BerriAI/litellm/pull/57989)
- Fixed 422 on `POST /skill-hub/skills/import` for pasted URLs whose branch names contain slashes - [PR #58167](https://github.com/BerriAI/litellm/pull/58167)
- Fixed `lite login` exiting 0 on failure and a timeout hint that pointed at SSO on non-SSO proxies - [PR #58402](https://github.com/BerriAI/litellm/pull/58402)

## Performance / Loadbalancing / Reliability improvements

### Routing and fallbacks

- Added support for up to 32 custom `tier_definitions` in the complexity router, up from 8 - [PR #57102](https://github.com/BerriAI/litellm/pull/57102)
- Added `tpm_counts_cached_tokens` to leave prompt cache reads out of a deployment's `tpm` - [PR #57308](https://github.com/BerriAI/litellm/pull/57308)
- Changed new sessions to go to the least busy Kubernetes pod - [PR #56996](https://github.com/BerriAI/litellm/pull/56996)
- Fixed unreadable streams after connection retries, and upstream 4xx errors now surface instead of a 500 - [PR #56173](https://github.com/BerriAI/litellm/pull/56173)
- Fixed auto-router access applying different team model permissions than direct access - [PR #57271](https://github.com/BerriAI/litellm/pull/57271)
- Fixed ordered failover hiding the first deployment's error when all orders are exhausted - [PR #57277](https://github.com/BerriAI/litellm/pull/57277)
- Fixed custom routing strategies not receiving `_retry_skipped_deployment_ids` on retries, broken since v1.110.0 - [PR #57332](https://github.com/BerriAI/litellm/pull/57332)
- Fixed `silent_model` mirroring never firing on `/v1/messages` and `/v1/responses` - [PR #57357](https://github.com/BerriAI/litellm/pull/57357)
- Fixed ordered failover 400 errors reaching clients as 429 - [PR #57382](https://github.com/BerriAI/litellm/pull/57382)
- Fixed configured fallback targets ignoring `_target_order`, which retried the same deployment, broken since v1.110.0 - [PR #57401](https://github.com/BerriAI/litellm/pull/57401)
- Fixed closing an unread sync Router stream leaving the provider connection open - [PR #57512](https://github.com/BerriAI/litellm/pull/57512)
- Fixed caller metadata switching off `silent_model` mirroring on `/v1/responses` and `/v1/messages` - [PR #57553](https://github.com/BerriAI/litellm/pull/57553)
- Fixed complexity router affinity ignoring `model_group_affinity_config`, TTL and repin settings on follow-up calls - [PR #57803](https://github.com/BerriAI/litellm/pull/57803)
- Fixed semantic `AutoRouter` misrouting coding-agent traffic by embedding tool results or harness boilerplate - [PR #57874](https://github.com/BerriAI/litellm/pull/57874)
- Fixed wildcard deployments that set `base_url` listing no models, broken since v1.111.0 - [PR #57916](https://github.com/BerriAI/litellm/pull/57916)
- Fixed wildcard deployments reached by id, alias or routing group sending `*` upstream as the model, broken since v1.114.0-dev.1 - [PR #58038](https://github.com/BerriAI/litellm/pull/58038)
- Fixed silent model mirrors dropping the primary request's `store: false` opt-out - [PR #58119](https://github.com/BerriAI/litellm/pull/58119)
- Fixed silent model mirroring being skipped when a tool schema field is named `model` - [PR #58120](https://github.com/BerriAI/litellm/pull/58120)
- Fixed duplicate route index builds when a cold-start caller is cancelled in the complexity router - [PR #58124](https://github.com/BerriAI/litellm/pull/58124)
- Fixed the router rebuilding the per-group encrypted content affinity check on every settings sync - [PR #58224](https://github.com/BerriAI/litellm/pull/58224), [PR #58342](https://github.com/BerriAI/litellm/pull/58342)
- Fixed one Router's `default_fallbacks` applying to other Routers, which retried on backups they never configured - [PR #58483](https://github.com/BerriAI/litellm/pull/58483)
- Fixed streaming `/v1/responses` and `/v1/completions` ignoring `max_parallel_requests` once the stream opened - [PR #58488](https://github.com/BerriAI/litellm/pull/58488)

### Caching

- Added re-reading of a rotated Redis password for new connections, avoiding `WRONGPASS` after rotation - [PR #57714](https://github.com/BerriAI/litellm/pull/57714), [PR #58138](https://github.com/BerriAI/litellm/pull/58138), [PR #58139](https://github.com/BerriAI/litellm/pull/58139)
- Fixed requests that differ only in an image setting sharing one cache entry - [PR #56887](https://github.com/BerriAI/litellm/pull/56887)

### Deployment

- Added fleet-wide models managed from the control plane, which also resets drifted fleet team budgets - [PR #55606](https://github.com/BerriAI/litellm/pull/55606)
- Added fleet-wide virtual key limits managed from the control plane by key alias - [PR #55616](https://github.com/BerriAI/litellm/pull/55616)
- Added a native Global Control Plane component to the Helm chart - [PR #55623](https://github.com/BerriAI/litellm/pull/55623)
- Added Helm `extraEnvMap` for layered values files and kept `proxy_config` floats like `4e-06` typed - [PR #56997](https://github.com/BerriAI/litellm/pull/56997)
- Added delete and release for fleet teams, models and keys across dataplanes - [PR #57735](https://github.com/BerriAI/litellm/pull/57735)
- Added `GET /api/v1/fleet/drift` to report unmanaged objects and field drift across every dataplane - [PR #57742](https://github.com/BerriAI/litellm/pull/57742)
- Added TTL and max length caps for Redis transaction buffer lists, plus a Prometheus queue size gauge - [PR #57883](https://github.com/BerriAI/litellm/pull/57883)
- Improved the Docker image size by removing a 1.21 GB duplicate ownership layer - [PR #57006](https://github.com/BerriAI/litellm/pull/57006)
- Changed the Docker image to use Prisma OpenSSL build 3.5.10 - [PR #57523](https://github.com/BerriAI/litellm/pull/57523)
- Fixed pgbouncer leaving an orphaned process and losing supervision when its readiness check raises - [PR #57514](https://github.com/BerriAI/litellm/pull/57514)
- Fixed services without `WORKER_CONFIG` ignoring the config bucket and starting with an empty model list - [PR #57548](https://github.com/BerriAI/litellm/pull/57548)
- Fixed control plane forwarding of management routes such as `/v1/access_group`, policies and projects - [PR #57727](https://github.com/BerriAI/litellm/pull/57727)
- Fixed the `litellm` console script failing to start on packages built directly with `maturin build`, broken since v1.111.0-dev.1 - [PR #57789](https://github.com/BerriAI/litellm/pull/57789)
- Fixed `lite autoroute stop` leaving proxy worker processes running and the port in use - [PR #57844](https://github.com/BerriAI/litellm/pull/57844)
- Fixed the gateway ignoring the coordination Redis saved in the admin UI when `store_model_in_db` is off - [PR #58295](https://github.com/BerriAI/litellm/pull/58295), [PR #58306](https://github.com/BerriAI/litellm/pull/58306)
- Fixed a coordination Redis saved in the database reaching only the rate limiter, not spend counters and auth cache - [PR #58305](https://github.com/BerriAI/litellm/pull/58305)

### Performance

- Added per-deployment upstream `keepalive_timeout` - [PR #57898](https://github.com/BerriAI/litellm/pull/57898)
- With `enable_redis_auth_cache` on, LiteLLM remembers when an Entra app has no agent binding. Repeat requests skip a Redis round trip. [PR #56737](https://github.com/BerriAI/litellm/pull/56737)
- Improved cost calculation speed by building price data once per model row - [PR #56846](https://github.com/BerriAI/litellm/pull/56846)
- Improved `import litellm` time by loading OpenAI SDK resources only on the first text completion - [PR #56976](https://github.com/BerriAI/litellm/pull/56976)
- Improved latency by about 44 ms on kept-alive requests forwarded to Python with `LITELLM_RUST_FIRST` - [PR #57005](https://github.com/BerriAI/litellm/pull/57005)
- Improved cost map reloads that blocked the event loop by scanning the map once - [PR #57581](https://github.com/BerriAI/litellm/pull/57581)
- Improved import time by about 90 ms by building Interactions and logger schemas on first use - [PR #57616](https://github.com/BerriAI/litellm/pull/57616)
- Improved `import litellm` time by loading OpenAI Assistants SDK types on first use - [PR #57667](https://github.com/BerriAI/litellm/pull/57667)
- Improved `import litellm` time by loading `requests`, `jinja2` and `yaml` on first use - [PR #57856](https://github.com/BerriAI/litellm/pull/57856)
- Improved JWT callers by serving them in Rust when `allow_requests_on_db_unavailable` is on - [PR #57910](https://github.com/BerriAI/litellm/pull/57910)
- Improved auth and rate-limit checks by reusing router model group metadata instead of rebuilding it per request - [PR #58385](https://github.com/BerriAI/litellm/pull/58385)
- Fixed router pre-call checks using about twice the CPU per request, broken since v1.113.0 - [PR #57356](https://github.com/BerriAI/litellm/pull/57356)

## Full Changelog

https://github.com/BerriAI/litellm/compare/v1.114.0...v1.115.0
